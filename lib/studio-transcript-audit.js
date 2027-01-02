'use strict';

const MAX_TOKENS = 20000;
const MAX_EDIT_DISTANCE = 80;

function tokenizeTranscript(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase('en')
    .match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)?/gu) || [];
}

function compareTranscriptToScript(scriptText, transcriptText, options = {}) {
  const maxTokens = options.maxTokens || MAX_TOKENS;
  const maxDistance = options.maxDistance || MAX_EDIT_DISTANCE;
  if (typeof scriptText !== 'string' || typeof transcriptText !== 'string') {
    throw new TypeError('Script and transcript must be text.');
  }

  const scriptWords = tokenizeTranscript(scriptText);
  const transcriptWords = tokenizeTranscript(transcriptText);
  const base = {
    scriptWordCount: scriptWords.length,
    transcriptWordCount: transcriptWords.length,
    method: 'bounded-word-level-Levenshtein',
    maxEditDistance: maxDistance
  };

  if (!scriptWords.length || !transcriptWords.length) {
    return { ...base, status: 'REVIEW_REQUIRED', similarityPercent: null, editDistance: null, reason: 'The script or SRT transcript contains no readable words.' };
  }
  if (scriptWords.length > maxTokens || transcriptWords.length > maxTokens) {
    return { ...base, status: 'MANUAL_REVIEW_REQUIRED', similarityPercent: null, editDistance: null, reason: 'This transcript is too large for the bounded comparison. Review the script and SRT manually.' };
  }
  if (Math.abs(scriptWords.length - transcriptWords.length) > maxDistance) {
    return {
      ...base,
      status: 'MANUAL_REVIEW_REQUIRED',
      similarityPercent: null,
      editDistance: null,
      reason: 'The word-count difference is larger than the comparison limit. Review the script and SRT manually.'
    };
  }

  const infinity = maxDistance + 1;
  let previous = new Uint32Array(transcriptWords.length + 1);
  let current = new Uint32Array(transcriptWords.length + 1);
  previous.fill(infinity);
  for (let j = 0; j <= Math.min(transcriptWords.length, maxDistance); j += 1) previous[j] = j;

  for (let i = 1; i <= scriptWords.length; i += 1) {
    current.fill(infinity);
    if (i <= maxDistance) current[0] = i;
    const start = Math.max(1, i - maxDistance);
    const end = Math.min(transcriptWords.length, i + maxDistance);
    for (let j = start; j <= end; j += 1) {
      const substitutionCost = scriptWords[i - 1] === transcriptWords[j - 1] ? 0 : 1;
      const deletion = previous[j] + 1;
      const insertion = current[j - 1] + 1;
      const substitution = previous[j - 1] + substitutionCost;
      current[j] = Math.min(deletion, insertion, substitution, infinity);
    }
    const swap = previous;
    previous = current;
    current = swap;
  }

  const editDistance = previous[transcriptWords.length];
  if (editDistance > maxDistance) {
    return {
      ...base,
      status: 'MANUAL_REVIEW_REQUIRED',
      similarityPercent: null,
      editDistance: null,
      reason: 'The transcript differences exceed the safe comparison limit. Review the script and SRT manually.'
    };
  }

  const denominator = Math.max(scriptWords.length, transcriptWords.length);
  const similarityPercent = Math.round((1 - editDistance / denominator) * 10000) / 100;
  let status = 'REVIEW_REQUIRED';
  if (editDistance === 0) status = 'EXACT_TEXT_MATCH';
  else if (similarityPercent >= 98) status = 'CLOSE_TEXT_MATCH';

  return {
    ...base,
    status,
    editDistance,
    similarityPercent,
    reason: editDistance === 0
      ? 'The normalized SRT transcript matches the locked script text.'
      : 'Some words differ between the locked script and SRT transcript. Review the differences before scene production.'
  };
}

module.exports = { MAX_TOKENS, MAX_EDIT_DISTANCE, tokenizeTranscript, compareTranscriptToScript };
