'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { compareTranscriptToScript, tokenizeTranscript } = require('../lib/studio-transcript-audit');

test('normalizes punctuation, casing and common Unicode forms before comparison', () => {
  assert.deepEqual(tokenizeTranscript('“Global” shipping—connects producers, ports & people!'), ['global','shipping','connects','producers','ports','people']);
  const result = compareTranscriptToScript('The global shipping system connects producers and ports.', 'THE GLOBAL SHIPPING SYSTEM CONNECTS PRODUCERS, AND PORTS!');
  assert.equal(result.status, 'EXACT_TEXT_MATCH');
  assert.equal(result.similarityPercent, 100);
});

test('reports close but non-identical narration text without claiming audio sync', () => {
  const result = compareTranscriptToScript(
    'A global shipping network connects factories ports and customers across the world.',
    'A global shipping network connects factories and ports and customers across the world.'
  );
  assert.equal(result.status, 'CLOSE_TEXT_MATCH');
  assert.ok(result.editDistance > 0);
  assert.ok(result.similarityPercent < 100);
  assert.match(result.method, /word-level/);
});

test('returns a manual review result when text differences exceed the safe band', () => {
  const script = Array.from({ length: 200 }, (_, i) => 'word' + i).join(' ');
  const transcript = Array.from({ length: 200 }, (_, i) => 'other' + i).join(' ');
  const result = compareTranscriptToScript(script, transcript, { maxDistance: 10 });
  assert.equal(result.status, 'MANUAL_REVIEW_REQUIRED');
  assert.equal(result.similarityPercent, null);
});

test('does not attempt unbounded processing for excessive token counts or empty input', () => {
  assert.equal(compareTranscriptToScript('', 'some words').status, 'REVIEW_REQUIRED');
  assert.equal(compareTranscriptToScript('one two three', 'one two three', { maxTokens: 2 }).status, 'MANUAL_REVIEW_REQUIRED');
});
