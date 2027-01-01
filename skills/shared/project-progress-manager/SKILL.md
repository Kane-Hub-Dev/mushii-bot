---
name: mushii-project-progress-manager
version: 0.2.0
status: DRAFT
scope: shared
description: Maintain project milestones, dependency states, approvals, blockers, change history and reliable pause/resume checkpoints across MUSHII channels.
---

# MUSHII Project Progress Manager

## Purpose

Maintain one reliable view of each creator project: what is complete, what is next, what is blocked, which artifacts are approved and which decisions are still required.

Progress is based on verified outputs and creator decisions, not the number of prompts or tasks attempted.

## Required inputs

- channel_id and project_id;
- approved project brief and workflow route;
- task/activity dependency graph;
- artifact IDs, versions and approval states;
- creator decisions and timestamps when available;
- task status and evidence of completion;
- schedule targets, timezone and constraints if supplied.

Invoke `skills/shared/channel-isolation/SKILL.md`. Use Africa/Kigali for schedule presentation when it is the project's configured timezone; preserve explicit project timezone if different.

## State model

Project status:
- INTAKE;
- PLANNING;
- ACTIVE;
- WAITING_FOR_CREATOR;
- BLOCKED;
- PAUSED;
- REVIEW;
- COMPLETED;
- CANCELLED.

Activity status:
- NOT_STARTED;
- READY (derived readiness, not a stored completion state);
- IN_PROGRESS;
- WAITING_FOR_CREATOR;
- BLOCKED;
- PAUSED;
- COMPLETED;
- REJECTED;
- SKIPPED_OPTIONAL.

Artifact status:
- DRAFT;
- NEEDS_CORRECTION;
- REVIEW;
- APPROVED;
- LOCKED;
- REJECTED.

Verification check status:
- UNVERIFIED;
- FAILED;
- VERIFIED.

Do not conflate activity completion with artifact approval, QC verification or project completion.

## Progress procedure

1. Verify project/channel IDs and the current route.
2. Load the latest progress snapshot and decision log.
3. Check each task's actual completion evidence.
4. Evaluate dependencies; a dependent activity cannot be READY while a required predecessor is incomplete.
5. Identify the earliest unblocked next activity.
6. Record review gates, due dates and waiting states without inventing commitments.
7. Detect stale source/artifact versions and mark affected downstream tasks NEEDS_REVALIDATION.
8. Record blockers with owner, impact, next action and condition for resolution.
9. Support PAUSE and RESUME without losing IDs, versions, decisions or next activity.
10. Complete the project only after all required stages, approvals and final QA evidence meet the workflow's definition of done.

## Persistent storage contract

The isolated Node implementation is `lib/studio-progress-store.js`. It uses the existing private project root and stores data under:

`data/private/studio-projects/{channel_id}/{project_id}/progress/`

Each mutation writes a new immutable snapshot (`progress_v001.json`, `progress_v002.json`, etc.) plus metadata containing the SHA-256 digest. Older snapshots are retained. Directories use owner-only permissions (0700) and files use 0600. Writes use a temporary file and atomic rename; a project lock prevents concurrent write collisions.

Create an isolated store in tests or a runtime adapter:

```js
const { createProjectProgressStore } = require('./lib/studio-progress-store');
const progress = createProjectProgressStore();
```

Core operations:

- `createProject({ channelId, projectId, title, requestedOutcome, workflowId, workflowVersion, route, timezone, activities })`
- `readProject({ channelId, projectId, version? })`
- `updateActivityStatus({ channelId, projectId, activityId, status, evidence, reason })`
- `registerArtifact({ channelId, projectId, artifactId, version, kind, title, dependsOn })`
- `decideArtifact({ channelId, projectId, actor: 'creator', artifactId, version, decisionId, decision, response, evidence })`
- `lockArtifact({ channelId, projectId, actor: 'creator', artifactId, version })`
- `updateActivityApprovalRequirements({ channelId, projectId, activityId, approvalRequirements })`
- `resolveStaleItem({ channelId, projectId, actor: 'creator', staleItemId, evidence, reason })`
- `addVerificationCheck(...) and recordVerificationResult(...)`
- `addBlocker(...) and resolveBlocker(...)`
- `pauseProject(...) and resumeProject(...)`
- `completeProject({ channelId, projectId, actor: 'creator', finalQcEvidence, releaseDecision: 'APPROVE_RELEASE' })`

The store returns the new snapshot, storage metadata and a derived summary. Completion requires evidence; optional activities can be skipped only when no downstream activity depends on them. Creator decisions must target an exact artifact ID/version. A new source artifact version records stale downstream artifacts and activity approval gates. Revalidation requires creator evidence.

A project can only be marked COMPLETED after required activities, required verification checks, blockers and stale items are resolved, final QC evidence is recorded, and the creator explicitly approves the release decision. This is a project-state decision only: the store never publishes or uploads anything.

## Milestones

Use milestones appropriate to the active channel, not a generic stage list.

- SIKE Systems: selected topic → evidence dossier → approved outline/script → claim audit → creator narration/SRT → scene plan → CapCut edit → final QC → creator publication decision.
- KANE DECODING: selected lesson → research/data ledger → approved script → financial claim audit → creator narration/SRT → 2.5D scenes → CapCut edit → final QC → creator publication decision.
- SIKE Cinema: selected idea/new Master Film ID → P01 → P02 → P03 lock → P04 references → P05 coverage/continuity → P06 prompts/generation review → creator narration/SRT where applicable → P08 CapCut edit → P07 packaging → final creator release decision.

No cadence target overrides evidence, continuity or approval requirements.

## Progress calculation

Show counts transparently:
- required activities completed / total;
- blocked activities;
- waiting-for-creator activities;
- optional skipped activities;
- required verification checks still unverified;
- approval gates remaining;
- open stale/revalidation items.

Do not report a percentage that implies quality or readiness. If a progress percentage is requested, state that it measures activity completion only, not quality.

## Change and decision log

Record:
- decision/activity/artifact ID;
- creator instruction or system event;
- old and new state;
- exact artifact version;
- reason;
- timestamp and timezone;
- dependent activities/artifacts needing revalidation.

Never overwrite an approved/locked artifact; create a new version and mark previous downstream checks stale where needed.

## Boundaries

- No false completion claims.
- No automatic approval or script lock.
- No publishing, upload, spend, merge or deploy.
- No change of channel/project identity without creator-approved new project.
- No clearing a blocker by deleting or hiding a failed artifact.
- Do not mark an activity complete merely because instructions were sent.
- Do not use the project-state store as proof that media was actually rendered, uploaded or published.
- No background/asynchronous work promise; progress updates describe work actually completed in the current session or verified connected automation.

## Acceptance tests

1. A prompt being sent does not mark an activity complete.
2. A creator approval unlocks only dependent stages for that exact artifact/version.
3. A changed script marks dependent claim audit/scene plans stale as defined by the route.
4. A paused project resumes at its saved activity.
5. Blockers identify a condition for resolution and need evidence to close.
6. Project completion requires final QC and creator release decision when applicable.
7. Cross-channel project data never appears in the wrong progress record.
8. Required verification checks remain visible until evidence is recorded.
9. A locked artifact version cannot be overwritten.

## Changelog

- 0.2.0 — Added isolated project-scoped snapshot storage, activity/artifact/decision/check/blocker APIs, integrity checks, and pause/resume support. Runtime integration remains DRAFT.
- 0.1.0 — Initial milestone, dependency, blocker and pause/resume manager.
