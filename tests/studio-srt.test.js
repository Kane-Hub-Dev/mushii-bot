'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSrt, formatTimecode, generateSceneDraft, buildCapCutCsv } = require('../lib/studio-srt');

const sample = [
  '1',
  '00:00:00,000 --> 00:00:03,200',
  'Global shipping connects distant economies.',
  '',
  '2',
  '00:00:03,300 --> 00:00:06,800',
  'Every port depends on a complex network.',
  '',
  '3',
  '00:00:15,000 --> 00:00:19,000',
  'A new scene begins after the pause.'
].join('\n');

test('parses SRT cues and preserves millisecond timing', () => {
  const parsed = parseSrt(sample);
  assert.equal(parsed.cueCount, 3);
  assert.equal(parsed.cues[1].startMs, 3300);
  assert.equal(parsed.cues[2].start, '00:00:15.000');
  assert.equal(parsed.duration, '00:00:19.000');
  assert.equal(formatTimecode(3723405), '01:02:03.405');
});

test('accepts BOM, CRLF, decimal comma or dot, optional indexes and cue settings', () => {
  const parsed = parseSrt('\uFEFF00:00:01.000 --> 00:00:02.500 line:0\n<i>Hello</i>\r\n\r\n00:00:02,600 --> 00:00:03,000\nWorld');
  assert.equal(parsed.cueCount, 2);
  assert.equal(parsed.cues[0].text, 'Hello');
  assert.equal(parsed.cues[1].index, 2);
});

test('rejects malformed, empty, unordered and non-positive cue timing', () => {
  assert.throws(() => parseSrt('not an srt file'), /timestamp/);
  assert.throws(() => parseSrt('1\n00:00:02,000 --> 00:00:01,000\nBad'), /ends before/);
  assert.throws(() => parseSrt('1\n00:00:02,000 --> 00:00:03,000\nA\n\n2\n00:00:01,000 --> 00:00:04,000\nB'), /ordered/);
  assert.throws(() => parseSrt('1\n00:00:00,000 --> 00:00:01,000\n'), /no narration/);
});

test('rejects oversized files, oversized cue counts and duplicate cue indexes', () => {
  assert.throws(() => parseSrt('x'.repeat(50), { maxBytes: 10 }), /2 MB/);
  assert.throws(() => parseSrt('1\n00:00:00,000 --> 00:00:01,000\nA\n\n1\n00:00:01,000 --> 00:00:02,000\nB'), /unique/);
});

test('creates channel-specific editable scene drafts while preserving SRT timing', () => {
  const parsed = parseSrt(sample);
  const systems = generateSceneDraft(parsed.cues, 'sike-systems');
  const kane = generateSceneDraft(parsed.cues, 'kane-decoding');
  assert.equal(systems.length, 2);
  assert.equal(systems[0].startMs, 0);
  assert.equal(systems[0].endMs, 6800);
  assert.match(systems[0].visualDescription, /evidence-led documentary/);
  assert.match(kane[0].shotType, /Flat 2D/);
  assert.deepEqual(systems[1].cueIndexes, [3]);
});

test('exports an Excel-compatible CapCut edit sheet with safe CSV quoting', () => {
  const scenes = generateSceneDraft(parseSrt(sample).cues, 'sike-cinema');
  const csv = buildCapCutCsv(scenes);
  assert.ok(csv.startsWith('\uFEFF"Scene","Start","End"'));
  assert.match(csv, /"Cinematic narrative shot"/);
  assert.match(csv, /"A new scene begins after the pause\."/);
  assert.match(csv, /"00:00:15\.000"/);
});
