'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  IDEAS,
  parseRss,
  createRadar,
  getDefaultRadar
} = require('../lib/sike-discovery-radar');

test('SIKE radar starts from the complete 30-idea playbook catalogue', () => {
  assert.equal(IDEAS.length, 30);
  assert.equal(new Set(IDEAS.map(item => item.id)).size, 30);
  assert.ok(IDEAS.some(item => item.id === 'P1'));
  assert.ok(IDEAS.some(item => item.id === 'C2'));
});

test('RSS parser extracts article title, original link and publication metadata', () => {
  const xml = `<?xml version="1.0"?><rss><channel><item>
    <title><![CDATA[New port terminal opens - Example News]]></title>
    <link>https://example.com/story</link>
    <description><![CDATA[<p>A new terminal was announced.</p>]]></description>
    <pubDate>Sun, 20 Dec 2026 08:00:00 GMT</pubDate>
    <source>Example News</source>
  </item></channel></rss>`;
  const [item] = parseRss(xml, 'ports');
  assert.equal(item.title, 'New port terminal opens - Example News');
  assert.equal(item.url, 'https://example.com/story');
  assert.equal(item.publisher, 'Example News');
  assert.equal(item.topic, 'ports');
  assert.equal(item.publishedAt, '2026-12-20T08:00:00.000Z');
});

test('RSS parser ignores malformed items and non-http links', () => {
  const xml = `<rss><channel>
    <item><title>Bad link</title><link>javascript:alert(1)</link></item>
    <item><title>Missing link</title></item>
  </channel></rss>`;
  assert.deepEqual(parseRss(xml, 'editing'), []);
});

test('radar is disabled by default and reports Kigali schedule', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sike-radar-'));
  const logs = [];
  const radar = createRadar({
    env: {},
    stateFile: path.join(folder, 'state.json'),
    logger: (level, message) => logs.push({ level, message })
  });
  const status = radar.start();
  assert.equal(status.enabled, false);
  assert.equal(status.ready, false);
  assert.equal(status.runTime, '06:30');
  assert.equal(status.timeZone, 'Africa/Kigali');
  assert.match(logs[0].message, /Disabled by default/);
  radar.stop();
  fs.rmSync(folder, { recursive: true, force: true });
});

test('manual run refuses safely when secrets are missing', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sike-radar-'));
  const radar = createRadar({ env: {}, stateFile: path.join(folder, 'state.json'), logger: () => {} });
  const result = await radar.runNow();
  assert.equal(result.ok, false);
  assert.match(result.message, /Gemini API key, Gmail OAuth credentials/);
  assert.equal(fs.existsSync(path.join(folder, 'state.json')), false);
  fs.rmSync(folder, { recursive: true, force: true });
});

test('default radar singleton exposes owner command status API', () => {
  const radar = getDefaultRadar();
  assert.equal(typeof radar.getStatus, 'function');
  assert.equal(typeof radar.runNow, 'function');
  assert.equal(typeof radar.start, 'function');
});
