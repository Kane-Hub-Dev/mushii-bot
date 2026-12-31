'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  createProjectContextStore,
  normalizeContextInput,
  MAX_CONTEXT_VERSIONS
} = require('../lib/studio-project-context-store');

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-project-context-'));
}

function context(channelId = 'sike-systems', projectId = 'project-001') {
  return {
    schemaVersion: 1,
    channelId,
    projectId,
    title: 'Port and rail network',
    scriptVersion: 'script-v03',
    approvedScriptText: 'The port connects shipping routes to inland rail.',
    evidenceReferences: channelId === 'sike-systems' ? [
      { id: 'EV-01', label: 'Official port authority source', sourceUrl: 'https://example.org/port', publicationDate: '2026-12-01', claimSupported: 'Port and rail connection', verifiedByCreator: true }
    ] : [],
    dataReferences: [{ id: 'DATA-01', label: 'Example dataset', sourceUrl: 'https://example.org/data' }],
    continuityReferences: channelId === 'sike-cinema' ? [{ id: 'CONT-01', label: 'Character reference' }] : [],
    allowedCanonSceneIds: channelId === 'sike-cinema' ? ['P03-SC-01'] : [],
    approvedStyleGuide: 'Use the approved channel style.',
    language: 'English'
  };
}

test('normalizes a SIKE Systems context and leaves it pending approval', () => {
  const normalized = normalizeContextInput(context(), 'sike-systems', 'project-001');
  assert.equal(normalized.scriptApproval, 'DRAFT_PENDING_CREATOR_APPROVAL');
  assert.equal(normalized.evidenceReferences[0].id, 'EV-01');
  assert.equal(normalized.channelId, 'sike-systems');
});

test('rejects channel or project mismatch and invalid script data', () => {
  assert.throws(() => normalizeContextInput(context('sike-cinema', 'film-001'), 'sike-systems', 'project-001'), /must exactly match/);
  const noScript = context();
  noScript.approvedScriptText = '  ';
  assert.throws(() => normalizeContextInput(noScript, 'sike-systems', 'project-001'), /approvedScriptText is required/);
  const noEvidence = context();
  noEvidence.evidenceReferences = [];
  assert.throws(() => normalizeContextInput(noEvidence, 'sike-systems', 'project-001'), /requires at least one evidence reference/);
});

test('rejects non-HTTPS evidence links and duplicate reference IDs', () => {
  const invalidUrl = context();
  invalidUrl.evidenceReferences[0].sourceUrl = 'http://example.org/source';
  assert.throws(() => normalizeContextInput(invalidUrl, 'sike-systems', 'project-001'), /must use HTTPS/);
  const duplicates = context();
  duplicates.evidenceReferences.push({ ...duplicates.evidenceReferences[0] });
  assert.throws(() => normalizeContextInput(duplicates, 'sike-systems', 'project-001'), /duplicate reference ID/);
});

test('stores context as DRAFT and requires a separate approval action', () => {
  const root = tempRoot();
  const store = createProjectContextStore({ root, now: () => new Date('2026-12-31T13:00:00.000Z') });
  const draftMeta = store.saveDraftContext(context(), 'sike-systems', 'project-001');
  assert.equal(draftMeta.version, 'v001');
  assert.equal(draftMeta.status, 'DRAFT_PENDING_CREATOR_APPROVAL');
  assert.equal(store.readLatestApprovedContext({ channelId: 'sike-systems', projectId: 'project-001' }), null);

  const stored = store.readContext({ channelId: 'sike-systems', projectId: 'project-001' });
  assert.equal(stored.context.scriptApproval, 'DRAFT_PENDING_CREATOR_APPROVAL');
  assert.equal(stored.context.approvedScriptText, context().approvedScriptText);

  const approvedMeta = store.approveContext({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  assert.equal(approvedMeta.version, 'v002');
  assert.equal(approvedMeta.status, 'APPROVED');
  const approved = store.readLatestApprovedContext({ channelId: 'sike-systems', projectId: 'project-001' });
  assert.equal(approved.metadata.version, 'v002');
  assert.equal(approved.context.scriptApproval, 'APPROVED');
  assert.equal(approved.context.referencesReviewedByCreator, true);
  assert.equal(approved.context.approvedFromVersion, 'v001');
  assert.equal(approved.context.approvedScriptText, context().approvedScriptText);
});

test('prevents duplicate approval and preserves prior versions', () => {
  const root = tempRoot();
  const store = createProjectContextStore({ root });
  store.saveDraftContext(context(), 'sike-systems', 'project-001');
  store.approveContext({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  assert.throws(() => store.approveContext({ channelId: 'sike-systems', projectId: 'project-001', version: 'v002' }), /already approved/);
  assert.equal(store.readContext({ channelId: 'sike-systems', projectId: 'project-001', version: 'v001' }).context.scriptApproval, 'DRAFT_PENDING_CREATOR_APPROVAL');
});

test('keeps context records isolated by channel and project', () => {
  const root = tempRoot();
  const store = createProjectContextStore({ root });
  store.saveDraftContext(context('sike-cinema', 'film-001'), 'sike-cinema', 'film-001');
  assert.equal(store.readContext({ channelId: 'sike-systems', projectId: 'film-001' }), null);
  assert.equal(store.readContext({ channelId: 'sike-cinema', projectId: 'film-002' }), null);
  assert.equal(store.readContext({ channelId: 'sike-cinema', projectId: 'film-001' }).context.continuityReferences[0].id, 'CONT-01');
});

test('detects project-context tampering and rejects a symlinked directory', () => {
  const root = tempRoot();
  const store = createProjectContextStore({ root });
  store.saveDraftContext(context(), 'sike-systems', 'project-001');
  const directory = path.join(root, 'sike-systems', 'project-001', 'project-context');
  fs.writeFileSync(path.join(directory, 'project_context_v001.json'), '{}');
  assert.throws(() => store.readContext({ channelId: 'sike-systems', projectId: 'project-001' }), /integrity check/);

  const root2 = tempRoot(), outside = tempRoot();
  const project = path.join(root2, 'sike-systems', 'project-001');
  fs.mkdirSync(project, { recursive: true });
  fs.symlinkSync(outside, path.join(project, 'project-context'), 'dir');
  const store2 = createProjectContextStore({ root: root2 });
  assert.throws(() => store2.saveDraftContext(context(), 'sike-systems', 'project-001'), /real directory inside the project/);
});

test('caps private context versions', () => {
  const store = createProjectContextStore({ root: tempRoot() });
  for (let i = 0; i < MAX_CONTEXT_VERSIONS; i++) {
    store.saveDraftContext(context(), 'sike-systems', 'project-001');
  }
  assert.throws(() => store.saveDraftContext(context(), 'sike-systems', 'project-001'), /maximum of 50 context versions/);
});
