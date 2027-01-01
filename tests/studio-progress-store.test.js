'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createProjectProgressStore } = require('../lib/studio-progress-store');

function fixture(t, activities = [
  { activityId: 'research', title: 'Research', goal: 'Prepare the evidence dossier.' },
  { activityId: 'script', title: 'Script', goal: 'Prepare the script.', dependencies: ['research'] }
]) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-progress-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let tick = 0;
  const store = createProjectProgressStore({ root, now: () => new Date(Date.UTC(2027, 0, 1, 12, 0, tick++)) });
  const created = store.createProject({
    channelId: 'sike-systems', projectId: 'project-001', title: 'Port documentary',
    requestedOutcome: 'Create an evidence-led documentary package.',
    workflowId: 'sike-systems-weekly-doc', workflowVersion: '1.0.0',
    route: ['sike-systems.topic-scout', 'sike-systems.evidence-dossier'],
    activities
  });
  return { root, store, created };
}

test('creates private project-scoped progress with a ready first activity and immutable snapshot', t => {
  const { root, store, created } = fixture(t);
  assert.equal(created.metadata.version, 'v001');
  assert.equal(created.snapshot.channelId, 'sike-systems');
  assert.equal(created.summary.nextActivity.activityId, 'research');
  const directory = path.join(root, 'sike-systems', 'project-001', 'progress');
  assert.equal((fs.statSync(directory).mode & 0o777), 0o700);
  assert.equal((fs.statSync(path.join(directory, 'progress_v001.json')).mode & 0o777), 0o600);
  assert.throws(() => store.createProject({
    channelId: 'sike-systems', projectId: 'project-001', title: 'Duplicate',
    requestedOutcome: 'Duplicate project', activities: [{ activityId: 'a', title: 'A' }]
  }), /already exists/);
});

test('requires completion evidence and completed dependencies before unlocking downstream work', t => {
  const { store } = fixture(t);
  assert.throws(() => store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'research', status: 'COMPLETED' }), /requires evidence/);
  assert.throws(() => store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'script', status: 'IN_PROGRESS' }), /not ready/);
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'research', status: 'IN_PROGRESS' });
  const done = store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'research', status: 'COMPLETED', evidence: ['Evidence dossier saved at artifacts/research-v001.md'] });
  assert.equal(done.snapshot.activities[1].readiness, 'READY');
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'script', status: 'IN_PROGRESS' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).summary.requiredActivitiesCompleted, 1);
});

test('creator approval is bound to the exact artifact version required by an activity', t => {
  const { store } = fixture(t, [{
    activityId: 'review-script', title: 'Review script', goal: 'Review the approved script.',
    approvalRequirements: [{ artifactId: 'script-master', version: 'v001' }]
  }]);
  store.registerArtifact({ channelId: 'sike-systems', projectId: 'project-001', artifactId: 'script-master', version: 'v001', kind: 'SCRIPT', title: 'Master script v001' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).snapshot.activities[0].readiness, 'WAITING_FOR_APPROVAL');
  assert.throws(() => store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'review-script', status: 'IN_PROGRESS' }), /not ready/);
  assert.throws(() => store.decideArtifact({ channelId: 'sike-systems', projectId: 'project-001', actor: 'system', artifactId: 'script-master', version: 'v001', decisionId: 'DEC-1', decision: 'APPROVE', response: 'Looks good.' }), /explicit creator/);
  store.decideArtifact({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', artifactId: 'script-master', version: 'v001', decisionId: 'DEC-1', decision: 'APPROVE', response: 'I approve script v001.' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).snapshot.activities[0].readiness, 'READY');
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'review-script', status: 'IN_PROGRESS' });
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'review-script', status: 'COMPLETED', evidence: ['Reviewed exact script-master@v001'] });
});

test('new source artifact versions mark dependent artifacts and activity gates stale', t => {
  const { store } = fixture(t, [{
    activityId: 'scene-plan', title: 'Scene plan', goal: 'Build scenes from approved script.',
    approvalRequirements: [{ artifactId: 'script-master', version: 'v001' }]
  }]);
  store.registerArtifact({ channelId: 'sike-systems', projectId: 'project-001', artifactId: 'script-master', version: 'v001', kind: 'SCRIPT', title: 'Script v001' });
  store.decideArtifact({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', artifactId: 'script-master', version: 'v001', decisionId: 'DEC-1', decision: 'APPROVE', response: 'Approved v001.' });
  store.registerArtifact({ channelId: 'sike-systems', projectId: 'project-001', artifactId: 'scene-plan', version: 'v001', kind: 'SCENE_PLAN', title: 'Scene plan v001', dependsOn: [{ artifactId: 'script-master', version: 'v001' }] });
  store.registerArtifact({ channelId: 'sike-systems', projectId: 'project-001', artifactId: 'script-master', version: 'v002', kind: 'SCRIPT', title: 'Script v002' });
  const result = store.readProject({ channelId: 'sike-systems', projectId: 'project-001' });
  assert.ok(result.snapshot.staleItems.some(item => item.targetType === 'ARTIFACT' && item.targetId === 'scene-plan' && item.targetVersion === 'v001' && item.state === 'OPEN'));
  assert.ok(result.snapshot.staleItems.some(item => item.targetType === 'ACTIVITY' && item.targetId === 'scene-plan' && item.state === 'OPEN'));
  assert.equal(result.summary.openStaleItems, 2);
  assert.throws(() => store.completeProject({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', releaseDecision: 'APPROVE_RELEASE', finalQcEvidence: ['QC passed'] }), /incomplete/);
});

test('allows exact activity gate replacement and evidence-backed revalidation', t => {
  const { store } = fixture(t, [{
    activityId: 'scene-plan', title: 'Scene plan', goal: 'Build scenes from current approved script.',
    approvalRequirements: [{ artifactId: 'script-master', version: 'v001' }]
  }]);
  store.registerArtifact({ channelId: 'sike-systems', projectId: 'project-001', artifactId: 'script-master', version: 'v001', kind: 'SCRIPT', title: 'Script v001' });
  store.decideArtifact({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', artifactId: 'script-master', version: 'v001', decisionId: 'DEC-1', decision: 'APPROVE', response: 'Approved old script.' });
  store.registerArtifact({ channelId: 'sike-systems', projectId: 'project-001', artifactId: 'script-master', version: 'v002', kind: 'SCRIPT', title: 'Script v002' });
  const staleId = store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).snapshot.staleItems.find(item => item.targetType === 'ACTIVITY').staleItemId;
  store.updateActivityApprovalRequirements({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'scene-plan', approvalRequirements: [{ artifactId: 'script-master', version: 'v002' }], actor: 'creator' });
  assert.throws(() => store.resolveStaleItem({ channelId: 'sike-systems', projectId: 'project-001', staleItemId: staleId, actor: 'system', evidence: ['Reviewed'] }), /confirmed by the creator/);
  store.resolveStaleItem({ channelId: 'sike-systems', projectId: 'project-001', staleItemId: staleId, actor: 'creator', evidence: ['Scene plan dependency updated to script-master@v002'] });
  store.decideArtifact({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', artifactId: 'script-master', version: 'v002', decisionId: 'DEC-2', decision: 'APPROVE', response: 'Approved current script.' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).snapshot.activities[0].readiness, 'READY');
});

test('pause and resume preserve a project checkpoint and current activity', t => {
  const { store } = fixture(t);
  store.pauseProject({ channelId: 'sike-systems', projectId: 'project-001', currentActivityId: 'research', nextAction: 'Verify the port authority sources.', reason: 'Creator paused the project.', actor: 'creator' });
  const paused = store.readProject({ channelId: 'sike-systems', projectId: 'project-001' });
  assert.equal(paused.summary.status, 'PAUSED');
  assert.equal(paused.snapshot.checkpoint.currentActivityId, 'research');
  assert.equal(paused.snapshot.checkpoint.nextAction, 'Verify the port authority sources.');
  const resumed = store.resumeProject({ channelId: 'sike-systems', projectId: 'project-001', note: 'Continue from the saved research step.', actor: 'creator' });
  assert.equal(resumed.summary.status, 'ACTIVE');
  assert.equal(resumed.snapshot.checkpoint.currentActivityId, 'research');
  assert.ok(resumed.snapshot.checkpoint.resumedAt);
});

test('blockers identify resolution conditions and need evidence to close', t => {
  const { store } = fixture(t);
  store.addBlocker({ channelId: 'sike-systems', projectId: 'project-001', blockerId: 'BLK-1', activityId: 'research', description: 'Official source is unavailable.', impact: 'Claim cannot be verified.', owner: 'creator', resolutionCondition: 'Find an official primary source or remove the claim.' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).summary.status, 'BLOCKED');
  assert.throws(() => store.resolveBlocker({ channelId: 'sike-systems', projectId: 'project-001', blockerId: 'BLK-1' }), /requires evidence/);
  const resolved = store.resolveBlocker({ channelId: 'sike-systems', projectId: 'project-001', blockerId: 'BLK-1', evidence: ['Primary source URL verified.'], actor: 'creator' });
  assert.equal(resolved.snapshot.blockers[0].state, 'RESOLVED');
  assert.equal(resolved.summary.status, 'ACTIVE');
});

test('skips only optional activities without downstream dependencies', t => {
  const { store } = fixture(t, [
    { activityId: 'required', title: 'Required', goal: 'Required work.' },
    { activityId: 'optional', title: 'Optional', goal: 'Optional work.', required: false },
    { activityId: 'dependent', title: 'Dependent', goal: 'Requires required.', dependencies: ['required'] }
  ]);
  assert.throws(() => store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'required', status: 'SKIPPED_OPTIONAL' }), /Required activities/);
  const result = store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'optional', status: 'SKIPPED_OPTIONAL' });
  assert.equal(result.summary.optionalActivitiesSkipped, 1);
});

test('tracks required verification checks separately from activity completion', t => {
  const { store } = fixture(t, [{ activityId: 'edit', title: 'Edit', goal: 'Complete the edit.' }]);
  store.addVerificationCheck({ channelId: 'sike-systems', projectId: 'project-001', checkId: 'QC-AUDIO', targetId: 'edit', description: 'Confirm narration and music levels.' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).summary.unverifiedChecks, 1);
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'edit', status: 'IN_PROGRESS' });
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'edit', status: 'COMPLETED', evidence: ['Creator delivered the edit for QC.'] });
  assert.throws(() => store.completeProject({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', releaseDecision: 'APPROVE_RELEASE', finalQcEvidence: ['Export reviewed.'] }), /verification checks remain unverified/);
  store.recordVerificationResult({ channelId: 'sike-systems', projectId: 'project-001', checkId: 'QC-AUDIO', status: 'VERIFIED', evidence: ['Narration and music levels checked in final export.'], actor: 'creator' });
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).summary.unverifiedChecks, 0);
});

test('project completion requires completed work, final QC evidence and creator release approval', t => {
  const { store } = fixture(t, [{ activityId: 'final-edit', title: 'Final edit', goal: 'Finish the edit.' }]);
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'final-edit', status: 'IN_PROGRESS' });
  store.updateActivityStatus({ channelId: 'sike-systems', projectId: 'project-001', activityId: 'final-edit', status: 'COMPLETED', evidence: ['Creator supplied the final exported file for review.'] });
  assert.throws(() => store.completeProject({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', releaseDecision: 'APPROVE_RELEASE' }), /Final QC evidence/);
  assert.throws(() => store.completeProject({ channelId: 'sike-systems', projectId: 'project-001', actor: 'system', releaseDecision: 'APPROVE_RELEASE', finalQcEvidence: ['QC passed'] }), /explicit creator/);
  assert.throws(() => store.completeProject({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', releaseDecision: 'WAIT', finalQcEvidence: ['QC passed'] }), /explicitly approve/);
  const complete = store.completeProject({ channelId: 'sike-systems', projectId: 'project-001', actor: 'creator', releaseDecision: 'APPROVE_RELEASE', finalQcEvidence: ['Final audio and video QC reviewed by creator.'] });
  assert.equal(complete.summary.status, 'COMPLETED');
  assert.equal(complete.snapshot.releaseDecision.decision, 'APPROVE_RELEASE');
});

test('keeps identical project IDs isolated across channels', t => {
  const { store, root } = fixture(t);
  const cinema = createProjectProgressStore({ root });
  cinema.createProject({ channelId: 'sike-cinema', projectId: 'project-001', title: 'Film project', requestedOutcome: 'Produce a short film.', activities: [{ activityId: 'p01', title: 'P01', goal: 'Design screenplay.' }] });
  assert.equal(store.readProject({ channelId: 'sike-cinema', projectId: 'project-001' }).snapshot.title, 'Film project');
  assert.equal(store.readProject({ channelId: 'kane-decoding', projectId: 'project-001' }), null);
  assert.equal(store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }).snapshot.title, 'Port documentary');
});

test('detects snapshot tampering and rejects a symlinked progress directory', t => {
  const { store, root } = fixture(t);
  const snapshotPath = path.join(root, 'sike-systems', 'project-001', 'progress', 'progress_v001.json');
  fs.appendFileSync(snapshotPath, ' ');
  assert.throws(() => store.readProject({ channelId: 'sike-systems', projectId: 'project-001' }), /integrity check/);

  const root2 = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-progress-link-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-progress-outside-'));
  t.after(() => { fs.rmSync(root2, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true }); });
  fs.mkdirSync(path.join(root2, 'sike-systems', 'project-002'), { recursive: true });
  fs.symlinkSync(outside, path.join(root2, 'sike-systems', 'project-002', 'progress'), 'dir');
  const linkedStore = createProjectProgressStore({ root: root2 });
  assert.throws(() => linkedStore.createProject({ channelId: 'sike-systems', projectId: 'project-002', title: 'Unsafe', requestedOutcome: 'Unsafe', activities: [{ activityId: 'a', title: 'A' }] }), /real directory inside the project/);
});

test('rejects cyclic activity dependencies and foreign channel access', t => {
  assert.throws(() => fixture(t, [
    { activityId: 'a', title: 'A', dependencies: ['b'] },
    { activityId: 'b', title: 'B', dependencies: ['a'] }
  ]), /cycle/);
  const { store } = fixture(t);
  assert.throws(() => store.createProject({ channelId: 'other', projectId: 'project-x', title: 'Wrong', requestedOutcome: 'Wrong', activities: [{ activityId: 'a', title: 'A' }] }), /Unknown channel/);
});
