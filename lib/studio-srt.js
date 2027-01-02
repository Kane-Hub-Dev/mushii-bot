'use strict';

const MAX_SRT_BYTES = 2 * 1024 * 1024;
const MAX_CUES = 5000;
const MAX_CUE_TEXT = 2000;

function parseTimecode(value) {
  const match = String(value).match(/^(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})$/);
  if (!match) throw new Error('Invalid SRT timecode: ' + value);
  const hours = Number(match[1]);
  if (!Number.isSafeInteger(hours) || hours > 100000) throw new Error('SRT timecode is outside the supported range.');
  return (((hours * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000) + Number(match[4]);
}

function formatTimecode(milliseconds) {
  const value = Math.max(0, Math.floor(Number(milliseconds) || 0));
  const hours = Math.floor(value / 3600000);
  const minutes = Math.floor((value % 3600000) / 60000);
  const seconds = Math.floor((value % 60000) / 1000);
  const millis = value % 1000;
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' +
    String(seconds).padStart(2, '0') + '.' + String(millis).padStart(3, '0');
}

function cleanCueText(lines) {
  return lines.join('\n')
    .replace(/<[^>\r\n]{1,200}>/g, '')
    .replace(/\{\\an\d+\}/g, '')
    .replace(/\r/g, '')
    .trim()
    .slice(0, MAX_CUE_TEXT);
}

function parseSrt(input, options = {}) {
  if (typeof input !== 'string') throw new TypeError('SRT content must be text.');
  const maxBytes = options.maxBytes || MAX_SRT_BYTES;
  if (Buffer.byteLength(input, 'utf8') > maxBytes) throw new Error('SRT file exceeds the 2 MB upload limit.');
  const normalized = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) throw new Error('The SRT file is empty.');

  const blocks = normalized.split(/\n[ \t]*\n+/);
  if (blocks.length > MAX_CUES) throw new Error('SRT contains too many subtitle cues (maximum 5,000).');
  const cues = [];
  const seenIndexes = new Set();
  let previousStart = -1;

  for (let blockNumber = 0; blockNumber < blocks.length; blockNumber += 1) {
    const lines = blocks[blockNumber].split('\n');
    let cursor = 0;
    let cueIndex = blockNumber + 1;
    if (/^\s*\d+\s*$/.test(lines[0] || '')) {
      cueIndex = Number(lines[0].trim());
      cursor = 1;
    }
    const timing = (lines[cursor] || '').trim();
    const match = timing.match(/^(\d{2,}:\d{2}:\d{2}[,.]\d{3})\s+-->\s+(\d{2,}:\d{2}:\d{2}[,.]\d{3})(?:\s+.*)?$/);
    if (!match) throw new Error('Could not read the timestamp on subtitle block ' + (blockNumber + 1) + '.');
    const startMs = parseTimecode(match[1]);
    const endMs = parseTimecode(match[2]);
    if (endMs <= startMs) throw new Error('Subtitle block ' + (blockNumber + 1) + ' ends before or at its start.');
    if (startMs < previousStart) throw new Error('Subtitle cues must be ordered by their start timestamp.');
    if (!Number.isSafeInteger(cueIndex) || cueIndex < 1 || cueIndex > 1000000000 || seenIndexes.has(cueIndex)) {
      throw new Error('Subtitle cue numbers must be positive and unique.');
    }
    const text = cleanCueText(lines.slice(cursor + 1));
    if (!text) throw new Error('Subtitle block ' + (blockNumber + 1) + ' has no narration text.');
    if (text.length > MAX_CUE_TEXT) throw new Error('Subtitle block ' + (blockNumber + 1) + ' has too much text.');
    seenIndexes.add(cueIndex);
    cues.push({
      index: cueIndex,
      startMs,
      endMs,
      start: formatTimecode(startMs),
      end: formatTimecode(endMs),
      text
    });
    previousStart = startMs;
  }

  if (!cues.length) throw new Error('No valid subtitle cues were found.');
  return {
    parserVersion: '1.0.0',
    cueCount: cues.length,
    durationMs: Math.max(...cues.map(cue => cue.endMs)),
    duration: formatTimecode(Math.max(...cues.map(cue => cue.endMs))),
    cues
  };
}

const CHANNEL_STYLE = {
  'sike-systems': {
    shotType: 'Documentary footage / map / diagram',
    cameraDirection: 'Establish the wider system, then move to the specific object or process being described.',
    motion: 'Use restrained documentary movement; keep maps and diagrams legible.',
    visualPrefix: 'Build an evidence-led documentary visual for: '
  },
  'sike-cinema': {
    shotType: 'Cinematic narrative shot',
    cameraDirection: 'Choose a deliberate frame that preserves character, location and prop continuity.',
    motion: 'Use motivated cinematic movement; protect screen direction and continuity.',
    visualPrefix: 'Plan an original cinematic story image for: '
  },
  'kane-decoding': {
    shotType: 'Flat 2D vector explainer',
    cameraDirection: 'Use a clear flat 2D composition with strong hierarchy and readable labels.',
    motion: 'Animate simple vector shapes, arrows, numbers and diagrams; keep movement purposeful.',
    visualPrefix: 'Create a flat 2D financial-education visual for: '
  }
};

function generateSceneDraft(cues, channelId) {
  if (!Array.isArray(cues) || cues.length === 0) throw new Error('Import an SRT file before creating a scene draft.');
  const style = CHANNEL_STYLE[channelId];
  if (!style) throw new Error('Choose a valid channel before generating scenes.');

  const groups = [];
  let current = [];
  const wordCount = list => list.reduce((sum, cue) => sum + cue.text.split(/\s+/).filter(Boolean).length, 0);
  const flush = () => {
    if (current.length) groups.push(current);
    current = [];
  };

  for (const cue of cues) {
    if (!current.length) {
      current.push(cue);
      continue;
    }
    const first = current[0];
    const last = current[current.length - 1];
    const candidateDuration = cue.endMs - first.startMs;
    const candidateWords = wordCount(current) + cue.text.split(/\s+/).filter(Boolean).length;
    const gap = cue.startMs - last.endMs;
    const sentenceBoundary = /[.!?]["')\]]?$/.test(last.text.trim());
    const alreadyReadable = last.endMs - first.startMs >= 7000;
    const shouldSplit = gap > 1600 || candidateDuration > 14000 || candidateWords > 48 ||
      (sentenceBoundary && alreadyReadable);
    if (shouldSplit) flush();
    current.push(cue);
  }
  flush();

  return groups.map((group, index) => {
    const narration = group.map(cue => cue.text.replace(/\s+/g, ' ').trim()).join(' ').replace(/\s+/g, ' ').trim();
    return {
      sceneIndex: index + 1,
      startMs: group[0].startMs,
      endMs: Math.max(...group.map(cue => cue.endMs)),
      start: formatTimecode(group[0].startMs),
      end: formatTimecode(Math.max(...group.map(cue => cue.endMs))),
      durationMs: Math.max(...group.map(cue => cue.endMs)) - group[0].startMs,
      cueIndexes: group.map(cue => cue.index),
      narration,
      visualDescription: style.visualPrefix + narration.slice(0, 220),
      shotType: style.shotType,
      cameraDirection: style.cameraDirection,
      motion: style.motion,
      textOverlay: '',
      soundDesign: '',
      transitionHint: 'Cut on a natural narration beat; avoid interrupting a sentence.',
      editingNotes: 'Keep the original narration timing. Confirm the visual duration against the actual voice track in CapCut Desktop.'
    };
  });
}

function csvCell(value) {
  const text = String(value == null ? '' : value);
  return '"' + text.replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
}

function buildCapCutCsv(scenes) {
  if (!Array.isArray(scenes) || !scenes.length) throw new Error('There are no scenes to export.');
  const headers = ['Scene', 'Start', 'End', 'Duration seconds', 'Narration', 'Visual direction', 'Shot type', 'Camera direction', 'Motion', 'Text overlay', 'Sound design', 'Transition', 'Editing notes'];
  const rows = scenes.map(scene => [
    scene.sceneIndex,
    formatTimecode(scene.startMs),
    formatTimecode(scene.endMs),
    ((scene.endMs - scene.startMs) / 1000).toFixed(3),
    scene.narration,
    scene.visualDescription,
    scene.shotType,
    scene.cameraDirection,
    scene.motion,
    scene.textOverlay,
    scene.soundDesign,
    scene.transitionHint,
    scene.editingNotes
  ]);
  return '\uFEFF' + [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

module.exports = {
  MAX_SRT_BYTES, MAX_CUES, MAX_CUE_TEXT,
  parseTimecode, formatTimecode, parseSrt,
  generateSceneDraft, buildCapCutCsv
};
