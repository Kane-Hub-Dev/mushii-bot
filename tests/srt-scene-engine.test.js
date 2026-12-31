'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  timestampToMs,
  formatSrtTimestamp,
  parseSrt,
  compareScriptToSrt,
  buildCueLevelDraftScenes,
  groupCuesIntoScenes
} = require('../lib/srt-scene-engine');

const SAMPLE_SRT = [
  '1',
  '00:00:00,000 --> 00:00:02,000',
  'The port handles cargo.',
  '',
  '2',
  '00:00:02,000 --> 00:00:04,000',
  'The system moves goods inland.',
  '',
  '3',
  '00:00:05,000 --> 00:00:07,500',
  'The final connection is by rail.'
].join('\n');

test('parses standard SRT cues and preserves source order and text', () => {
  const result = parseSrt(SAMPLE_SRT);
  assert.equal(result.valid, true);
  assert.equal(result.cues.length, 3);
  assert.equal(result.cues[0].id, 'CUE-001');
  assert.equal(result.cues[1].sequence, 2);
  assert.equal(result.cues[2].text, 'The final connection is by rail.');
  assert.equal(result.summary.firstStartMs, 0);
  assert.equal(result.summary.lastEndMs, 7500);
  assert.equal(result.summary.totalSpanMs, 7500);
  assert.ok(result.warnings.some(item => item.code === 'TIMING_GAP'));
});

test('accepts BOM, CRLF and period millisecond separators', () => {
  const source = '\uFEFF1\r\n00:00:01.250 --> 00:00:02.750\r\nA sentence.\r\n';
  const result = parseSrt(source);
  assert.equal(result.valid, true);
  assert.equal(result.cues[0].startMs, 1250);
  assert.equal(result.cues[0].endMs, 2750);
});

test('reports malformed timestamps, empty cue text and non-positive duration', () => {
  const source = [
    '1', '00:61:00,000 --> 00:61:00,000', '',
    '2', '00:00:00,000-->00:00:01,000', ''
  ].join('\n');
  const result = parseSrt(source);
  assert.equal(result.valid, false);
  const codes = result.errors.map(item => item.code);
  assert.ok(codes.includes('INVALID_START_TIMESTAMP'));
  assert.ok(codes.includes('EMPTY_CUE_TEXT'));
  assert.ok(codes.includes('MALFORMED_TIMESTAMP_LINE'));
});

test('flags duplicated sequence numbers', () => {
  const source = [
    '1', '00:00:00,000 --> 00:00:01,000', 'First.',
    '',
    '1', '00:00:01,000 --> 00:00:02,000', 'Second.'
  ].join('\n');
  const result = parseSrt(source);
  assert.ok(result.errors.some(item => item.code === 'DUPLICATE_SEQUENCE'));
});

test('reports cue overlaps as warnings without silently changing timestamps', () => {
  const source = [
    '1', '00:00:00,000 --> 00:00:02,000', 'One.',
    '',
    '2', '00:00:02,500 --> 00:00:03,500', 'Two.',
    '',
    '3', '00:00:03,000 --> 00:00:04,000', 'Three.'
  ].join('\n');
  const result = parseSrt(source);
  assert.equal(result.cues[2].startMs, 3000);
  assert.ok(result.warnings.some(item => item.code === 'TIMING_GAP'));
  assert.ok(result.warnings.some(item => item.code === 'CUE_OVERLAP'));
});

test('compares narration text and preserves material differences such as negation and numbers', () => {
  const parsed = parseSrt([
    '1', '00:00:00,000 --> 00:00:03,000', 'The cable is operational in 2025.'
  ].join('\n'));
  const comparison = compareScriptToSrt('The cable is not operational in 2026.', parsed.cues);
  assert.equal(comparison.method, 'longest-common-subsequence');
  assert.equal(comparison.orderChecked, true);
  assert.ok(comparison.missingScriptTokens.some(item => item.token === 'not'));
  assert.ok(comparison.missingScriptTokens.some(item => item.token === '2026'));
  assert.ok(comparison.extraSrtTokens.some(item => item.token === '2025'));
});

test('returns a conservative frequency fallback for very large text comparisons', () => {
  const words = Array(100).fill('infrastructure').join(' ');
  const parsed = parseSrt(['1', '00:00:00,000 --> 00:00:10,000', words].join('\n'));
  const comparison = compareScriptToSrt(words, parsed.cues, { maxLcsCells: 100 });
  assert.equal(comparison.method, 'token-frequency-fallback');
  assert.equal(comparison.orderChecked, false);
});

test('builds cue-level draft scenes without pretending each cue is a final scene', () => {
  const parsed = parseSrt(SAMPLE_SRT);
  const draft = buildCueLevelDraftScenes(parsed.cues);
  assert.equal(draft.length, 3);
  assert.equal(draft[0].sceneId, 'SC-DRAFT-001');
  assert.equal(draft[0].groupingStatus, 'NEEDS_SEMANTIC_GROUPING');
});

test('groups all cues into chronological scenes with cue traceability', () => {
  const parsed = parseSrt(SAMPLE_SRT);
  const grouped = groupCuesIntoScenes(parsed.cues, [
    { sceneId: 'SC-001', title: 'Port context', cueIds: ['CUE-001', 'CUE-002'], visualPurpose: 'ESTABLISH' },
    { sceneId: 'SC-002', title: 'Inland connection', cueIds: ['CUE-003'], visualPurpose: 'EXPLAIN' }
  ]);
  assert.equal(grouped.valid, true);
  assert.equal(grouped.scenes.length, 2);
  assert.deepEqual(grouped.scenes[0].cueIds, ['CUE-001', 'CUE-002']);
  assert.equal(grouped.scenes[0].startMs, 0);
  assert.equal(grouped.scenes[0].endMs, 4000);
  assert.equal(grouped.scenes[1].startTimecode, '00:00:05,000');
});

test('rejects scene groups with unmapped, duplicate or non-contiguous cue assignments', () => {
  const parsed = parseSrt(SAMPLE_SRT);
  const grouped = groupCuesIntoScenes(parsed.cues, [
    { sceneId: 'SC-001', cueIds: ['CUE-001', 'CUE-003'] },
    { sceneId: 'SC-002', cueIds: ['CUE-001'] }
  ]);
  const codes = grouped.errors.map(item => item.code);
  assert.equal(grouped.valid, false);
  assert.ok(codes.includes('NONCONTIGUOUS_SCENE_GROUP'));
  assert.ok(codes.includes('DUPLICATE_CUE_MAPPING'));
  assert.ok(codes.includes('UNMAPPED_CUES'));
});

test('formats and parses timestamps consistently', () => {
  assert.equal(timestampToMs('01:02:03,004'), 3723004);
  assert.equal(formatSrtTimestamp(3723004), '01:02:03,004');
  assert.throws(() => timestampToMs('00:60:00,000'), /out-of-range/);
  assert.throws(() => formatSrtTimestamp(-1), /non-negative/);
});
