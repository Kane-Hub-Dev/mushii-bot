'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {
  normalizeAudioFilename, detectAudioFormat, storeAudio,
  removeStoredAudio, getStoredAudioPath, MAX_AUDIO_BYTES
} = require('../lib/studio-audio-storage');

const audioId = '123e4567-e89b-42d3-a456-426614174000';
const mp3 = Buffer.from([0x49,0x44,0x33,0x03,0x00,0x00]);

test('normalizes audio filenames to a supported extension without trusting directories', () => {
  assert.deepEqual(normalizeAudioFilename('../../voice/narration.MP3'), { filename:'narration.MP3', extension:'.mp3' });
  assert.throws(() => normalizeAudioFilename('script.pdf'), /Supported audio formats/);
  assert.throws(() => normalizeAudioFilename(''), /filename/);
  assert.equal(detectAudioFormat(mp3, '.mp3').mimeType, 'audio/mpeg');
  assert.throws(() => detectAudioFormat(Buffer.from('not audio'), '.mp3'), /does not match/);
});

test('stores private audio outside the application tree and resolves only generated storage keys', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mushii-private-audio-'));
  try {
    const stored = await storeAudio({ buffer:mp3, filename:'narration.mp3', storageDir:directory, audioId });
    assert.equal(stored.audioId, audioId);
    assert.equal(stored.mimeType, 'audio/mpeg');
    assert.equal(stored.byteSize, mp3.length);
    assert.match(stored.storageKey, /^[0-9a-f-]{36}\.mp3$/i);
    const storedPath = await getStoredAudioPath({ storageKey:stored.storageKey, storageDir:directory });
    assert.deepEqual(await fs.readFile(storedPath), mp3);
    await removeStoredAudio({ storageKey:stored.storageKey, storageDir:directory });
    await assert.rejects(fs.stat(storedPath), { code:'ENOENT' });
  } finally {
    await fs.rm(directory, { recursive:true, force:true });
  }
});

test('refuses missing storage configuration, application-public paths and oversized files', async () => {
  await assert.rejects(storeAudio({ buffer:mp3, filename:'voice.mp3', storageDir:'' }), /STUDIO_STORAGE_DIR/);
  assert.throws(() => normalizeAudioFilename('voice.exe'), /Supported audio formats/);
  assert.equal(MAX_AUDIO_BYTES, 100 * 1024 * 1024);
  await assert.rejects(
    storeAudio({ buffer:mp3, filename:'voice.mp3', storageDir:path.join(__dirname,'..','tests','.audio-not-private') }),
    /outside the application repository/
  );
});

test('rejects path-like and malformed storage keys', async () => {
  await assert.rejects(getStoredAudioPath({ storageKey:'../../secrets', storageDir:'/tmp' }), /Invalid audio storage key/);
  await assert.rejects(removeStoredAudio({ storageKey:'voice.mp3', storageDir:'/tmp' }), /Invalid audio storage key/);
});
