'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  createScenePlanStore,
  MAX_SCENE_PLAN_VERSIONS
} = require('../lib/scene-plan-store');

function makeTempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-scene-plans-'));
}

function makeDraft(channelId = 'sike-systems', projectId = 'project-001') {
  return {
    schemaVersion: 1,
    channelId,
    projectId,
    deliverableId: 'video-001',
    scriptVersion: 'script-v03',
    srtVersion: 'v001',
    status: 'DRAFT',
    approvalState: 'PENDING_CREATOR_REVIEW',
    createdAt: '2026-12-31T10:00:00.000Z',
    provider: { id: 'test-provider', model: 'test-model', usage: { input_tokens: 10 } },
    timingSource: 'validated-srt',
    audioWaveformSync: 'NOT_VERIFIED_BY_THIS_SERVICE',
    scenes: [{ sceneId: 'SC-001', title: 'Port to rail connection', startMs: 0, endMs: 1000, cueIds: ['CUE-001'] }],
    validation: { valid: true, errors: [], warnings: [], modelTimestampsIgnored: true }
  };
}

test('stores versioned pending scene drafts and verifies their hashes', () => {
  const root = makeTempRoot();
  const store = createScenePlanStore({ root, now: () => new Date('2026-12-31T10:01:00.000Z') });
  const first = store.saveDraft(makeDraft());
  const secondDraft = makeDraft();
  secondDraft.scenes[0].title = 'Updated scene proposal';
  const second = store.saveDraft(secondDraft);

  assert.equal(first.version, 'v001');
  assert.equal(second.version, 'v002');
  assert.equal(first.status, 'DRAFT');
  assert.equal(first.approvalState, 'PENDING_CREATOR_REVIEW');

  const latest = store.readDraft({ channelId: 'sike-systems', projectId: 'project-001' });
  assert.equal(latest.metadata.version, 'v002');
  assert.equal(latest.draft.scenes[0].title, 'Updated scene proposal');
  assert.equal(latest.draft.approvalState, 'PENDING_CREATOR_REVIEW');
  assert.equal(store.readDraft({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' }).draft.scenes[0].title, 'Port to rail connection');
  assert.equal(store.getLatestMetadata({ channelId: 'sike-systems', projectId: 'project-001' }).version, 'v002');

  const directory = path.join(root, 'sike-systems', 'project-001', 'scene-plans');
  assert.equal(fs.statSync(path.join(directory, 'scene_plan_v001.json')).mode & 0o777, 0o600);
  assert.equal(fs.statSync(directory).mode & 0o777, 0o700);
});

test('rejects non-draft, approved or unvalidated scene plans', () => {
  const store = createScenePlanStore({ root: makeTempRoot() });
  const approved = makeDraft();
  approved.status = 'APPROVED';
  assert.throws(() => store.saveDraft(approved), /Only DRAFT/);

  const notValidated = makeDraft('sike-systems', 'project-002');
  notValidated.validation.valid = false;
  assert.throws(() => store.saveDraft(notValidated), /pass output validation/);

  const missingSrtTiming = makeDraft('sike-systems', 'project-003');
  missingSrtTiming.validation.modelTimestampsIgnored = false;
  assert.throws(() => store.saveDraft(missingSrtTiming), /derive timing from the source SRT/);
});

test('rejects channel or project metadata mismatch', () => {
  const store = createScenePlanStore({ root: makeTempRoot() });
  const draft = makeDraft('SIKE-CINEMA', 'film-001');
  assert.throws(() => store.saveDraft(draft), /does not match the target workspace/);
});

test('keeps scene plans isolated by channel and project', () => {
  const root = makeTempRoot();
  const store = createScenePlanStore({ root });
  store.saveDraft(makeDraft('sike-cinema', 'film-001'));
  assert.equal(store.readDraft({ channelId: 'sike-systems', projectId: 'film-001' }), null);
  assert.equal(store.readDraft({ channelId: 'sike-cinema', projectId: 'film-002' }), null);
  assert.equal(store.readDraft({ channelId: 'sike-cinema', projectId: 'film-001' }).draft.channelId, 'sike-cinema');
});

test('detects scene-plan file tampering', () => {
  const root = makeTempRoot();
  const store = createScenePlanStore({ root });
  store.saveDraft(makeDraft());
  const file = path.join(root, 'sike-systems', 'project-001', 'scene-plans', 'scene_plan_v001.json');
  fs.writeFileSync(file, '{}');
  assert.throws(() => store.readDraft({ channelId: 'sike-systems', projectId: 'project-001' }), /integrity check/);
});

test('rejects a symlinked scene-plan directory and symlinked plan files', () => {
  const root = makeTempRoot();
  const outside = makeTempRoot();
  const project = path.join(root, 'sike-systems', 'project-001');
  fs.mkdirSync(project, { recursive: true });
  fs.symlinkSync(outside, path.join(project, 'scene-plans'), 'dir');
  const store = createScenePlanStore({ root });
  assert.throws(() => store.saveDraft(makeDraft()), /real directory inside this project/);

  const safeRoot = makeTempRoot();
  const safeStore = createScenePlanStore({ root: safeRoot });
  safeStore.saveDraft(makeDraft());
  const directory = path.join(safeRoot, 'sike-systems', 'project-001', 'scene-plans');
  const target = path.join(directory, 'scene_plan_v001.json');
  fs.unlinkSync(target);
  fs.symlinkSync(path.join(outside, 'outside.json'), target, 'file');
  fs.writeFileSync(path.join(outside, 'outside.json'), '{}');
  assert.throws(() => safeStore.readDraft({ channelId: 'sike-systems', projectId: 'project-001' }), /regular file/);
});

test('caps retained scene-plan versions to protect private storage', () => {
  const store = createScenePlanStore({ root: makeTempRoot() });
  for (let index = 0; index < MAX_SCENE_PLAN_VERSIONS; index++) {
    store.saveDraft(makeDraft());
  }
  assert.throws(() => store.saveDraft(makeDraft()), /maximum of 100 stored scene-plan versions/);
});

test('returns null when a project has no stored scene plan', () => {
  const store = createScenePlanStore({ root: makeTempRoot() });
  assert.equal(store.readDraft({ channelId: 'kane-decoding', projectId: 'finance-001' }), null);
});


test('approves an exact immutable scene-plan version and reads its approval record', () => {
  const root = makeTempRoot();
  const store = createScenePlanStore({ root, now: () => new Date('2026-12-31T14:00:00.000Z') });
  const saved = store.saveDraft(makeDraft());
  const approval = store.approveDraft({ channelId: 'sike-systems', projectId: 'project-001', version: saved.version });
  assert.equal(approval.version, 'v001');
  assert.equal(approval.status, 'APPROVED');
  assert.equal(approval.approvalState, 'APPROVED_BY_CREATOR');
  const record = store.readDraft({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  assert.equal(record.draft.status, 'APPROVED');
  assert.equal(record.draft.approvalState, 'APPROVED_BY_CREATOR');
  assert.equal(record.approval.planSha256, record.metadata.sha256);
  assert.equal(store.readLatestApprovedDraft({ channelId: 'sike-systems', projectId: 'project-001' }).metadata.version, 'v001');
});

test('does not approve the same scene plan twice or approve a missing version', () => {
  const store = createScenePlanStore({ root: makeTempRoot() });
  store.saveDraft(makeDraft());
  store.approveDraft({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  assert.throws(() => store.approveDraft({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' }), /already approved/);
  assert.throws(() => store.approveDraft({ channelId: 'sike-systems', projectId: 'project-001', version: 'v002' }), /not found/);
});

test('rejects an approval record that no longer matches the saved plan hash', () => {
  const root = makeTempRoot();
  const store = createScenePlanStore({ root });
  store.saveDraft(makeDraft());
  store.approveDraft({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  const approvalFile = path.join(root, 'sike-systems', 'project-001', 'scene-plan-approvals', 'scene_plan_v001.approval.json');
  const approval = JSON.parse(fs.readFileSync(approvalFile, 'utf8'));
  approval.planSha256 = 'tampered';
  fs.writeFileSync(approvalFile, JSON.stringify(approval));
  assert.throws(() => store.readDraft({ channelId: 'sike-systems', projectId: 'project-001' }), /does not match this exact project plan/);
});
