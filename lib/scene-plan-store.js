'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  DEFAULT_ROOT,
  resolveProjectDirectory
} = require('./srt-project-store');

const MAX_SCENE_PLAN_BYTES = 5 * 1024 * 1024;
const MAX_SCENE_PLAN_VERSIONS = 100;

function safeScenePlanDirectory(project, create = false) {
  const target = path.join(project.directory, 'scene-plans');
  if (!fs.existsSync(target)) {
    if (!create) return null;
    fs.mkdirSync(target, { recursive: false, mode: 0o700 });
  }
  const stats = fs.lstatSync(target);
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    throw new Error('Scene-plan storage path must be a real directory inside this project.');
  }
  const realPath = fs.realpathSync(target);
  if (path.dirname(realPath) !== project.directory) {
    throw new Error('Scene-plan storage directory resolves outside its project workspace.');
  }
  try { fs.chmodSync(realPath, 0o700); } catch {}
  return realPath;
}

function safeApprovalsDirectory(project, create = false) {
  const target = path.join(project.directory, 'scene-plan-approvals');
  if (!fs.existsSync(target)) {
    if (!create) return null;
    fs.mkdirSync(target, { recursive: false, mode: 0o700 });
  }
  const stats = fs.lstatSync(target);
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    throw new Error('Scene-plan approval path must be a real directory inside this project.');
  }
  const realPath = fs.realpathSync(target);
  if (path.dirname(realPath) !== project.directory) {
    throw new Error('Scene-plan approval directory resolves outside its project workspace.');
  }
  try { fs.chmodSync(realPath, 0o700); } catch {}
  return realPath;
}

function assertRegularFile(filePath) {
  const stats = fs.lstatSync(filePath);
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new Error('Stored scene-plan asset must be a regular file, not a symlink or special file.');
  }
}

function listScenePlanVersions(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .map(name => {
      const match = name.match(/^scene_plan_v(\d{3,})\.json$/i);
      return match ? Number(match[1]) : null;
    })
    .filter(Number.isSafeInteger)
    .sort((a, b) => a - b);
}

function atomicWrite(filePath, data) {
  const tempPath = filePath + '.' + process.pid + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
  try {
    fs.writeFileSync(tempPath, data, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try { fs.unlinkSync(tempPath); } catch {}
    throw error;
  }
}

function validateDraft(draft, channelId, projectId) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    throw new TypeError('Scene plan draft must be an object.');
  }
  if (draft.channelId !== channelId || draft.projectId !== projectId) {
    throw new Error('Scene-plan channel/project metadata does not match the target workspace.');
  }
  if (draft.status !== 'DRAFT' || draft.approvalState !== 'PENDING_CREATOR_REVIEW') {
    throw new Error('Only DRAFT scene plans awaiting creator review may be stored by this intake store.');
  }
  if (draft.validation?.valid !== true || draft.validation?.modelTimestampsIgnored !== true) {
    throw new Error('Scene plan must pass output validation and derive timing from the source SRT.');
  }
  if (!Array.isArray(draft.scenes) || draft.scenes.length === 0) {
    throw new Error('Scene plan must contain at least one validated scene.');
  }
}

function reserveNextVersion(directory) {
  const existing = listScenePlanVersions(directory);
  if (existing.length >= MAX_SCENE_PLAN_VERSIONS) {
    throw new Error('Project reached the maximum of ' + MAX_SCENE_PLAN_VERSIONS + ' stored scene-plan versions.');
  }
  let candidate = (existing.at(-1) || 0) + 1;
  while (candidate < Number.MAX_SAFE_INTEGER) {
    const version = 'v' + String(candidate).padStart(3, '0');
    const lockPath = path.join(directory, '.scene_plan_' + version + '.lock');
    try {
      fs.mkdirSync(lockPath, { recursive: false, mode: 0o700 });
    } catch (error) {
      if (error.code === 'EEXIST') { candidate++; continue; }
      throw error;
    }
    const filePath = path.join(directory, 'scene_plan_' + version + '.json');
    const metaPath = path.join(directory, 'scene_plan_' + version + '.meta.json');
    if (fs.existsSync(filePath) || fs.existsSync(metaPath)) {
      try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch {}
      candidate++;
      continue;
    }
    return { version, filePath, metaPath, lockPath };
  }
  throw new Error('Could not reserve a scene-plan version.');
}

function createScenePlanStore({ root = DEFAULT_ROOT, now = () => new Date() } = {}) {
  function saveDraft(draft) {
    const project = resolveProjectDirectory({
      root,
      channelId: draft?.channelId,
      projectId: draft?.projectId,
      create: true
    });
    validateDraft(draft, project.channelId, project.projectId);
    const directory = safeScenePlanDirectory(project, true);
    const payload = Buffer.from(JSON.stringify(draft, null, 2) + '\n', 'utf8');
    if (payload.length > MAX_SCENE_PLAN_BYTES) {
      throw new Error('Scene plan exceeds the ' + Math.floor(MAX_SCENE_PLAN_BYTES / 1024 / 1024) + ' MB private store limit.');
    }

    const timestamp = now();
    const storedAt = timestamp instanceof Date ? timestamp.toISOString() : new Date(timestamp).toISOString();
    const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
    const reservation = reserveNextVersion(directory);
    const metadata = {
      schemaVersion: 1,
      channelId: project.channelId,
      projectId: project.projectId,
      type: 'scene-intelligence-draft',
      version: reservation.version,
      storedFile: path.posix.join('scene-plans', path.basename(reservation.filePath)),
      sha256,
      sizeBytes: payload.length,
      status: 'DRAFT',
      approvalState: 'PENDING_CREATOR_REVIEW',
      storedAt
    };

    let draftWritten = false;
    try {
      atomicWrite(reservation.filePath, payload);
      draftWritten = true;
      atomicWrite(reservation.metaPath, Buffer.from(JSON.stringify(metadata, null, 2) + '\n', 'utf8'));
    } catch (error) {
      if (draftWritten) {
        try { fs.unlinkSync(reservation.filePath); } catch {}
      }
      throw error;
    } finally {
      try { fs.rmSync(reservation.lockPath, { recursive: true, force: true }); } catch {}
    }

    return {
      version: metadata.version,
      fileName: path.basename(reservation.filePath),
      sha256,
      storedAt,
      status: metadata.status,
      approvalState: metadata.approvalState
    };
  }

  function readDraft({ channelId, projectId, version } = {}) {
    const project = resolveProjectDirectory({ root, channelId, projectId, create: false });
    if (!project) return null;
    const directory = safeScenePlanDirectory(project, false);
    if (!directory) return null;
    const versions = listScenePlanVersions(directory);
    const selected = version ? Number(String(version).replace(/^v/i, '')) : versions.at(-1);
    if (!Number.isSafeInteger(selected) || selected < 1 || !versions.includes(selected)) return null;
    const versionLabel = 'v' + String(selected).padStart(3, '0');
    const filePath = path.join(directory, 'scene_plan_' + versionLabel + '.json');
    const metaPath = path.join(directory, 'scene_plan_' + versionLabel + '.meta.json');
    if (!fs.existsSync(filePath) || !fs.existsSync(metaPath)) return null;
    assertRegularFile(filePath);
    assertRegularFile(metaPath);
    const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (metadata.channelId !== project.channelId || metadata.projectId !== project.projectId || metadata.version !== versionLabel) {
      throw new Error('Stored scene-plan metadata does not match the requested channel/project/version.');
    }
    const buffer = fs.readFileSync(filePath);
    if (buffer.length !== metadata.sizeBytes) throw new Error('Stored scene plan failed its size integrity check.');
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    if (sha256 !== metadata.sha256) throw new Error('Stored scene plan failed its SHA-256 integrity check.');
    const draft = JSON.parse(buffer.toString('utf8'));
    validateDraft(draft, project.channelId, project.projectId);
    const approvalsDirectory = safeApprovalsDirectory(project, false);
    let approval = null;
    if (approvalsDirectory) {
      const approvalPath = path.join(approvalsDirectory, 'scene_plan_' + versionLabel + '.approval.json');
      if (fs.existsSync(approvalPath)) {
        assertRegularFile(approvalPath);
        const savedApproval = JSON.parse(fs.readFileSync(approvalPath, 'utf8'));
        if (savedApproval.channelId !== project.channelId || savedApproval.projectId !== project.projectId
          || savedApproval.version !== versionLabel || savedApproval.planSha256 !== metadata.sha256
          || savedApproval.status !== 'APPROVED' || savedApproval.approvalState !== 'APPROVED_BY_CREATOR') {
          throw new Error('Scene-plan approval record does not match this exact project plan.');
        }
        approval = savedApproval;
      }
    }
    const effectiveDraft = approval ? {
      ...draft,
      status: 'APPROVED',
      approvalState: 'APPROVED_BY_CREATOR',
      approvedAt: approval.approvedAt
    } : draft;
    return { metadata, draft: effectiveDraft, approval };
  }

  function approveDraft({ channelId, projectId, version } = {}) {
    const record = readDraft({ channelId, projectId, version });
    if (!record) throw new Error('Scene plan version was not found.');
    if (record.approval) throw new Error('This exact scene plan version is already approved.');
    if (record.draft.status !== 'DRAFT' || record.draft.approvalState !== 'PENDING_CREATOR_REVIEW') {
      throw new Error('Only a pending creator-review scene draft can be approved.');
    }
    const project = resolveProjectDirectory({ root, channelId, projectId, create: false });
    if (!project) throw new Error('Project workspace was not found.');
    const directory = safeApprovalsDirectory(project, true);
    const versionLabel = record.metadata.version;
    const approvalPath = path.join(directory, 'scene_plan_' + versionLabel + '.approval.json');
    const lockPath = path.join(directory, '.scene_plan_' + versionLabel + '.approval.lock');
    try { fs.mkdirSync(lockPath, { recursive: false, mode: 0o700 }); }
    catch (error) {
      if (error.code === 'EEXIST') throw new Error('This scene plan is currently being approved or already has an approval record.');
      throw error;
    }
    const stamp = now();
    const approvedAt = stamp instanceof Date ? stamp.toISOString() : new Date(stamp).toISOString();
    const approval = {
      schemaVersion: 1,
      channelId: project.channelId,
      projectId: project.projectId,
      version: versionLabel,
      planSha256: record.metadata.sha256,
      status: 'APPROVED',
      approvalState: 'APPROVED_BY_CREATOR',
      approvedAt
    };
    try {
      if (fs.existsSync(approvalPath)) throw new Error('This exact scene plan version is already approved.');
      atomicWrite(approvalPath, Buffer.from(JSON.stringify(approval, null, 2) + '\\n', 'utf8'));
    } finally {
      try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch {}
    }
    return {
      version: versionLabel,
      status: approval.status,
      approvalState: approval.approvalState,
      approvedAt
    };
  }

  function readLatestApprovedDraft({ channelId, projectId } = {}) {
    const project = resolveProjectDirectory({ root, channelId, projectId, create: false });
    if (!project) return null;
    const directory = safeScenePlanDirectory(project, false);
    if (!directory) return null;
    const versions = listScenePlanVersions(directory).reverse();
    for (const version of versions) {
      const record = readDraft({
        channelId,
        projectId,
        version: 'v' + String(version).padStart(3, '0')
      });
      if (record?.approval) return record;
    }
    return null;
  }

  function getLatestMetadata({ channelId, projectId } = {}) {
    const result = readDraft({ channelId, projectId });
    return result ? result.metadata : null;
  }

  return { saveDraft, readDraft, approveDraft, readLatestApprovedDraft, getLatestMetadata };
}

const defaultStore = createScenePlanStore();

module.exports = {
  DEFAULT_ROOT,
  MAX_SCENE_PLAN_BYTES,
  MAX_SCENE_PLAN_VERSIONS,
  createScenePlanStore,
  saveDraft: defaultStore.saveDraft,
  readDraft: defaultStore.readDraft,
  approveDraft: defaultStore.approveDraft,
  readLatestApprovedDraft: defaultStore.readLatestApprovedDraft,
  getLatestMetadata: defaultStore.getLatestMetadata
};
