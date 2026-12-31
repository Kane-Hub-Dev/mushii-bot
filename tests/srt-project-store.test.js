'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  createSrtProjectStore,
  validateIdentity,
  sanitizeSourceName,
  MAX_SRT_VERSIONS
} = require('../lib/srt-project-store');

function makeTempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-srt-projects-'));
}

test('validates channel and project identity before constructing paths', () => {
  assert.deepEqual(validateIdentity('SIKE-SYSTEMS', 'project-001'), {
    channelId: 'sike-systems',
    projectId: 'project-001'
  });
  assert.throws(() => validateIdentity('../private', 'project-001'), /Unknown channel/);
  assert.throws(() => validateIdentity('sike-systems', '../escape'), /Invalid project_id/);
  assert.throws(() => validateIdentity('sike-systems', 'x'), /Invalid project_id/);
});

test('sanitizes source filenames and rejects path traversal components', () => {
  assert.equal(sanitizeSourceName('../../my voice.srt'), 'my_voice.srt');
  assert.equal(sanitizeSourceName('bad\u0000name.srt'), 'badname.srt');
  assert.equal(sanitizeSourceName('no-extension.txt'), 'upload.srt');
});

test('stores SRT versions privately without overwriting previous versions', () => {
  const root = makeTempRoot();
  const store = createSrtProjectStore({ root, now: () => new Date('2026-12-31T10:00:00.000Z') });
  const buffer1 = Buffer.from('1\n00:00:00,000 --> 00:00:01,000\nFirst version.\n', 'utf8');
  const buffer2 = Buffer.from('1\n00:00:00,000 --> 00:00:02,000\nSecond version.\n', 'utf8');
  const validation = { valid: true, errors: [], warnings: [], summary: { cueCount: 1, timedCueCount: 1, firstStartMs: 0, lastEndMs: 1000, totalSpanMs: 1000 } };

  const first = store.saveSrt({ channelId: 'sike-systems', projectId: 'project-001', fileName: 'narration.srt', buffer: buffer1, validation });
  const second = store.saveSrt({ channelId: 'sike-systems', projectId: 'project-001', fileName: 'narration.srt', buffer: buffer2, validation });

  assert.equal(first.version, 'v001');
  assert.equal(second.version, 'v002');
  assert.equal(store.readSrt({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' }).buffer.toString('utf8'), buffer1.toString('utf8'));
  assert.equal(store.readSrt({ channelId: 'sike-systems', projectId: 'project-001' }).buffer.toString('utf8'), buffer2.toString('utf8'));
  assert.equal(store.getLatestMetadata({ channelId: 'sike-systems', projectId: 'project-001' }).version, 'v002');

  const narrationDir = path.join(root, 'sike-systems', 'project-001', 'narration');
  const files = fs.readdirSync(narrationDir).sort();
  assert.deepEqual(files, [
    'srt_received_v001.meta.json',
    'srt_received_v001.srt',
    'srt_received_v002.meta.json',
    'srt_received_v002.srt'
  ]);
  assert.equal(fs.statSync(path.join(narrationDir, 'srt_received_v001.srt')).mode & 0o777, 0o600);
});

test('keeps channel workspaces separate and returns no SRT for an empty project', () => {
  const root = makeTempRoot();
  const store = createSrtProjectStore({ root });
  const buffer = Buffer.from('example srt');
  store.saveSrt({ channelId: 'sike-cinema', projectId: 'film-001', fileName: 'film.srt', buffer });
  assert.equal(store.readSrt({ channelId: 'sike-systems', projectId: 'film-001' }), null);
  assert.equal(store.readSrt({ channelId: 'sike-cinema', projectId: 'film-001' }).buffer.toString('utf8'), 'example srt');
});

test('detects tampering with a stored SRT payload', () => {
  const root = makeTempRoot();
  const store = createSrtProjectStore({ root });
  store.saveSrt({ channelId: 'kane-decoding', projectId: 'finance-001', fileName: 'voice.srt', buffer: Buffer.from('original') });
  const srtPath = path.join(root, 'kane-decoding', 'finance-001', 'narration', 'srt_received_v001.srt');
  fs.writeFileSync(srtPath, 'changed');
  assert.throws(() => store.readSrt({ channelId: 'kane-decoding', projectId: 'finance-001' }), /SHA-256 integrity check/);
});

test('rejects empty uploads and invalid identities before saving', () => {
  const root = makeTempRoot();
  const store = createSrtProjectStore({ root });
  assert.throws(() => store.saveSrt({ channelId: 'sike-systems', projectId: 'p1', fileName: 'v.srt', buffer: Buffer.alloc(0) }), /non-empty Buffer/);
  assert.throws(() => store.saveSrt({ channelId: 'bad-channel', projectId: 'project-001', fileName: 'v.srt', buffer: Buffer.from('x') }), /Unknown channel/);
});

test('rejects symlink escapes from the private root', () => {
  const root = makeTempRoot();
  const outside = makeTempRoot();
  fs.symlinkSync(outside, path.join(root, 'sike-systems'), 'dir');
  const store = createSrtProjectStore({ root });
  assert.throws(() => store.saveSrt({
    channelId: 'sike-systems',
    projectId: 'project-001',
    fileName: 'voice.srt',
    buffer: Buffer.from('payload')
  }), /outside the private root/);
});

test('caps version history to protect project storage from unlimited uploads', () => {
  const root = makeTempRoot();
  const store = createSrtProjectStore({ root });
  for (let index = 0; index < MAX_SRT_VERSIONS; index++) {
    store.saveSrt({
      channelId: 'sike-systems',
      projectId: 'project-001',
      fileName: 'voice.srt',
      buffer: Buffer.from('SRT version ' + index)
    });
  }
  assert.throws(() => store.saveSrt({
    channelId: 'sike-systems',
    projectId: 'project-001',
    fileName: 'voice.srt',
    buffer: Buffer.from('excess')
  }), /maximum of 50 stored SRT versions/);
});


test('rejects a symlinked narration directory and symlinked stored SRT files', () => {
  const root = makeTempRoot();
  const outside = makeTempRoot();
  const store = createSrtProjectStore({ root });
  const projectDir = path.join(root, 'sike-systems', 'project-001');
  fs.mkdirSync(projectDir, { recursive: true });
  fs.symlinkSync(outside, path.join(projectDir, 'narration'), 'dir');
  assert.throws(() => store.saveSrt({
    channelId: 'sike-systems',
    projectId: 'project-001',
    fileName: 'voice.srt',
    buffer: Buffer.from('payload')
  }), /real directory inside this project/);

  const safeRoot = makeTempRoot();
  const safeStore = createSrtProjectStore({ root: safeRoot });
  safeStore.saveSrt({
    channelId: 'sike-systems',
    projectId: 'project-002',
    fileName: 'voice.srt',
    buffer: Buffer.from('safe payload')
  });
  const narrationDir = path.join(safeRoot, 'sike-systems', 'project-002', 'narration');
  const storedPath = path.join(narrationDir, 'srt_received_v001.srt');
  fs.unlinkSync(storedPath);
  fs.symlinkSync(path.join(outside, 'outside.srt'), storedPath, 'file');
  fs.writeFileSync(path.join(outside, 'outside.srt'), 'outside payload');
  assert.throws(() => safeStore.readSrt({
    channelId: 'sike-systems',
    projectId: 'project-002'
  }), /regular file/);
});
