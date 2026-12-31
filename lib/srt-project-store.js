'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CHANNELS = new Set(['sike-systems', 'sike-cinema', 'kane-decoding']);
const DEFAULT_ROOT = path.resolve(__dirname, '../data/private/studio-projects');
const MAX_SRT_BYTES = 2 * 1024 * 1024;
const MAX_SRT_VERSIONS = 50;
const PROJECT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/;

function validateIdentity(channelId, projectId) {
  const channel = String(channelId || '').trim().toLowerCase();
  const project = String(projectId || '').trim();
  if (!CHANNELS.has(channel)) throw new Error('Unknown channel_id.');
  if (!PROJECT_ID_PATTERN.test(project)) throw new Error('Invalid project_id.');
  return { channelId: channel, projectId: project };
}

function sanitizeSourceName(value) {
  const original = path.basename(String(value || 'unnamed.srt'));
  const cleaned = original
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 100);
  return cleaned.toLowerCase().endsWith('.srt') ? cleaned : 'upload.srt';
}

function ensureInside(root, target) {
  const relative = path.relative(root, target);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Resolved project storage path is outside the private root.');
  }
  return target;
}

function projectDirectory(root, channelId, projectId, create = false) {
  const identity = validateIdentity(channelId, projectId);
  const safeRoot = path.resolve(root || DEFAULT_ROOT);
  fs.mkdirSync(safeRoot, { recursive: true, mode: 0o700 });
  const realRoot = fs.realpathSync(safeRoot);
  const channelPath = path.join(realRoot, identity.channelId);

  if (!fs.existsSync(channelPath)) {
    if (!create) return null;
    fs.mkdirSync(channelPath, { recursive: true, mode: 0o700 });
  }
  const realChannel = fs.realpathSync(channelPath);
  if (path.dirname(realChannel) !== realRoot) {
    throw new Error('Channel storage directory resolves outside the private root.');
  }

  const projectPath = path.join(realChannel, identity.projectId);
  if (!fs.existsSync(projectPath)) {
    if (!create) return null;
    fs.mkdirSync(projectPath, { recursive: true, mode: 0o700 });
  }
  const realProject = fs.realpathSync(projectPath);
  if (path.dirname(realProject) !== realChannel) {
    throw new Error('Project storage directory resolves outside its channel workspace.');
  }

  try {
    fs.chmodSync(realProject, 0o700);
    fs.chmodSync(realChannel, 0o700);
  } catch {}
  return { ...identity, root: realRoot, directory: realProject };
}

function narrationDirectoryFor(project, create = false) {
  const target = path.join(project.directory, 'narration');
  if (!fs.existsSync(target)) {
    if (!create) return null;
    fs.mkdirSync(target, { recursive: false, mode: 0o700 });
  }
  const stats = fs.lstatSync(target);
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    throw new Error('Narration storage path must be a real directory inside this project.');
  }
  const realPath = fs.realpathSync(target);
  if (path.dirname(realPath) !== project.directory) {
    throw new Error('Narration storage directory resolves outside its project workspace.');
  }
  try { fs.chmodSync(realPath, 0o700); } catch {}
  return realPath;
}

function assertRegularFile(filePath) {
  const stats = fs.lstatSync(filePath);
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new Error('Stored SRT asset must be a regular file, not a symlink or special file.');
  }
}

function resolveProjectDirectory({ root = DEFAULT_ROOT, channelId, projectId, create = false } = {}) {
  return projectDirectory(root, channelId, projectId, create);
}

function atomicWrite(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const tempPath = filePath + '.' + process.pid + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try {
    fs.writeFileSync(tempPath, data, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try { fs.unlinkSync(tempPath); } catch {}
    throw error;
  }
}

function listVersions(narrationDirectory) {
  if (!fs.existsSync(narrationDirectory)) return [];
  return fs.readdirSync(narrationDirectory)
    .map(name => {
      const match = name.match(/^srt_received_v(\d{3,})\.srt$/i);
      return match ? Number(match[1]) : null;
    })
    .filter(Number.isSafeInteger)
    .sort((a, b) => a - b);
}

function summarizeValidation(parsed) {
  return {
    valid: Boolean(parsed?.valid),
    cueCount: Number(parsed?.summary?.cueCount) || 0,
    timedCueCount: Number(parsed?.summary?.timedCueCount) || 0,
    errorCount: Array.isArray(parsed?.errors) ? parsed.errors.length : 0,
    warningCount: Array.isArray(parsed?.warnings) ? parsed.warnings.length : 0,
    firstStartMs: Number.isFinite(parsed?.summary?.firstStartMs) ? parsed.summary.firstStartMs : null,
    lastEndMs: Number.isFinite(parsed?.summary?.lastEndMs) ? parsed.summary.lastEndMs : null,
    totalSpanMs: Number.isFinite(parsed?.summary?.totalSpanMs) ? parsed.summary.totalSpanMs : 0
  };
}

function createSrtProjectStore({ root = DEFAULT_ROOT, now = () => new Date() } = {}) {
  function saveSrt({ channelId, projectId, fileName, buffer, validation }) {
    const project = projectDirectory(root, channelId, projectId, true);
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new TypeError('SRT buffer must be a non-empty Buffer.');
    if (buffer.length > MAX_SRT_BYTES) throw new Error('SRT exceeds the private store size limit.');
    const narrationDirectory = narrationDirectoryFor(project, true);
    const existing = listVersions(narrationDirectory);
    if (existing.length >= MAX_SRT_VERSIONS) throw new Error('Project reached the maximum of ' + MAX_SRT_VERSIONS + ' stored SRT versions.');
    const versionNumber = (existing.at(-1) || 0) + 1;
    const version = 'v' + String(versionNumber).padStart(3, '0');
    const storedName = 'srt_received_' + version + '.srt';
    const metaName = 'srt_received_' + version + '.meta.json';
    const storedPath = ensureInside(project.root, path.join(narrationDirectory, storedName));
    const metaPath = ensureInside(project.root, path.join(narrationDirectory, metaName));
    const metadata = {
      schemaVersion: 1,
      channelId: project.channelId,
      projectId: project.projectId,
      type: 'creator-returned-srt',
      version,
      sourceFileName: sanitizeSourceName(fileName),
      storedFile: path.posix.join('narration', storedName),
      sizeBytes: buffer.length,
      sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
      receivedAt: now().toISOString(),
      validation: summarizeValidation(validation)
    };

    let srtWritten = false;
    try {
      atomicWrite(storedPath, buffer);
      srtWritten = true;
      atomicWrite(metaPath, Buffer.from(JSON.stringify(metadata, null, 2) + '\n', 'utf8'));
    } catch (error) {
      if (srtWritten) {
        try { fs.unlinkSync(storedPath); } catch {}
      }
      throw error;
    }
    return metadata;
  }

  function readSrt({ channelId, projectId, version } = {}) {
    const project = projectDirectory(root, channelId, projectId, false);
    if (!project) return null;
    const narrationDirectory = narrationDirectoryFor(project, false);
    if (!narrationDirectory) return null;
    const versions = listVersions(narrationDirectory);
    const selectedVersion = version
      ? Number(String(version).replace(/^v/i, ''))
      : versions.at(-1);
    if (!Number.isSafeInteger(selectedVersion) || selectedVersion < 1 || !versions.includes(selectedVersion)) {
      return null;
    }
    const versionLabel = 'v' + String(selectedVersion).padStart(3, '0');
    const storedName = 'srt_received_' + versionLabel + '.srt';
    const metaName = 'srt_received_' + versionLabel + '.meta.json';
    const storedPath = ensureInside(project.root, path.join(narrationDirectory, storedName));
    const metaPath = ensureInside(project.root, path.join(narrationDirectory, metaName));
    if (!fs.existsSync(storedPath) || !fs.existsSync(metaPath)) return null;

    assertRegularFile(storedPath);
    assertRegularFile(metaPath);
    const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (metadata.channelId !== project.channelId || metadata.projectId !== project.projectId || metadata.version !== versionLabel) {
      throw new Error('Stored SRT metadata does not match the requested channel/project/version.');
    }
    const buffer = fs.readFileSync(storedPath);
    const digest = crypto.createHash('sha256').update(buffer).digest('hex');
    if (digest !== metadata.sha256) throw new Error('Stored SRT failed its SHA-256 integrity check.');
    return { metadata, buffer };
  }

  function getLatestMetadata({ channelId, projectId } = {}) {
    const result = readSrt({ channelId, projectId });
    return result ? result.metadata : null;
  }

  return { saveSrt, readSrt, getLatestMetadata };
}

const defaultStore = createSrtProjectStore();

module.exports = {
  CHANNELS,
  DEFAULT_ROOT,
  MAX_SRT_BYTES,
  MAX_SRT_VERSIONS,
  validateIdentity,
  resolveProjectDirectory,
  sanitizeSourceName,
  createSrtProjectStore,
  saveSrt: defaultStore.saveSrt,
  readSrt: defaultStore.readSrt,
  getLatestMetadata: defaultStore.getLatestMetadata
};
