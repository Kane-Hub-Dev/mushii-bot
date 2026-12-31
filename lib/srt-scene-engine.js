'use strict';

const DEFAULT_MAX_LCS_CELLS = 4_000_000;
const TOKEN_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)?/gu;

function timestampToMs(value) {
  if (typeof value !== 'string') throw new TypeError('SRT timestamp must be a string.');
  const match = value.trim().match(/^(\d{2,}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!match) throw new Error('Timestamp must use HH:MM:SS,mmm format.');
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const milliseconds = Number(match[4]);
  if (minutes > 59 || seconds > 59 || milliseconds > 999) {
    throw new Error('Timestamp contains an out-of-range minute, second, or millisecond value.');
  }
  return (((hours * 60) + minutes) * 60 + seconds) * 1000 + milliseconds;
}

function formatSrtTimestamp(value) {
  if (!Number.isFinite(value) || value < 0) throw new TypeError('Timestamp milliseconds must be a non-negative finite number.');
  const total = Math.floor(value);
  const milliseconds = total % 1000;
  const totalSeconds = Math.floor(total / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  return String(hours).padStart(2, '0') + ':' +
    String(minutes).padStart(2, '0') + ':' +
    String(seconds).padStart(2, '0') + ',' +
    String(milliseconds).padStart(3, '0');
}

function addIssue(target, code, message, details = {}) {
  target.push({ code, message, ...details });
}

function parseSrt(source) {
  if (typeof source !== 'string') throw new TypeError('SRT source must be a string.');
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const errors = [];
  const warnings = [];
  if (!normalized) {
    addIssue(errors, 'EMPTY_SRT', 'The SRT file is empty.');
    return { valid: false, cues: [], errors, warnings, summary: emptySummary() };
  }

  const blocks = normalized.split(/\n[ \t]*\n/).filter(block => block.trim());
  const cues = [];
  const seenSequences = new Map();

  blocks.forEach((block, blockIndex) => {
    const lines = block.split('\n');
    const timingLineIndex = lines.findIndex(line => line.includes('-->'));
    const cueId = 'CUE-' + String(blockIndex + 1).padStart(3, '0');
    if (timingLineIndex < 0) {
      addIssue(errors, 'MISSING_TIMESTAMP_LINE', 'Subtitle block has no timestamp line.', { cueId, blockIndex: blockIndex + 1 });
      return;
    }

    const sequenceLine = timingLineIndex > 0 ? lines[timingLineIndex - 1].trim() : '';
    const sequence = /^\d+$/.test(sequenceLine) ? Number(sequenceLine) : null;
    if (sequence === null) {
      addIssue(errors, 'MISSING_OR_INVALID_SEQUENCE', 'Subtitle block must have a numeric sequence number immediately before its timestamp line.', { cueId, blockIndex: blockIndex + 1 });
    } else if (seenSequences.has(sequence)) {
      addIssue(errors, 'DUPLICATE_SEQUENCE', 'Subtitle sequence number is duplicated.', {
        cueId, blockIndex: blockIndex + 1, sequence, firstCueId: seenSequences.get(sequence)
      });
    } else {
      seenSequences.set(sequence, cueId);
    }

    const timingLine = lines[timingLineIndex].trim();
    const timingMatch = timingLine.match(/^(\S+)\s+-->\s+(\S+)(?:\s+.*)?$/);
    let startMs = null, endMs = null;
    if (!timingMatch) {
      addIssue(errors, 'MALFORMED_TIMESTAMP_LINE', 'Timestamp line does not match the SRT time-range format.', { cueId, blockIndex: blockIndex + 1, line: timingLine });
    } else {
      try { startMs = timestampToMs(timingMatch[1]); }
      catch (error) { addIssue(errors, 'INVALID_START_TIMESTAMP', error.message, { cueId, blockIndex: blockIndex + 1, value: timingMatch[1] }); }
      try { endMs = timestampToMs(timingMatch[2]); }
      catch (error) { addIssue(errors, 'INVALID_END_TIMESTAMP', error.message, { cueId, blockIndex: blockIndex + 1, value: timingMatch[2] }); }
    }

    const text = lines.slice(timingLineIndex + 1).join('\n').trim();
    if (!text) addIssue(errors, 'EMPTY_CUE_TEXT', 'Subtitle cue has no caption text.', { cueId, blockIndex: blockIndex + 1 });
    if (startMs !== null && endMs !== null && endMs <= startMs) {
      addIssue(errors, 'NON_POSITIVE_DURATION', 'Subtitle cue end must be later than its start.', { cueId, blockIndex: blockIndex + 1, startMs, endMs });
    }

    cues.push({
      id: cueId,
      sourceBlock: blockIndex + 1,
      sequence,
      startMs,
      endMs,
      startTimecode: startMs === null ? null : formatSrtTimestamp(startMs),
      endTimecode: endMs === null ? null : formatSrtTimestamp(endMs),
      text
    });
  });

  let previous = null;
  for (const cue of cues) {
    if (cue.startMs === null || cue.endMs === null || cue.endMs <= cue.startMs) continue;
    if (previous) {
      if (cue.startMs < previous.startMs) {
        addIssue(errors, 'NON_MONOTONIC_ORDER', 'Cue start times move backwards in source order.', { cueId: cue.id, previousCueId: previous.id });
      } else if (cue.startMs < previous.endMs) {
        addIssue(warnings, 'CUE_OVERLAP', 'This cue overlaps the previous valid cue; confirm whether the overlap is intentional.', { cueId: cue.id, previousCueId: previous.id, overlapMs: previous.endMs - cue.startMs });
      } else if (cue.startMs > previous.endMs) {
        addIssue(warnings, 'TIMING_GAP', 'There is a gap between consecutive cues. The gap may be intentional.', { cueId: cue.id, previousCueId: previous.id, gapMs: cue.startMs - previous.endMs });
      }
    }
    previous = cue;
  }

  const sequenceNumbers = cues.filter(cue => cue.sequence !== null).map(cue => cue.sequence);
  for (let index = 1; index < sequenceNumbers.length; index++) {
    if (sequenceNumbers[index] <= sequenceNumbers[index - 1]) {
      addIssue(warnings, 'SEQUENCE_ORDER', 'Cue sequence numbers are not strictly increasing.', { atCue: index + 1 });
      break;
    }
  }

  return {
    valid: errors.length === 0,
    cues,
    errors,
    warnings,
    summary: summarizeCues(cues)
  };
}

function emptySummary() {
  return { cueCount: 0, timedCueCount: 0, firstStartMs: null, lastEndMs: null, totalSpanMs: 0, captionDurationMs: 0 };
}

function summarizeCues(cues) {
  const timed = cues.filter(cue => Number.isFinite(cue.startMs) && Number.isFinite(cue.endMs) && cue.endMs > cue.startMs);
  if (!timed.length) return { ...emptySummary(), cueCount: cues.length };
  const firstStartMs = Math.min(...timed.map(cue => cue.startMs));
  const lastEndMs = Math.max(...timed.map(cue => cue.endMs));
  return {
    cueCount: cues.length,
    timedCueCount: timed.length,
    firstStartMs,
    lastEndMs,
    totalSpanMs: lastEndMs - firstStartMs,
    captionDurationMs: timed.reduce((sum, cue) => sum + (cue.endMs - cue.startMs), 0)
  };
}

function tokenize(value) {
  return String(value || '').toLocaleLowerCase().match(TOKEN_PATTERN) || [];
}

function compareScriptToSrt(approvedScript, cues, options = {}) {
  if (typeof approvedScript !== 'string') throw new TypeError('Approved script must be a string.');
  if (!Array.isArray(cues)) throw new TypeError('Cues must be an array returned by parseSrt().');
  const scriptTokens = tokenize(approvedScript);
  const srtTokens = tokenize(cues.map(cue => cue.text || '').join(' '));
  const maxCells = Number.isInteger(options.maxLcsCells) && options.maxLcsCells > 0 ? options.maxLcsCells : DEFAULT_MAX_LCS_CELLS;
  const cells = (scriptTokens.length + 1) * (srtTokens.length + 1);

  if (cells > maxCells) {
    const scriptCounts = countTokens(scriptTokens);
    const srtCounts = countTokens(srtTokens);
    const missing = [], extra = [];
    for (const [token, count] of scriptCounts) {
      const difference = count - (srtCounts.get(token) || 0);
      for (let i = 0; i < difference; i++) missing.push(token);
    }
    for (const [token, count] of srtCounts) {
      const difference = count - (scriptCounts.get(token) || 0);
      for (let i = 0; i < difference; i++) extra.push(token);
    }
    return {
      method: 'token-frequency-fallback',
      orderChecked: false,
      scriptTokenCount: scriptTokens.length,
      srtTokenCount: srtTokens.length,
      missingScriptTokens: missing,
      extraSrtTokens: extra,
      note: 'The input exceeded the configured alignment limit. Token counts were compared, but word order was not checked.'
    };
  }

  const rows = scriptTokens.length + 1;
  const cols = srtTokens.length + 1;
  const table = new Uint32Array(rows * cols);
  for (let i = scriptTokens.length - 1; i >= 0; i--) {
    const row = i * cols;
    const nextRow = (i + 1) * cols;
    for (let j = srtTokens.length - 1; j >= 0; j--) {
      table[row + j] = scriptTokens[i] === srtTokens[j]
        ? 1 + table[nextRow + j + 1]
        : Math.max(table[nextRow + j], table[row + j + 1]);
    }
  }

  const missingScriptTokens = [], extraSrtTokens = [];
  let i = 0, j = 0;
  while (i < scriptTokens.length && j < srtTokens.length) {
    if (scriptTokens[i] === srtTokens[j]) {
      i++; j++; continue;
    }
    const down = table[(i + 1) * cols + j];
    const right = table[i * cols + j + 1];
    if (down >= right) {
      missingScriptTokens.push({ token: scriptTokens[i], tokenIndex: i });
      i++;
    } else {
      extraSrtTokens.push({ token: srtTokens[j], tokenIndex: j });
      j++;
    }
  }
  while (i < scriptTokens.length) {
    missingScriptTokens.push({ token: scriptTokens[i], tokenIndex: i });
    i++;
  }
  while (j < srtTokens.length) {
    extraSrtTokens.push({ token: srtTokens[j], tokenIndex: j });
    j++;
  }

  const matchedTokens = table[0];
  const denominator = scriptTokens.length + srtTokens.length;
  return {
    method: 'longest-common-subsequence',
    orderChecked: true,
    scriptTokenCount: scriptTokens.length,
    srtTokenCount: srtTokens.length,
    matchedTokens,
    similarity: denominator ? Number((2 * matchedTokens / denominator).toFixed(4)) : 1,
    missingScriptTokens,
    extraSrtTokens,
    note: 'Text comparison is diagnostic only. It does not authorize script or subtitle edits.'
  };
}

function countTokens(tokens) {
  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
  return counts;
}

function buildCueLevelDraftScenes(cues) {
  if (!Array.isArray(cues)) throw new TypeError('Cues must be an array returned by parseSrt().');
  return cues.map((cue, index) => ({
    sceneId: 'SC-DRAFT-' + String(index + 1).padStart(3, '0'),
    cueIds: [cue.id],
    startMs: cue.startMs,
    endMs: cue.endMs,
    startTimecode: cue.startTimecode,
    endTimecode: cue.endTimecode,
    durationMs: cue.startMs === null || cue.endMs === null ? null : cue.endMs - cue.startMs,
    narrationText: cue.text,
    visualPurpose: null,
    groupingStatus: 'NEEDS_SEMANTIC_GROUPING',
    note: 'One-cue-per-draft is a structural scaffold, not a claim that each subtitle cue should be a separate scene.'
  }));
}

function groupCuesIntoScenes(cues, groups) {
  if (!Array.isArray(cues)) throw new TypeError('Cues must be an array returned by parseSrt().');
  if (!Array.isArray(groups)) throw new TypeError('Scene groups must be an array.');
  const cueMap = new Map(cues.map((cue, index) => [cue.id, { cue, index }]));
  const errors = [];
  const used = new Map();
  const scenes = [];
  let previousGroupLastIndex = -1;

  groups.forEach((group, groupIndex) => {
    const sceneId = String(group?.sceneId || ('SC-' + String(groupIndex + 1).padStart(3, '0')));
    const cueIds = Array.isArray(group?.cueIds) ? group.cueIds.map(String) : [];
    if (!cueIds.length) {
      addIssue(errors, 'EMPTY_SCENE_GROUP', 'Scene group must contain at least one cue ID.', { sceneId });
      return;
    }
    const entries = [];
    for (const cueId of cueIds) {
      const entry = cueMap.get(cueId);
      if (!entry) {
        addIssue(errors, 'UNKNOWN_CUE_ID', 'Scene group references a cue that does not exist.', { sceneId, cueId });
        continue;
      }
      if (used.has(cueId)) {
        addIssue(errors, 'DUPLICATE_CUE_MAPPING', 'A cue is assigned to more than one scene.', { sceneId, cueId, firstSceneId: used.get(cueId) });
        continue;
      }
      used.set(cueId, sceneId);
      entries.push(entry);
    }
    if (!entries.length) return;
    const indices = entries.map(entry => entry.index);
    for (let i = 1; i < indices.length; i++) {
      if (indices[i] !== indices[i - 1] + 1) {
        addIssue(errors, 'NONCONTIGUOUS_SCENE_GROUP', 'Scene groups must contain consecutive cues in source order.', { sceneId, cueIds });
        break;
      }
    }
    if (indices[0] <= previousGroupLastIndex) {
      addIssue(errors, 'SCENE_GROUP_ORDER', 'Scene groups must be provided in chronological source order.', { sceneId });
    }
    previousGroupLastIndex = Math.max(previousGroupLastIndex, ...indices);
    const selected = entries.map(entry => entry.cue);
    const first = selected[0], last = selected[selected.length - 1];
    const internalGapsMs = [];
    for (let i = 1; i < selected.length; i++) {
      if (Number.isFinite(selected[i - 1].endMs) && Number.isFinite(selected[i].startMs)) {
        const gap = selected[i].startMs - selected[i - 1].endMs;
        if (gap > 0) internalGapsMs.push({ afterCueId: selected[i - 1].id, beforeCueId: selected[i].id, gapMs: gap });
      }
    }
    scenes.push({
      sceneId,
      title: String(group?.title || ''),
      cueIds: selected.map(cue => cue.id),
      startMs: first.startMs,
      endMs: last.endMs,
      startTimecode: first.startTimecode,
      endTimecode: last.endTimecode,
      durationMs: Number.isFinite(first.startMs) && Number.isFinite(last.endMs) ? last.endMs - first.startMs : null,
      narrationText: selected.map(cue => cue.text).filter(Boolean).join(' '),
      visualPurpose: group?.visualPurpose ? String(group.visualPurpose) : null,
      internalGapsMs
    });
  });

  const unmappedCueIds = cues.filter(cue => !used.has(cue.id)).map(cue => cue.id);
  if (unmappedCueIds.length) addIssue(errors, 'UNMAPPED_CUES', 'Every cue must map to a scene or receive an explicit disposition.', { cueIds: unmappedCueIds });
  return { valid: errors.length === 0, scenes, errors, unmappedCueIds };
}

module.exports = {
  DEFAULT_MAX_LCS_CELLS,
  timestampToMs,
  formatSrtTimestamp,
  parseSrt,
  summarizeCues,
  tokenize,
  compareScriptToSrt,
  buildCueLevelDraftScenes,
  groupCuesIntoScenes
};
