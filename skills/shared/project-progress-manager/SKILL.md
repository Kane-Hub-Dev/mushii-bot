---
name: mushii-project-progress-manager
version: 0.1.0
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
- READY;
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
- SUPERSEDED;
- REJECTED.

Do not conflate activity completion with artifact approval or project completion.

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
- unverified checks;
- approval gates remaining.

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

## Required outputs

Use `templates/project-progress-template.md`. Include:
- project/channel identity;
- project status and current stage;
- route and artifact versions;
- milestone ledger;
- earliest next activity;
- blockers and their resolution conditions;
- waiting-for-creator decisions;
- stale/revalidation items;
- pause/resume checkpoint;
- completion/definition-of-done evidence.

## Boundaries

- No false completion claims.
- No automatic approval or script lock.
- No publishing, upload, spend, merge or deploy.
- No change of channel/project identity without creator-approved new project.
- No clearing a blocker by deleting or hiding a failed artifact.
- No background/asynchronous work promise; progress updates describe work actually completed in the current session or verified connected automation.

## Acceptance tests

1. A prompt being sent does not mark an activity complete.
2. A creator approval unlocks only dependent stages for that exact artifact/version.
3. A changed script marks dependent claim audit/scene plans stale as defined by the route.
4. A paused project resumes at its saved activity.
5. Blockers identify a condition for resolution.
6. Project completion requires final QC and creator release decision when applicable.
7. Cross-channel project data never appears in the wrong progress record.

## Changelog

- 0.1.0 — Initial milestone, dependency, blocker and pause/resume manager.
