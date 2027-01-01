'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DEFAULT_ROOT, resolveProjectDirectory } = require('./srt-project-store');

const CHANNELS = new Set(['sike-systems', 'sike-cinema', 'kane-decoding']);
const PROJECT_STATUSES = new Set([
  'INTAKE', 'PLANNING', 'ACTIVE', 'WAITING_FOR_CREATOR', 'BLOCKED',
  'PAUSED', 'REVIEW', 'COMPLETED', 'CANCELLED'
]);
const ACTIVITY_STATUSES = new Set([
  'NOT_STARTED', 'IN_PROGRESS', 'WAITING_FOR_CREATOR', 'BLOCKED',
  'PAUSED', 'COMPLETED', 'REJECTED', 'SKIPPED_OPTIONAL'
]);
const ARTIFACT_STATUSES = new Set([
  'DRAFT', 'NEEDS_CORRECTION', 'REVIEW', 'APPROVED', 'LOCKED', 'REJECTED'
]);
const DECISIONS = new Set(['APPROVE', 'REQUEST_CHANGE', 'REJECT']);
const PROJECT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/;
const RECORD_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const MAX_PROGRESS_BYTES = 1024 * 1024;
const MAX_PROGRESS_VERSIONS = 200;
const MAX_ACTIVITIES = 150;
const MAX_ARTIFACTS = 500;
const MAX_CHANGE_LOG = 2000;

function cleanText(value, label, maxLength, required = false) {
  if (value === undefined || value === null) {
    if (required) throw new Error(label + ' is required.');
    return '';
  }
  if (typeof value !== 'string') throw new TypeError(label + ' must be text.');
  const result = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (required && !result) throw new Error(label + ' is required.');
  if (result.length > maxLength) throw new Error(label + ' exceeds ' + maxLength + ' characters.');
  return result;
}

function normalizeIdentity(channelId, projectId) {
  const channel = cleanText(channelId, 'channel_id', 40, true).toLowerCase();
  const project = cleanText(projectId, 'project_id', 64, true);
  if (!CHANNELS.has(channel)) throw new Error('Unknown channel_id.');
  if (!PROJECT_ID_PATTERN.test(project)) throw new Error('Invalid project_id.');
  return { channelId: channel, projectId: project };
}

function normalizeIds(values, label, maxItems = 100) {
  if (values === undefined || values === null) return [];
  if (!Array.isArray(values)) throw new TypeError(label + ' must be an array.');
  if (values.length > maxItems) throw new Error(label + ' exceeds ' + maxItems + ' entries.');
  const seen = new Set();
  return values.map((value, index) => {
    const id = cleanText(value, label + ' item ' + (index + 1), 80, true);
    if (!RECORD_ID_PATTERN.test(id)) throw new Error(label + ' contains an invalid ID.');
    if (seen.has(id)) throw new Error(label + ' contains duplicate ID ' + id + '.');
    seen.add(id);
    return id;
  });
}

function normalizeArtifactRefs(values, label) {
  if (values === undefined || values === null) return [];
  if (!Array.isArray(values)) throw new TypeError(label + ' must be an array.');
  if (values.length > 100) throw new Error(label + ' exceeds 100 entries.');
  const seen = new Set();
  return values.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(label + ' entry ' + (index + 1) + ' must be an object.');
    }
    const artifactId = cleanText(value.artifactId || value.artifact_id, label + ' artifactId', 80, true);
    const version = cleanText(value.version, label + ' version', 64, true);
    if (!RECORD_ID_PATTERN.test(artifactId) || !VERSION_PATTERN.test(version)) {
      throw new Error(label + ' contains an invalid artifact reference.');
    }
    const key = artifactId + '@' + version;
    if (seen.has(key)) throw new Error(label + ' contains duplicate reference ' + key + '.');
    seen.add(key);
    return { artifactId, version };
  });
}

function normalizeEvidence(values, label = 'Evidence') {
  if (values === undefined || values === null) return [];
  if (!Array.isArray(values)) throw new TypeError(label + ' must be an array.');
  if (values.length > 50) throw new Error(label + ' exceeds 50 entries.');
  return values.map((value, index) => {
    if (typeof value === 'string') {
      return { type: 'NOTE', reference: '', description: cleanText(value, label + ' item ' + (index + 1), 1200, true) };
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(label + ' item ' + (index + 1) + ' must be text or an object.');
    }
    return {
      type: cleanText(value.type || 'NOTE', label + ' type', 40, true).toUpperCase(),
      reference: cleanText(value.reference || value.ref || '', label + ' reference', 500),
      description: cleanText(value.description || value.note || '', label + ' description', 1200, true)
    };
  });
}

function normalizeActivities(values) {
  if (!Array.isArray(values) || values.length === 0) throw new Error('At least one project activity is required.');
  if (values.length > MAX_ACTIVITIES) throw new Error('Project exceeds the maximum of ' + MAX_ACTIVITIES + ' activities.');
  const seen = new Set();
  const activities = values.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Each activity must be an object.');
    const activityId = cleanText(value.activityId || value.activity_id, 'activityId', 80, true);
    if (!RECORD_ID_PATTERN.test(activityId)) throw new Error('Invalid activityId: ' + activityId);
    if (seen.has(activityId)) throw new Error('Duplicate activityId: ' + activityId);
    seen.add(activityId);
    return {
      activityId,
      order: Number.isSafeInteger(value.order) && value.order > 0 ? value.order : index + 1,
      title: cleanText(value.title, 'Activity title', 200, true),
      goal: cleanText(value.goal, 'Activity goal', 1200),
      required: value.required !== false,
      dependencies: normalizeIds(value.dependencies, 'Activity dependencies'),
      approvalRequirements: normalizeArtifactRefs(value.approvalRequirements || value.approval_requirements, 'Activity approval requirements'),
      status: 'NOT_STARTED',
      readiness: 'WAITING_FOR_DEPENDENCIES',
      evidence: [],
      createdAt: null,
      completedAt: null
    };
  });
  for (const activity of activities) {
    for (const dependencyId of activity.dependencies) {
      if (!seen.has(dependencyId)) throw new Error('Activity ' + activity.activityId + ' depends on unknown activity ' + dependencyId + '.');
      if (dependencyId === activity.activityId) throw new Error('An activity cannot depend on itself.');
    }
  }
  const map = new Map(activities.map(item => [item.activityId, item]));
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error('Activity dependencies contain a cycle.');
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of map.get(id).dependencies) visit(dependency);
    visiting.delete(id);
    visited.add(id);
  }
  for (const activity of activities) visit(activity.activityId);
  return activities.sort((a, b) => a.order - b.order);
}

function normalizeRoute(route) {
  if (route === undefined || route === null) return [];
  if (!Array.isArray(route)) throw new TypeError('workflow route must be an array.');
  if (route.length > 100) throw new Error('workflow route exceeds 100 entries.');
  return route.map((item, index) => {
    const skillId = typeof item === 'string' ? item : item && (item.skillId || item.skill_id);
    const id = cleanText(skillId, 'workflow route skill ' + (index + 1), 100, true);
    if (!RECORD_ID_PATTERN.test(id)) throw new Error('workflow route contains an invalid skill ID.');
    return id;
  });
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

function assertRegularFile(filePath) {
  const stats = fs.lstatSync(filePath);
  if (stats.isSymbolicLink() || !stats.isFile()) throw new Error('Progress record must be a regular file.');
}

function listCompleteVersions(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .map(name => {
      const match = name.match(/^progress_v(\d{3,})\.json$/i);
      if (!match) return null;
      const version = Number(match[1]);
      return fs.existsSync(path.join(directory, 'progress_v' + match[1] + '.meta.json')) ? version : null;
    })
    .filter(Number.isSafeInteger)
    .sort((a, b) => a - b);
}

function createProjectProgressStore({ root = DEFAULT_ROOT, now = () => new Date() } = {}) {
  function timestamp() {
    const value = now();
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error('Progress clock returned an invalid date.');
    return date.toISOString();
  }

  function progressDirectory(project, create = false) {
    const target = path.join(project.directory, 'progress');
    if (!fs.existsSync(target)) {
      if (!create) return null;
      fs.mkdirSync(target, { recursive: false, mode: 0o700 });
    }
    const stats = fs.lstatSync(target);
    if (stats.isSymbolicLink() || !stats.isDirectory()) throw new Error('Progress path must be a real directory inside the project.');
    const realPath = fs.realpathSync(target);
    if (path.dirname(realPath) !== project.directory) throw new Error('Progress directory resolves outside its project workspace.');
    try { fs.chmodSync(realPath, 0o700); } catch {}
    return realPath;
  }

  function projectFor(identity, create = false) {
    return resolveProjectDirectory({ root, ...identity, create });
  }

  function withLock(directory, action) {
    const lockPath = path.join(directory, '.progress.lock');
    try { fs.mkdirSync(lockPath, { mode: 0o700 }); }
    catch (error) {
      if (error.code === 'EEXIST') throw new Error('Project progress is currently being updated; retry the operation.');
      throw error;
    }
    try { return action(); }
    finally { try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch {} }
  }

  function readVersion(directory, identity, versionNumber) {
    const label = 'v' + String(versionNumber).padStart(3, '0');
    const filePath = path.join(directory, 'progress_' + label + '.json');
    const metaPath = path.join(directory, 'progress_' + label + '.meta.json');
    if (!fs.existsSync(filePath) || !fs.existsSync(metaPath)) return null;
    assertRegularFile(filePath);
    assertRegularFile(metaPath);
    const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const buffer = fs.readFileSync(filePath);
    const digest = crypto.createHash('sha256').update(buffer).digest('hex');
    if (digest !== metadata.sha256) throw new Error('Project progress snapshot failed its SHA-256 integrity check.');
    if (metadata.channelId !== identity.channelId || metadata.projectId !== identity.projectId || metadata.version !== label) {
      throw new Error('Project progress metadata does not match the requested channel/project/version.');
    }
    const snapshot = JSON.parse(buffer.toString('utf8'));
    if (snapshot.channelId !== identity.channelId || snapshot.projectId !== identity.projectId || snapshot.snapshotVersion !== label) {
      throw new Error('Project progress snapshot identity/version mismatch.');
    }
    return { metadata, snapshot };
  }

  function readLatest(directory, identity, requestedVersion) {
    const versions = listCompleteVersions(directory);
    if (!versions.length) return null;
    const selected = requestedVersion === undefined || requestedVersion === null
      ? versions.at(-1)
      : Number(String(requestedVersion).replace(/^v/i, ''));
    if (!Number.isSafeInteger(selected) || selected < 1 || !versions.includes(selected)) return null;
    return readVersion(directory, identity, selected);
  }

  function writeSnapshot(directory, identity, snapshot) {
    const versions = listCompleteVersions(directory);
    if (versions.length >= MAX_PROGRESS_VERSIONS) throw new Error('Project reached the maximum of ' + MAX_PROGRESS_VERSIONS + ' progress snapshots.');
    let candidate = (versions.at(-1) || 0) + 1;
    while (candidate < Number.MAX_SAFE_INTEGER) {
      const label = 'v' + String(candidate).padStart(3, '0');
      const filePath = path.join(directory, 'progress_' + label + '.json');
      const metaPath = path.join(directory, 'progress_' + label + '.meta.json');
      if (!fs.existsSync(filePath) && !fs.existsSync(metaPath)) break;
      candidate++;
    }
    const version = 'v' + String(candidate).padStart(3, '0');
    snapshot.snapshotVersion = version;
    snapshot.updatedAt = timestamp();
    const payload = Buffer.from(JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
    if (payload.length > MAX_PROGRESS_BYTES) throw new Error('Project progress snapshot exceeds the 1 MB private storage limit.');
    const filePath = path.join(directory, 'progress_' + version + '.json');
    const metaPath = path.join(directory, 'progress_' + version + '.meta.json');
    const metadata = {
      schemaVersion: 1,
      channelId: identity.channelId,
      projectId: identity.projectId,
      version,
      storedAt: snapshot.updatedAt,
      sizeBytes: payload.length,
      sha256: crypto.createHash('sha256').update(payload).digest('hex')
    };
    let snapshotWritten = false;
    try {
      atomicWrite(filePath, payload);
      snapshotWritten = true;
      atomicWrite(metaPath, Buffer.from(JSON.stringify(metadata, null, 2) + '\n', 'utf8'));
    } catch (error) {
      if (snapshotWritten) { try { fs.unlinkSync(filePath); } catch {} }
      throw error;
    }
    return metadata;
  }

  function appendChange(snapshot, event) {
    if (!Array.isArray(snapshot.changeLog)) snapshot.changeLog = [];
    if (snapshot.changeLog.length >= MAX_CHANGE_LOG) throw new Error('Project change log reached its configured limit.');
    snapshot.changeLog.push({
      eventId: 'EVT-' + String(snapshot.changeLog.length + 1).padStart(5, '0'),
      eventType: cleanText(event.eventType, 'eventType', 80, true),
      actor: event.actor === 'creator' ? 'creator' : 'system',
      targetId: cleanText(event.targetId || '', 'event targetId', 100),
      oldState: cleanText(event.oldState || '', 'oldState', 80),
      newState: cleanText(event.newState || '', 'newState', 80),
      reason: cleanText(event.reason || '', 'event reason', 1200),
      evidence: normalizeEvidence(event.evidence, 'Change evidence'),
      occurredAt: timestamp()
    });
  }

  function refreshReadiness(snapshot) {
    const activities = new Map(snapshot.activities.map(activity => [activity.activityId, activity]));
    for (const activity of snapshot.activities) {
      if (activity.status !== 'NOT_STARTED' && activity.status !== 'READY') continue;
      const dependenciesMet = activity.dependencies.every(id => activities.get(id)?.status === 'COMPLETED');
      const approvalsMet = activity.approvalRequirements.every(ref => snapshot.artifacts.some(artifact =>
        artifact.artifactId === ref.artifactId && artifact.version === ref.version && ['APPROVED', 'LOCKED'].includes(artifact.status)
      ));
      const stale = snapshot.staleItems.some(item => item.state === 'OPEN' && item.targetType === 'ACTIVITY' && item.targetId === activity.activityId);
      activity.readiness = stale ? 'NEEDS_REVALIDATION'
        : !dependenciesMet ? 'WAITING_FOR_DEPENDENCIES'
          : !approvalsMet ? 'WAITING_FOR_APPROVAL'
            : 'READY';
    }
  }

  function summarize(snapshot) {
    refreshReadiness(snapshot);
    const required = snapshot.activities.filter(item => item.required);
    const requiredCompleted = required.filter(item => item.status === 'COMPLETED').length;
    const waiting = snapshot.activities.filter(item => item.status === 'WAITING_FOR_CREATOR').length;
    const blocked = snapshot.activities.filter(item => item.status === 'BLOCKED' || item.readiness === 'NEEDS_REVALIDATION').length
      + snapshot.blockers.filter(item => item.state === 'OPEN').length;
    const optionalSkipped = snapshot.activities.filter(item => !item.required && item.status === 'SKIPPED_OPTIONAL').length;
    const approvalGatesRemaining = snapshot.activities.reduce((count, activity) => count + activity.approvalRequirements.filter(ref =>
      !snapshot.artifacts.some(artifact => artifact.artifactId === ref.artifactId && artifact.version === ref.version && ['APPROVED', 'LOCKED'].includes(artifact.status))
    ).length, 0);
    const openStale = snapshot.staleItems.filter(item => item.state === 'OPEN').length;
    const nextActivity = snapshot.activities.find(item => item.status !== 'COMPLETED' && item.status !== 'SKIPPED_OPTIONAL' && item.readiness === 'READY') || null;
    let status = snapshot.status;
    if (status !== 'PAUSED' && status !== 'CANCELLED' && status !== 'COMPLETED') {
      if (snapshot.blockers.some(item => item.state === 'OPEN') || openStale > 0) status = 'BLOCKED';
      else if (waiting > 0) status = 'WAITING_FOR_CREATOR';
      else if (requiredCompleted === required.length) status = 'REVIEW';
      else status = 'ACTIVE';
    }
    return {
      status,
      requiredActivitiesCompleted: requiredCompleted,
      requiredActivitiesTotal: required.length,
      blockedActivitiesAndBlockers: blocked,
      waitingForCreator: waiting,
      optionalActivitiesSkipped: optionalSkipped,
      approvalGatesRemaining,
      openStaleItems: openStale,
      unverifiedChecks: snapshot.checks.filter(item => item.required && item.status !== 'VERIFIED').length,
      nextActivity: nextActivity ? { activityId: nextActivity.activityId, title: nextActivity.title, order: nextActivity.order } : null
    };
  }

  function readProject({ channelId, projectId, version } = {}) {
    const identity = normalizeIdentity(channelId, projectId);
    const project = projectFor(identity, false);
    if (!project) return null;
    const directory = progressDirectory(project, false);
    if (!directory) return null;
    const result = readLatest(directory, identity, version);
    if (!result) return null;
    const snapshot = structuredClone(result.snapshot);
    const summary = summarize(snapshot);
    return { metadata: result.metadata, snapshot, summary };
  }

  function createProject(input = {}) {
    const identity = normalizeIdentity(input.channelId || input.channel_id, input.projectId || input.project_id);
    const project = projectFor(identity, true);
    const directory = progressDirectory(project, true);
    return withLock(directory, () => {
      if (listCompleteVersions(directory).length) throw new Error('A progress record already exists for this channel/project.');
      const activities = normalizeActivities(input.activities);
      const createdAt = timestamp();
      const snapshot = {
        schemaVersion: 1,
        channelId: identity.channelId,
        projectId: identity.projectId,
        title: cleanText(input.title, 'Project title', 240, true),
        requestedOutcome: cleanText(input.requestedOutcome || input.requested_outcome, 'Requested outcome', 2000, true),
        workflow: {
          id: cleanText(input.workflowId || input.workflow_id || 'custom-workflow', 'workflowId', 100, true),
          version: cleanText(input.workflowVersion || input.workflow_version || '1.0.0', 'workflowVersion', 64, true),
          route: normalizeRoute(input.route)
        },
        timezone: cleanText(input.timezone || 'Africa/Kigali', 'Project timezone', 80, true),
        status: 'ACTIVE',
        activities: activities.map(activity => ({ ...activity, createdAt })),
        artifacts: [],
        decisions: [],
        blockers: [],
        checks: [],
        staleItems: [],
        changeLog: [],
        checkpoint: null,
        releaseDecision: null,
        createdAt,
        updatedAt: createdAt,
        snapshotVersion: 'v000'
      };
      refreshReadiness(snapshot);
      appendChange(snapshot, { eventType: 'PROJECT_CREATED', actor: 'creator', targetId: identity.projectId, newState: 'ACTIVE', reason: 'Creator initiated a project progress record.' });
      const metadata = writeSnapshot(directory, identity, snapshot);
      return { metadata, snapshot: structuredClone(snapshot), summary: summarize(snapshot) };
    });
  }

  function mutate({ channelId, projectId }, mutator) {
    const identity = normalizeIdentity(channelId, projectId);
    const project = projectFor(identity, false);
    if (!project) throw new Error('Project progress record was not found.');
    const directory = progressDirectory(project, false);
    if (!directory) throw new Error('Project progress record was not found.');
    return withLock(directory, () => {
      const current = readLatest(directory, identity);
      if (!current) throw new Error('Project progress record was not found.');
      const snapshot = structuredClone(current.snapshot);
      mutator(snapshot);
      refreshReadiness(snapshot);
      const metadata = writeSnapshot(directory, identity, snapshot);
      return { metadata, snapshot: structuredClone(snapshot), summary: summarize(snapshot) };
    });
  }

  function updateActivityStatus(input = {}) {
    return mutate(input, snapshot => {
      const activityId = cleanText(input.activityId || input.activity_id, 'activityId', 80, true);
      const activity = snapshot.activities.find(item => item.activityId === activityId);
      if (!activity) throw new Error('Unknown activityId.');
      const nextStatus = cleanText(input.status, 'Activity status', 40, true).toUpperCase();
      if (!ACTIVITY_STATUSES.has(nextStatus) || nextStatus === 'NOT_STARTED') throw new Error('Unsupported activity status transition.');
      const evidence = normalizeEvidence(input.evidence, 'Activity evidence');
      const oldState = activity.status;
      if (oldState === 'COMPLETED' || oldState === 'SKIPPED_OPTIONAL') throw new Error('Completed/skipped activities are immutable; create a new activity/version to revise the work.');
      if (nextStatus === 'COMPLETED') {
        if (evidence.length === 0) throw new Error('Activity completion requires evidence; sending instructions is not evidence.');
        for (const dependencyId of activity.dependencies) {
          if (snapshot.activities.find(item => item.activityId === dependencyId)?.status !== 'COMPLETED') {
            throw new Error('Activity cannot complete before dependency ' + dependencyId + ' is completed.');
          }
        }
        for (const ref of activity.approvalRequirements) {
          const artifact = snapshot.artifacts.find(item => item.artifactId === ref.artifactId && item.version === ref.version);
          if (!artifact || !['APPROVED', 'LOCKED'].includes(artifact.status)) {
            throw new Error('Activity requires creator approval for exact artifact ' + ref.artifactId + '@' + ref.version + '.');
          }
        }
        if (snapshot.staleItems.some(item => item.state === 'OPEN' && item.targetType === 'ACTIVITY' && item.targetId === activityId)) {
          throw new Error('Activity has an unresolved revalidation requirement.');
        }
        activity.completedAt = timestamp();
      }
      if (nextStatus === 'SKIPPED_OPTIONAL') {
        if (activity.required) throw new Error('Required activities cannot be skipped.');
        if (snapshot.activities.some(item => item.dependencies.includes(activityId))) {
          throw new Error('An activity with downstream dependencies cannot be skipped.');
        }
      }
      if (nextStatus === 'IN_PROGRESS' && activity.readiness !== 'READY' && oldState !== 'IN_PROGRESS') {
        throw new Error('Activity is not ready: ' + activity.readiness + '.');
      }
      activity.status = nextStatus;
      activity.evidence = [...activity.evidence, ...evidence];
      appendChange(snapshot, {
        eventType: 'ACTIVITY_STATUS_CHANGED',
        actor: input.actor === 'creator' ? 'creator' : 'system',
        targetId: activityId,
        oldState,
        newState: nextStatus,
        reason: cleanText(input.reason || '', 'Activity update reason', 1200),
        evidence
      });
    });
  }

  function registerArtifact(input = {}) {
    return mutate(input, snapshot => {
      if (snapshot.artifacts.length >= MAX_ARTIFACTS) throw new Error('Project reached the maximum of ' + MAX_ARTIFACTS + ' artifacts.');
      const artifactId = cleanText(input.artifactId || input.artifact_id, 'artifactId', 80, true);
      const version = cleanText(input.version, 'Artifact version', 64, true);
      if (!RECORD_ID_PATTERN.test(artifactId) || !VERSION_PATTERN.test(version)) throw new Error('Artifact ID/version is invalid.');
      if (snapshot.artifacts.some(item => item.artifactId === artifactId && item.version === version)) {
        throw new Error('Artifact versions are immutable; this artifactId/version already exists.');
      }
      const dependsOn = normalizeArtifactRefs(input.dependsOn || input.depends_on, 'Artifact dependencies');
      for (const ref of dependsOn) {
        if (!snapshot.artifacts.some(item => item.artifactId === ref.artifactId && item.version === ref.version)) {
          throw new Error('Artifact dependency not found: ' + ref.artifactId + '@' + ref.version + '.');
        }
      }
      const priorVersions = snapshot.artifacts.filter(item => item.artifactId === artifactId);
      const artifact = {
        artifactId,
        version,
        kind: cleanText(input.kind || 'WORK_PRODUCT', 'Artifact kind', 80, true),
        title: cleanText(input.title || artifactId, 'Artifact title', 240, true),
        status: 'DRAFT',
        dependsOn,
        createdAt: timestamp(),
        evidence: normalizeEvidence(input.evidence, 'Artifact evidence')
      };
      snapshot.artifacts.push(artifact);
      for (const prior of priorVersions) {
        for (const downstream of snapshot.artifacts) {
          if (downstream.artifactId === artifactId && downstream.version === version) continue;
          if (downstream.dependsOn.some(ref => ref.artifactId === artifactId && ref.version === prior.version)) {
            const staleId = 'STALE-' + String(snapshot.staleItems.length + 1).padStart(5, '0');
            snapshot.staleItems.push({
              staleItemId: staleId,
              targetType: 'ARTIFACT',
              targetId: downstream.artifactId,
              targetVersion: downstream.version,
              changedDependency: { artifactId, oldVersion: prior.version, newVersion: version },
              state: 'OPEN',
              reason: 'A dependency received a new version; this downstream artifact must be revalidated.',
              createdAt: timestamp(),
              resolvedAt: null,
              resolutionEvidence: []
            });
          }
        }
        for (const activity of snapshot.activities) {
          if (activity.approvalRequirements.some(ref => ref.artifactId === artifactId && ref.version === prior.version)) {
            const staleId = 'STALE-' + String(snapshot.staleItems.length + 1).padStart(5, '0');
            snapshot.staleItems.push({
              staleItemId: staleId,
              targetType: 'ACTIVITY',
              targetId: activity.activityId,
              targetVersion: '',
              changedDependency: { artifactId, oldVersion: prior.version, newVersion: version },
              state: 'OPEN',
              reason: 'The activity approval gate references an older artifact version.',
              createdAt: timestamp(),
              resolvedAt: null,
              resolutionEvidence: []
            });
          }
        }
      }
      appendChange(snapshot, {
        eventType: 'ARTIFACT_VERSION_REGISTERED', actor: 'system', targetId: artifactId + '@' + version,
        oldState: priorVersions.length ? priorVersions.map(item => item.version).join(',') : '', newState: 'DRAFT',
        reason: 'A new immutable artifact version was registered.'
      });
    });
  }

  function decideArtifact(input = {}) {
    return mutate(input, snapshot => {
      if (input.actor !== 'creator') throw new Error('Artifact approval decisions must be explicit creator actions.');
      const artifactId = cleanText(input.artifactId || input.artifact_id, 'artifactId', 80, true);
      const version = cleanText(input.version, 'Artifact version', 64, true);
      const artifact = snapshot.artifacts.find(item => item.artifactId === artifactId && item.version === version);
      if (!artifact) throw new Error('Exact artifact version was not found.');
      if (artifact.status === 'LOCKED') throw new Error('Locked artifacts are immutable. Register a new version for changes.');
      const decision = cleanText(input.decision, 'Creator decision', 40, true).toUpperCase();
      if (!DECISIONS.has(decision)) throw new Error('Unsupported artifact decision.');
      const decisionId = cleanText(input.decisionId || input.decision_id, 'decisionId', 80, true);
      if (!RECORD_ID_PATTERN.test(decisionId) || snapshot.decisions.some(item => item.decisionId === decisionId)) {
        throw new Error('Invalid or duplicate decisionId.');
      }
      const evidence = normalizeEvidence(input.evidence, 'Decision evidence');
      const priorStatus = artifact.status;
      artifact.status = decision === 'APPROVE' ? 'APPROVED' : decision === 'REQUEST_CHANGE' ? 'NEEDS_CORRECTION' : 'REJECTED';
      const record = {
        decisionId,
        artifactId,
        version,
        decision,
        response: cleanText(input.response || input.reason || '', 'Decision response', 2000, true),
        actor: 'creator',
        evidence,
        occurredAt: timestamp()
      };
      snapshot.decisions.push(record);
      appendChange(snapshot, {
        eventType: 'CREATOR_ARTIFACT_DECISION', actor: 'creator', targetId: artifactId + '@' + version,
        oldState: priorStatus, newState: artifact.status, reason: record.response, evidence
      });
    });
  }

  function lockArtifact(input = {}) {
    return mutate(input, snapshot => {
      if (input.actor !== 'creator') throw new Error('Artifact lock requires an explicit creator action.');
      const artifact = snapshot.artifacts.find(item => item.artifactId === input.artifactId && item.version === input.version);
      if (!artifact) throw new Error('Exact artifact version was not found.');
      if (artifact.status !== 'APPROVED') throw new Error('Only an approved artifact version can be locked.');
      artifact.status = 'LOCKED';
      artifact.lockedAt = timestamp();
      appendChange(snapshot, { eventType: 'ARTIFACT_LOCKED', actor: 'creator', targetId: artifact.artifactId + '@' + artifact.version, oldState: 'APPROVED', newState: 'LOCKED', reason: cleanText(input.reason || 'Creator locked this exact artifact version.', 'Lock reason', 1200) });
    });
  }

  function updateActivityApprovalRequirements(input = {}) {
    return mutate(input, snapshot => {
      const activity = snapshot.activities.find(item => item.activityId === input.activityId);
      if (!activity) throw new Error('Unknown activityId.');
      if (['COMPLETED', 'SKIPPED_OPTIONAL'].includes(activity.status)) throw new Error('Completed activities are immutable.');
      const refs = normalizeArtifactRefs(input.approvalRequirements || input.approval_requirements, 'Activity approval requirements');
      for (const ref of refs) {
        if (!snapshot.artifacts.some(item => item.artifactId === ref.artifactId && item.version === ref.version)) {
          throw new Error('Approval requirement references an unknown artifact version.');
        }
      }
      const oldValue = activity.approvalRequirements;
      activity.approvalRequirements = refs;
      activity.status = 'NOT_STARTED';
      appendChange(snapshot, { eventType: 'ACTIVITY_APPROVAL_GATES_UPDATED', actor: input.actor === 'creator' ? 'creator' : 'system', targetId: activity.activityId, oldState: JSON.stringify(oldValue), newState: JSON.stringify(refs), reason: cleanText(input.reason || 'Approval gates updated to reference exact artifact versions.', 'Update reason', 1200) });
    });
  }

  function resolveStaleItem(input = {}) {
    return mutate(input, snapshot => {
      if (input.actor !== 'creator') throw new Error('Revalidation must be confirmed by the creator.');
      const item = snapshot.staleItems.find(value => value.staleItemId === input.staleItemId);
      if (!item) throw new Error('Unknown stale item.');
      if (item.state !== 'OPEN') throw new Error('Stale item is already resolved.');
      const evidence = normalizeEvidence(input.evidence, 'Revalidation evidence');
      if (!evidence.length) throw new Error('Revalidation requires evidence.');
      item.state = 'RESOLVED';
      item.resolvedAt = timestamp();
      item.resolutionEvidence = evidence;
      item.resolutionNote = cleanText(input.reason || 'Creator confirmed revalidation for the recorded dependency change.', 'Revalidation reason', 1200);
      appendChange(snapshot, { eventType: 'STALE_ITEM_REVALIDATED', actor: 'creator', targetId: item.staleItemId, oldState: 'OPEN', newState: 'RESOLVED', reason: item.resolutionNote, evidence });
    });
  }

  function addVerificationCheck(input = {}) {
    return mutate(input, snapshot => {
      const checkId = cleanText(input.checkId || input.check_id, 'checkId', 80, true);
      if (!RECORD_ID_PATTERN.test(checkId) || snapshot.checks.some(item => item.checkId === checkId)) {
        throw new Error('Invalid or duplicate checkId.');
      }
      const targetId = cleanText(input.targetId || input.target_id || '', 'Check target ID', 100);
      const check = {
        checkId,
        targetId,
        description: cleanText(input.description, 'Check description', 1200, true),
        required: input.required !== false,
        status: 'UNVERIFIED',
        evidence: [],
        createdAt: timestamp(),
        verifiedAt: null
      };
      snapshot.checks.push(check);
      appendChange(snapshot, { eventType: 'VERIFICATION_CHECK_ADDED', targetId: checkId, oldState: '', newState: 'UNVERIFIED', reason: check.description });
    });
  }

  function recordVerificationResult(input = {}) {
    return mutate(input, snapshot => {
      const check = snapshot.checks.find(item => item.checkId === input.checkId);
      if (!check) throw new Error('Unknown checkId.');
      if (check.status === 'VERIFIED') throw new Error('Verified checks are immutable; create a new check version to re-test.');
      const nextStatus = cleanText(input.status, 'Verification result', 20, true).toUpperCase();
      if (!['VERIFIED', 'FAILED'].includes(nextStatus)) throw new Error('Verification result must be VERIFIED or FAILED.');
      const evidence = normalizeEvidence(input.evidence, 'Verification evidence');
      if (!evidence.length) throw new Error('Verification result requires evidence.');
      const oldState = check.status;
      check.status = nextStatus;
      check.evidence = evidence;
      check.verifiedAt = nextStatus === 'VERIFIED' ? timestamp() : null;
      appendChange(snapshot, {
        eventType: 'VERIFICATION_RESULT_RECORDED', actor: input.actor === 'creator' ? 'creator' : 'system',
        targetId: check.checkId, oldState, newState: nextStatus,
        reason: cleanText(input.reason || check.description, 'Verification reason', 1200), evidence
      });
    });
  }

  function addBlocker(input = {}) {
    return mutate(input, snapshot => {
      const blockerId = cleanText(input.blockerId || input.blocker_id, 'blockerId', 80, true);
      if (!RECORD_ID_PATTERN.test(blockerId) || snapshot.blockers.some(item => item.blockerId === blockerId)) throw new Error('Invalid or duplicate blockerId.');
      const activityId = cleanText(input.activityId || '', 'Blocker activityId', 80);
      if (activityId && !snapshot.activities.some(item => item.activityId === activityId)) throw new Error('Blocker references an unknown activity.');
      const blocker = {
        blockerId,
        activityId,
        description: cleanText(input.description, 'Blocker description', 1200, true),
        impact: cleanText(input.impact, 'Blocker impact', 1200, true),
        owner: cleanText(input.owner || 'creator', 'Blocker owner', 120),
        resolutionCondition: cleanText(input.resolutionCondition || input.resolution_condition, 'Blocker resolution condition', 1200, true),
        state: 'OPEN',
        createdAt: timestamp(),
        resolvedAt: null,
        resolutionEvidence: []
      };
      snapshot.blockers.push(blocker);
      appendChange(snapshot, { eventType: 'BLOCKER_OPENED', targetId: blockerId, oldState: '', newState: 'OPEN', reason: blocker.resolutionCondition });
    });
  }

  function resolveBlocker(input = {}) {
    return mutate(input, snapshot => {
      const blocker = snapshot.blockers.find(item => item.blockerId === input.blockerId);
      if (!blocker) throw new Error('Unknown blockerId.');
      if (blocker.state !== 'OPEN') throw new Error('Blocker is already resolved.');
      const evidence = normalizeEvidence(input.evidence, 'Blocker resolution evidence');
      if (!evidence.length) throw new Error('Blocker resolution requires evidence.');
      blocker.state = 'RESOLVED';
      blocker.resolvedAt = timestamp();
      blocker.resolutionEvidence = evidence;
      appendChange(snapshot, { eventType: 'BLOCKER_RESOLVED', actor: input.actor === 'creator' ? 'creator' : 'system', targetId: blocker.blockerId, oldState: 'OPEN', newState: 'RESOLVED', reason: cleanText(input.reason || blocker.resolutionCondition, 'Resolution reason', 1200), evidence });
    });
  }

  function pauseProject(input = {}) {
    return mutate(input, snapshot => {
      if (snapshot.status === 'COMPLETED' || snapshot.status === 'CANCELLED') throw new Error('A completed or cancelled project cannot be paused.');
      if (snapshot.status === 'PAUSED') throw new Error('Project is already paused.');
      const currentActivityId = cleanText(input.currentActivityId || input.current_activity_id || '', 'Current activity ID', 80);
      if (currentActivityId && !snapshot.activities.some(item => item.activityId === currentActivityId)) throw new Error('Checkpoint references an unknown activity.');
      const lastCompleted = [...snapshot.activities].reverse().find(item => item.status === 'COMPLETED') || null;
      snapshot.checkpoint = {
        currentActivityId,
        lastVerifiedCompletedActivityId: lastCompleted ? lastCompleted.activityId : null,
        nextAction: cleanText(input.nextAction || input.next_action || '', 'Next action', 1200),
        openDecisionIds: snapshot.decisions.filter(item => item.decision === 'REQUEST_CHANGE').map(item => item.decisionId),
        filesToReload: Array.isArray(input.filesToReload) ? input.filesToReload.map(item => cleanText(item, 'File reference', 500)).slice(0, 50) : [],
        reason: cleanText(input.reason || '', 'Pause reason', 1200),
        checkpointedAt: timestamp()
      };
      snapshot.statusBeforePause = summarize(snapshot).status;
      snapshot.status = 'PAUSED';
      appendChange(snapshot, { eventType: 'PROJECT_PAUSED', actor: input.actor === 'creator' ? 'creator' : 'system', targetId: snapshot.projectId, oldState: snapshot.statusBeforePause, newState: 'PAUSED', reason: snapshot.checkpoint.reason });
    });
  }

  function resumeProject(input = {}) {
    return mutate(input, snapshot => {
      if (snapshot.status !== 'PAUSED') throw new Error('Project is not paused.');
      if (!snapshot.checkpoint) throw new Error('Paused project has no resume checkpoint.');
      const oldState = snapshot.status;
      snapshot.status = 'ACTIVE';
      snapshot.checkpoint.resumedAt = timestamp();
      snapshot.checkpoint.resumeNote = cleanText(input.note || '', 'Resume note', 1200);
      appendChange(snapshot, { eventType: 'PROJECT_RESUMED', actor: input.actor === 'creator' ? 'creator' : 'system', targetId: snapshot.projectId, oldState, newState: 'ACTIVE', reason: snapshot.checkpoint.resumeNote || 'Resumed from saved checkpoint.' });
    });
  }

  function completeProject(input = {}) {
    return mutate(input, snapshot => {
      if (input.actor !== 'creator') throw new Error('Project completion requires an explicit creator release decision.');
      if (snapshot.status === 'PAUSED' || snapshot.status === 'CANCELLED') throw new Error('Paused or cancelled projects cannot be completed.');
      const incomplete = snapshot.activities.filter(item => item.required && item.status !== 'COMPLETED');
      if (incomplete.length) throw new Error('Required activities remain incomplete: ' + incomplete.map(item => item.activityId).join(', ') + '.');
      const unverified = snapshot.checks.filter(item => item.required && item.status !== 'VERIFIED');
      if (unverified.length) throw new Error('Required verification checks remain unverified: ' + unverified.map(item => item.checkId).join(', ') + '.');
      if (snapshot.blockers.some(item => item.state === 'OPEN')) throw new Error('Open blockers must be resolved before project completion.');
      if (snapshot.staleItems.some(item => item.state === 'OPEN')) throw new Error('Open revalidation items must be resolved before project completion.');
      const finalQcEvidence = normalizeEvidence(input.finalQcEvidence || input.final_qc_evidence, 'Final QC evidence');
      if (!finalQcEvidence.length) throw new Error('Final QC evidence is required.');
      if (input.releaseDecision !== 'APPROVE_RELEASE') throw new Error('Creator must explicitly approve the project release decision.');
      snapshot.releaseDecision = {
        decision: 'APPROVE_RELEASE',
        actor: 'creator',
        response: cleanText(input.response || 'Creator approved the completed project package.', 'Release response', 1200),
        finalQcEvidence,
        occurredAt: timestamp()
      };
      const oldState = snapshot.status;
      snapshot.status = 'COMPLETED';
      appendChange(snapshot, { eventType: 'PROJECT_COMPLETED', actor: 'creator', targetId: snapshot.projectId, oldState, newState: 'COMPLETED', reason: snapshot.releaseDecision.response, evidence: finalQcEvidence });
    });
  }

  return {
    createProject,
    readProject,
    updateActivityStatus,
    registerArtifact,
    decideArtifact,
    lockArtifact,
    updateActivityApprovalRequirements,
    resolveStaleItem,
    addVerificationCheck,
    recordVerificationResult,
    addBlocker,
    resolveBlocker,
    pauseProject,
    resumeProject,
    completeProject
  };
}

const defaultStore = createProjectProgressStore();

module.exports = {
  CHANNELS,
  PROJECT_STATUSES,
  ACTIVITY_STATUSES,
  ARTIFACT_STATUSES,
  MAX_PROGRESS_BYTES,
  MAX_PROGRESS_VERSIONS,
  normalizeIdentity,
  normalizeActivities,
  createProjectProgressStore,
  createProject: defaultStore.createProject,
  readProject: defaultStore.readProject,
  updateActivityStatus: defaultStore.updateActivityStatus,
  registerArtifact: defaultStore.registerArtifact,
  decideArtifact: defaultStore.decideArtifact,
  lockArtifact: defaultStore.lockArtifact,
  updateActivityApprovalRequirements: defaultStore.updateActivityApprovalRequirements,
  resolveStaleItem: defaultStore.resolveStaleItem,
  addVerificationCheck: defaultStore.addVerificationCheck,
  recordVerificationResult: defaultStore.recordVerificationResult,
  addBlocker: defaultStore.addBlocker,
  resolveBlocker: defaultStore.resolveBlocker,
  pauseProject: defaultStore.pauseProject,
  resumeProject: defaultStore.resumeProject,
  completeProject: defaultStore.completeProject
};
