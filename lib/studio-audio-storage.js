'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
const AUDIO_FORMATS = {
  '.mp3': { mimeType: 'audio/mpeg', matches: buffer =>
    buffer.length >= 4 && ((buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) ||
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) },
  '.wav': { mimeType: 'audio/wav', matches: buffer =>
    buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE' },
  '.m4a': { mimeType: 'audio/mp4', matches: buffer =>
    buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp' },
  '.ogg': { mimeType: 'audio/ogg', matches: buffer =>
    buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS' },
  '.flac': { mimeType: 'audio/flac', matches: buffer =>
    buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'fLaC' }
};
const STORAGE_KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(mp3|wav|m4a|ogg|flac)$/i;

function normalizeAudioFilename(value) {
  if (typeof value !== 'string') throw new Error('Audio filename is required.');
  const filename = value.replace(/\\/g, '/').split('/').pop().replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!filename || filename.length > 255) throw new Error('Audio filename must be between 1 and 255 characters.');
  const extension = path.extname(filename).toLowerCase();
  if (!Object.hasOwn(AUDIO_FORMATS, extension)) throw new Error('Supported audio formats: MP3, WAV, M4A, OGG and FLAC.');
  return { filename, extension };
}

function detectAudioFormat(buffer, extension) {
  const format = AUDIO_FORMATS[extension];
  if (!format || !Buffer.isBuffer(buffer) || !format.matches(buffer)) {
    throw new Error('The uploaded file does not match its supported audio file type.');
  }
  return { extension, mimeType: format.mimeType };
}

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

async function resolveStorageRoot(storageDir) {
  if (typeof storageDir !== 'string' || !storageDir.trim()) {
    throw new Error('Private audio storage is not configured. Configure STUDIO_STORAGE_DIR on a persistent private volume.');
  }
  const configured = path.resolve(storageDir);
  const applicationRoot = path.resolve(__dirname, '..');
  if (isWithin(applicationRoot, configured)) {
    throw new Error('STUDIO_STORAGE_DIR must be outside the application repository and public website folders.');
  }
  await fs.mkdir(configured, { recursive: true, mode: 0o700 });
  const realRoot = await fs.realpath(configured);
  if (isWithin(applicationRoot, realRoot)) {
    throw new Error('STUDIO_STORAGE_DIR must be outside the application repository and public website folders.');
  }
  return realRoot;
}

async function storeAudio({ buffer, filename, storageDir, audioId = randomUUID() }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new Error('Choose a non-empty audio file.');
  if (buffer.length > MAX_AUDIO_BYTES) throw new Error('Audio file exceeds the 100 MB upload limit.');
  const normalized = normalizeAudioFilename(filename);
  const format = detectAudioFormat(buffer, normalized.extension);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(audioId)) {
    throw new Error('Invalid internal audio ID.');
  }
  const root = await resolveStorageRoot(storageDir);
  const storageKey = audioId + normalized.extension;
  const absolutePath = path.join(root, storageKey);
  const handle = await fs.open(absolutePath, 'wx', 0o600);
  try {
    await handle.writeFile(buffer);
    await handle.sync();
  } catch (error) {
    await handle.close().catch(() => {});
    await fs.unlink(absolutePath).catch(() => {});
    throw error;
  }
  await handle.close();
  return {
    audioId,
    storageKey,
    originalFilename: normalized.filename,
    mimeType: format.mimeType,
    byteSize: buffer.length
  };
}

async function removeStoredAudio({ storageKey, storageDir }) {
  if (!STORAGE_KEY_RE.test(String(storageKey || ''))) throw new Error('Invalid audio storage key.');
  const root = await resolveStorageRoot(storageDir);
  const absolutePath = path.join(root, storageKey);
  await fs.unlink(absolutePath).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
}

async function getStoredAudioPath({ storageKey, storageDir }) {
  if (!STORAGE_KEY_RE.test(String(storageKey || ''))) throw new Error('Invalid audio storage key.');
  const root = await resolveStorageRoot(storageDir);
  const absolutePath = path.join(root, storageKey);
  const realPath = await fs.realpath(absolutePath);
  if (!isWithin(root, realPath)) throw new Error('Audio storage path is invalid.');
  return realPath;
}

module.exports = {
  MAX_AUDIO_BYTES,
  normalizeAudioFilename,
  detectAudioFormat,
  resolveStorageRoot,
  storeAudio,
  removeStoredAudio,
  getStoredAudioPath
};
