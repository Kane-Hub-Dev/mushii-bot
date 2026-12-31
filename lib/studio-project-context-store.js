'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DEFAULT_ROOT, resolveProjectDirectory } = require('./srt-project-store');

const MAX_CONTEXT_BYTES = 1024 * 1024;
const MAX_CONTEXT_VERSIONS = 50;
const CHANNELS = new Set(['sike-systems', 'sike-cinema', 'kane-decoding']);
const PROJECT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/;
const REFERENCE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,79}$/;

function cleanText(value, label, maxLength, required = false) {
  if (value === undefined || value === null) {
    if (required) throw new Error(label + ' is required.');
    return '';
  }
  if (typeof value !== 'string') throw new Error(label + ' must be text.');
  const result = value.replace(/\u0000/g, '').trim();
  if (required && !result) throw new Error(label + ' is required.');
  if (result.length > maxLength) throw new Error(label + ' exceeds ' + maxLength + ' characters.');
  return result;
}

function normalizeReferences(values, label, maxItems = 300) {
  if (values === undefined || values === null) return [];
  if (!Array.isArray(values)) throw new Error(label + ' must be an array.');
  if (values.length > maxItems) throw new Error(label + ' exceeds ' + maxItems + ' entries.');
  const seen = new Set();
  return values.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(label + ' entry ' + (index + 1) + ' must be an object.');
    }
    const id = cleanText(item.id, label + ' reference ID', 80, true);
    if (!REFERENCE_ID_PATTERN.test(id)) throw new Error(label + ' reference ID has invalid characters.');
    if (seen.has(id)) throw new Error(label + ' contains duplicate reference ID ' + id + '.');
    seen.add(id);
    const sourceUrl = cleanText(item.sourceUrl || item.url, label + ' source URL', 2000);
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) throw new Error(label + ' source URLs must use HTTPS.');
    return {
      id,
      label: cleanText(item.label || item.title || id, label + ' label', 240),
      sourceUrl,
      publicationDate: cleanText(item.publicationDate || item.date, label + ' publication date', 80),
      claimSupported: cleanText(item.claimSupported || item.note, label + ' claim supported', 1200),
      rightsStatus: cleanText(item.rightsStatus, label + ' rights status', 80),
      verifiedByCreator: item.verifiedByCreator === true
    };
  });
}

function normalizeContextInput(input, channelId, projectId) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Project context must be a JSON object.');
  const channel = String(channelId || '').trim().toLowerCase();
  const project = String(projectId || '').trim();
  if (!CHANNELS.has(channel)) throw new Error('Unknown channel_id.');
  if (!PROJECT_ID_PATTERN.test(project)) throw new Error('Invalid project_id.');

  const declaredChannel = String(input.channelId || input.channel_id || '').trim().toLowerCase();
  const declaredProject = String(input.projectId || input.project_id || '').trim();
  if (declaredChannel !== channel || declaredProject !== project) {
    throw new Error('Project context channel_id/project_id must exactly match the command.');
  }
  const schemaVersion = Number(input.schemaVersion || input.schema_version || 1);
  if (schemaVersion !== 1) throw new Error('Only project-context schemaVersion 1 is supported.');

  const evidenceReferences = normalizeReferences(input.evidenceReferences || input.evidence_references, 'evidenceReferences');
  const dataReferences = normalizeReferences(input.dataReferences || input.data_references, 'dataReferences');
  const continuityReferences = normalizeReferences(input.continuityReferences || input.continuity_references, 'continuityReferences');
  const allowedCanonSceneIds = Array.isArray(input.allowedCanonSceneIds || input.allowed_canon_scene_ids)
    ? (input.allowedCanonSceneIds || input.allowed_canon_scene_ids).map(value => cleanText(String(value), 'Canon scene ID', 80, true))
    : [];
  if (allowedCanonSceneIds.length > 1000) throw new Error('allowedCanonSceneIds exceeds 1000 entries.');
  if (new Set(allowedCanonSceneIds).size !== allowedCanonSceneIds.length) throw new Error('allowedCanonSceneIds contains duplicates.');

  const title = cleanText(input.title, 'Project title', 240);
  const scriptVersion = cleanText(input.scriptVersion || input.script_version, 'scriptVersion', 100, true);
  const approvedScriptText = cleanText(input.approvedScriptText || input.approved_script_text, 'approvedScriptText', 500000, true);
  const language = cleanText(input.language || input.locale, 'language', 40);
  const approvedStyleGuide = cleanText(input.approvedStyleGuide || input.approved_style_guide, 'approvedStyleGuide', 12000);
  const sourceNotes = cleanText(input.sourceNotes || input.source_notes, 'sourceNotes', 12000);

  if (channel === 'sike-systems' && evidenceReferences.length === 0) {
    throw new Error('SIKE Systems context requires at least one evidence reference.');
  }

  return {
    schemaVersion: 1,
    channelId: channel,
    projectId: project,
    title,
    scriptVersion,
    approvedScriptText,
    scriptApproval: 'DRAFT_PENDING_CREATOR_APPROVAL',
    language,
    approvedStyleGuide,
    evidenceReferences,
    dataReferences,
    continuityReferences,
    allowedCanonSceneIds,
    sourceNotes,
    createdAt: new Date().toISOString()
  };
}

function safeContextDirectory(project, create = false) {
  const target = path.join(project.directory, 'project-context');
  if (!fs.existsSync(target)) {
    if (!create) return null;
    fs.mkdirSync(target, { recursive: false, mode: 0o700 });
  }
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('Project-context path must be a real directory inside the project.');
  const realPath = fs.realpathSync(target);
  if (path.dirname(realPath) !== project.directory) throw new Error('Project-context path resolves outside its project workspace.');
  try { fs.chmodSync(realPath, 0o700); } catch {}
  return realPath;
}

function assertRegularFile(filePath) {
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('Project-context asset must be a regular file.');
}

function listVersions(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .map(name => {
      const match = name.match(/^project_context_v(\d{3,})\.json$/i);
      return match ? Number(match[1]) : null;
    })
    .filter(Number.isSafeInteger)
    .sort((a, b) => a - b);
}

function atomicWrite(filePath, payload) {
  const tempPath = filePath + '.' + process.pid + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try {
    fs.writeFileSync(tempPath, payload, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try { fs.unlinkSync(tempPath); } catch {}
    throw error;
  }
}

function createProjectContextStore({ root = DEFAULT_ROOT, now = () => new Date() } = {}) {
  function writeContext(context) {
    const project = resolveProjectDirectory({
      root,
      channelId: context.channelId,
      projectId: context.projectId,
      create: true
    });
    const directory = safeContextDirectory(project, true);
    const versions = listVersions(directory);
    if (versions.length >= MAX_CONTEXT_VERSIONS) throw new Error('Project reached the maximum of ' + MAX_CONTEXT_VERSIONS + ' context versions.');
    const payload = Buffer.from(JSON.stringify(context, null, 2) + '\n', 'utf8');
    if (payload.length > MAX_CONTEXT_BYTES) throw new Error('Project context exceeds the 1 MB private storage limit.');

    let candidate = (versions.at(-1) || 0) + 1;
    let reservation;
    while (candidate < Number.MAX_SAFE_INTEGER) {
      const version = 'v' + String(candidate).padStart(3, '0');
      const lockPath = path.join(directory, '.project_context_' + version + '.lock');
      try { fs.mkdirSync(lockPath, { mode: 0o700 }); }
      catch (error) { if (error.code === 'EEXIST') { candidate++; continue; } throw error; }
      const contextPath = path.join(directory, 'project_context_' + version + '.json');
      const metadataPath = path.join(directory, 'project_context_' + version + '.meta.json');
      if (fs.existsSync(contextPath) || fs.existsSync(metadataPath)) {
        try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch {}
        candidate++;
        continue;
      }
      reservation = { version, lockPath, contextPath, metadataPath };
      break;
    }
    if (!reservation) throw new Error('Could not reserve a project-context version.');

    const stamp = now();
    const storedAt = stamp instanceof Date ? stamp.toISOString() : new Date(stamp).toISOString();
    const metadata = {
      schemaVersion: 1,
      channelId: context.channelId,
      projectId: context.projectId,
      version: reservation.version,
      status: context.scriptApproval,
      storedAt,
      sizeBytes: payload.length,
      sha256: crypto.createHash('sha256').update(payload).digest('hex')
    };
    let written = false;
    try {
      atomicWrite(reservation.contextPath, payload);
      written = true;
      atomicWrite(reservation.metadataPath, Buffer.from(JSON.stringify(metadata, null, 2) + '\n', 'utf8'));
    } catch (error) {
      if (written) { try { fs.unlinkSync(reservation.contextPath); } catch {} }
      throw error;
    } finally {
      try { fs.rmSync(reservation.lockPath, { recursive: true, force: true }); } catch {}
    }
    return metadata;
  }

  function saveDraftContext(input, channelId, projectId) {
    return writeContext(normalizeContextInput(input, channelId, projectId));
  }

  function readContext({ channelId, projectId, version } = {}) {
    const project = resolveProjectDirectory({ root, channelId, projectId, create: false });
    if (!project) return null;
    const directory = safeContextDirectory(project, false);
    if (!directory) return null;
    const versions = listVersions(directory);
    const selected = version ? Number(String(version).replace(/^v/i, '')) : versions.at(-1);
    if (!Number.isSafeInteger(selected) || selected < 1 || !versions.includes(selected)) return null;
    const label = 'v' + String(selected).padStart(3, '0');
    const contextPath = path.join(directory, 'project_context_' + label + '.json');
    const metadataPath = path.join(directory, 'project_context_' + label + '.meta.json');
    if (!fs.existsSync(contextPath) || !fs.existsSync(metadataPath)) return null;
    assertRegularFile(contextPath);
    assertRegularFile(metadataPath);
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    if (metadata.channelId !== project.channelId || metadata.projectId !== project.projectId || metadata.version !== label) {
      throw new Error('Project-context metadata does not match the requested workspace/version.');
    }
    const buffer = fs.readFileSync(contextPath);
    if (buffer.length !== metadata.sizeBytes) throw new Error('Project context failed its size integrity check.');
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    if (sha256 !== metadata.sha256) throw new Error('Project context failed its SHA-256 integrity check.');
    const context = JSON.parse(buffer.toString('utf8'));
    if (context.channelId !== project.channelId || context.projectId !== project.projectId) {
      throw new Error('Stored project context has a channel/project mismatch.');
    }
    return { metadata, context };
  }

  function approveContext({ channelId, projectId, version } = {}) {
    const current = readContext({ channelId, projectId, version });
    if (!current) throw new Error('Project context version was not found.');
    if (current.context.scriptApproval === 'APPROVED') throw new Error('This context version is already approved.');
    const approved = {
      ...current.context,
      scriptApproval: 'APPROVED',
      referencesReviewedByCreator: true,
      approvedAt: (() => {
        const stamp = now();
        return stamp instanceof Date ? stamp.toISOString() : new Date(stamp).toISOString();
      })(),
      approvedFromVersion: current.metadata.version
    };
    const metadata = writeContext(approved);
    return metadata;
  }

  function readLatestApprovedContext({ channelId, projectId } = {}) {
    const project = resolveProjectDirectory({ root, channelId, projectId, create: false });
    if (!project) return null;
    const directory = safeContextDirectory(project, false);
    if (!directory) return null;
    const versions = listVersions(directory).reverse();
    for (const version of versions) {
      const record = readContext({ channelId, projectId, version: 'v' + String(version).padStart(3, '0') });
      if (record?.context?.scriptApproval === 'APPROVED') return record;
    }
    return null;
  }

  return { saveDraftContext, readContext, approveContext, readLatestApprovedContext };
}

const defaultStore = createProjectContextStore();

module.exports = {
  DEFAULT_ROOT,
  MAX_CONTEXT_BYTES,
  MAX_CONTEXT_VERSIONS,
  CHANNELS,
  normalizeContextInput,
  createProjectContextStore,
  saveDraftContext: defaultStore.saveDraftContext,
  readContext: defaultStore.readContext,
  approveContext: defaultStore.approveContext,
  readLatestApprovedContext: defaultStore.readLatestApprovedContext
};
