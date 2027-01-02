'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('private Production Room browser script parses and uses only the same-origin Studio API', () => {
  const html = fs.readFileSync(require.resolve('../smm/production.html'), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1, 'expected one inline production application script');
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'production room must not load executable scripts from external hosts');
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /accept="\.srt/);
  assert.match(html, /\/projects\/' \+ encodeURIComponent\(projectId\) \+ '\/srt/);
  assert.match(html, /CapCut Desktop/);
  assert.match(html, /Gemini Flash TTS/);
  assert.match(html, /Script Studio/);
  assert.match(html, /Lock approved script/);
  assert.match(html, /newScriptRevision/);
  assert.match(html, /Compare SRT with locked script/);
  assert.match(html, /does not verify the audio recording/);
  assert.match(html, /id="audioPlayer"/);
  assert.match(html, /private persistent volume/);
  assert.match(html, /uploadAudio/);
  assert.match(html, /kane-decoding/);
  new vm.Script(scripts[0][1], { filename: 'smm/production.html:inline-script' });
});
