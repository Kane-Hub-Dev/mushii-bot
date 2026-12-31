---
name: mushii-skill-router
version: 0.1.0
status: DRAFT
scope: shared
description: Resolve creator requests to a safe, minimal, channel-isolated sequence of MUSHII skills and explicit review gates.
---

# MUSHII Skill Router

## Purpose

Translate the creator's desired outcome into the smallest useful set of specialist skills and workflow stages. Route a natural-language request without requiring the creator to know SKILL.md names.

The router selects and explains a route. It does not imply that DRAFT skills are automatically executable or that unimplemented tools have run.

## Required inputs

- creator request and intended outcome;
- explicit or verified channel_id;
- project_id and current project state, if existing;
- current native registry validation result;
- skill lifecycle status and dependency declarations;
- creator preferences, approvals and constraints already recorded in the active project;
- available tools/runtime capabilities.

## Routing precedence

1. Creator's latest explicit instruction.
2. Verified project_id → channel_id mapping.
3. Explicit channel-specific command.
4. If none is available, return NEEDS_CHANNEL_SELECTION; never infer from general topic alone.
5. Use only skills permitted for the active channel and declared shared dependencies.

A project cannot silently change channel. Cross-channel adaptation requires creator authorization and a new project record.

## Routing procedure

### 1. Understand the outcome

Classify the request as one or more of:
- create/manage project;
- research/discovery;
- script/creative development;
- evidence/claim verification;
- voice-over/SRT intake;
- scene/visual planning;
- editing handoff;
- quality evaluation;
- packaging/release;
- software/skill development;
- project status/resume.

If the request contains several outcomes, decompose them into ordered stages.

### 2. Resolve channel and project

Load only the active channel profile and project context. Apply `skills/shared/channel-isolation/SKILL.md`. Check the exact project and artifact versions. Reject stale or mismatched inputs.

### 3. Discover candidate skills

Read the registry and each candidate's actual SKILL.md. Evaluate:
- declared scope and channel allow-list;
- lifecycle status;
- inputs available;
- outputs required;
- dependencies and stage order;
- acceptance criteria;
- permission/approval requirements;
- runtime/tool capability availability.

### 4. Build the minimal route

Select only the skills required for the requested result. Avoid parallel skills with overlapping ownership. Each route node records:
- sequence/order;
- skill ID/path/version/status;
- purpose in this route;
- input artifacts and versions;
- expected output;
- dependency conditions;
- approval gate;
- execution mode: DRAFT_REVIEW, TESTED_WORKFLOW, ENABLED_RUNTIME or BLOCKED.

Do not add skills merely to make the route appear sophisticated.

### 5. Respect lifecycle state

- DRAFT: may be proposed for design/review or supervised draft guidance only when appropriate; never describe it as tested or production executable.
- TESTED: may be proposed for creator approval, but not enabled by itself.
- APPROVED: approved for specified use; it is not automatically integrated.
- ENABLED: runtime execution is allowed only if the current deployment/connector confirms the exact enabled version.
- DEPRECATED: do not select for new work except migration or historical investigation.

A route containing DRAFT nodes must be labelled DRAFT_ROUTE and show that human review is required. A missing or blocked dependency stops downstream nodes.

### 6. Check capability and cost

Before any API, model, paid generation, upload, external service or destructive action, verify capability, estimate/inspect cost where available and request the required specific creator approval. Do not assume Copilot Student includes runtime API credits.

### 7. Present a creator-readable route

Show the outcome, why the selected skills are appropriate, what MUSHII can actually prepare now, the next small creator activity and any blocked/unverified capabilities. The creator need not see every internal skill name unless helpful.

## Output contract

- channel_id and project_id;
- request/outcome summary;
- route ID/version;
- ordered skill nodes and exact versions;
- dependency and lifecycle status;
- inputs missing or stale;
- tool/cost limitations;
- approval gates;
- next activity;
- route status: READY_FOR_DRAFT, DRAFT_ROUTE, BLOCKED or ENABLED_ROUTE.

## Failure handling

- Channel unknown: stop and ask one direct question.
- Registry stale/invalid: block routing until refreshed or clearly use a known verified index.
- Skill missing or DRAFT for sensitive production task: propose a safer draft/review route or block.
- Dependency unavailable: identify the exact missing prerequisite.
- Contradictory skill ownership: follow documented source-of-truth precedence or ask for creator decision.
- Tool unsupported: provide a manual handoff; never pretend to execute.

## Boundaries

The router cannot approve scripts, lock P03, approve final media, publish, spend credits, change account settings, merge or deploy. It cannot override individual skills' instructions. All external and irreversible actions require their own authorization.

## Acceptance tests

1. A SIKE Cinema request never loads private KANE DECODING context.
2. Missing channel/project identity is not guessed.
3. A DRAFT skill is not described as ENABLED or production-tested.
4. The route is minimal and dependency ordered.
5. Missing SRT blocks SRT-timed scenes but permits a concept-only storyboard when suitable.
6. P03 must be approved before SIKE Cinema P04–P07 locked production work.
7. Financial claim audit precedes KANE DECODING factual readiness.
8. A tool failure is surfaced honestly.

## Changelog

- 0.1.0 — Initial channel-safe skill selection and route planning contract.
