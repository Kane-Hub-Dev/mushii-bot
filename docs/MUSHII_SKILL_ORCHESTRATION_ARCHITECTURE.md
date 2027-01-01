# MUSHII Skill Orchestration Architecture

Status: DRAFT — registry, route validation and project-progress storage libraries are implemented in isolation; production runtime integration is not connected.
Date: 2027-01-01
Branch: `feature/sike-cinema-editing-director`

## Goal

The creator should request an outcome in natural language, not choose internal SKILL.md filenames. MUSHII should resolve the correct channel/project, identify the minimal skill route, present one useful activity at a time, retain progress, and require the correct approval before advancing.

## Components

| Component | Source | Responsibility | Current status |
|---|---|---|---|
| Native registry | `skills/registry/native-skills.json` | Index native skill paths and scope | DRAFT manifest; read-only loader implemented but not runtime-enabled |
| Read-only registry loader | `lib/skill-registry.js` | Validate manifest paths, frontmatter, lifecycle and channel inventory | Implemented as an isolated Node library; not connected to WhatsApp/runtime dispatch |
| Route-plan validator | `lib/skill-route-validator.js` | Validate route order, dependencies, channel isolation and lifecycle | Implemented as an isolated deterministic Node library; no natural-language router invokes it yet |
| Registry schema | `skills/registry/manifest.schema.json` | Validate manifest structure | Authored; schema validation not yet run |
| Skill Registry | `skills/shared/skill-registry/SKILL.md` | Inspect paths/frontmatter, lifecycle and provenance | DRAFT instruction |
| Skill Router | `skills/shared/skill-router/SKILL.md` | Validate a minimal channel-safe workflow route | DRAFT instruction |
| Creator Activity Director | `skills/shared/creator-activity-director/SKILL.md` | Present one action/review at a time | DRAFT instruction |
| Skill Evaluation Engine | `skills/shared/skill-evaluation-engine/SKILL.md` | Evaluate exact skill versions | DRAFT instruction |
| Project Progress Manager | `skills/shared/project-progress-manager/SKILL.md` + `lib/studio-progress-store.js` | Track stages, artifacts, evidence, approvals, blockers and resume checkpoints | Storage library implemented and locally tested; manager remains DRAFT and is not runtime-connected |

## Intended request lifecycle

```mermaid
flowchart TD
  A["Creator requests an outcome"] --> B["Resolve channel + project"]
  B --> C{"Identity verified?"}
  C -->|No| X["NEEDS_CHANNEL_SELECTION"]
  C -->|Yes| D["Validate native skill registry"]
  D --> E{"Registry valid and current?"}
  E -->|No| Y["BLOCKED: refresh or repair registry"]
  E -->|Yes| F["Propose minimal skill route"]
  F --> G{"Dependencies + lifecycle valid?"}
  G -->|No| Z["DRAFT_ROUTE / BLOCKED with reasons"]
  G -->|Yes| H["Create next creator activity"]
  H --> I["Run authorized draft/review work"]
  I --> J["Evidence + quality checks"]
  J --> K{"Creator decision required?"}
  K -->|Yes| L["Wait for exact artifact/version decision"]
  K -->|No| M["Record verified completion"]
  L --> N["Record approve/change/reject/pause"]
  M --> O["Update project progress"]
  N --> O
  O --> P{"All required stages complete?"}
  P -->|No| H
  P -->|Yes| Q["Final QC + creator release decision"]
```

## Key contracts

### Identity and isolation
- Every route, activity, output and progress snapshot carries channel_id and project_id.
- Valid channels: `sike-systems`, `sike-cinema`, `kane-decoding`.
- The project mapping is authoritative; no channel guessing.
- Shared skills may receive only the minimum approved context needed.
- External imported skills in `skills/external/` remain quarantined and are not in the native registry.

### Skill lifecycle
`DRAFT → TESTED → APPROVED → ENABLED → DEPRECATED`

- DRAFT is not production-enabled.
- TESTED requires actual documented tests for the exact version.
- APPROVED requires explicit creator approval of that tested version.
- ENABLED requires verified runtime wiring and separately authorized deployment.
- Any revision after approval creates a new version and returns it to DRAFT.
- The registry reads version/status from SKILL.md frontmatter; it does not duplicate or guess those values.

### Route validation
The router receives a proposed skill sequence and validates exact paths, scope, version, status, prerequisites, outputs and approvals. DRAFT skills may appear in a supervised DRAFT_ROUTE; they cannot be represented as enabled production capabilities.

### Activity design
An activity card includes:
- one goal and one next creator action;
- why it matters;
- artifacts already prepared, with versions/links;
- verified steps and expected visible result;
- completion evidence and status;
- exact creator controls: approve, request change, ask for help, pause; skip only when optional and dependency-safe.

Sending instructions is not completion. “Looks good” without a target artifact/version is not approval.

### Evaluation
Document review, scenario testing, deterministic runtime tests and live integration checks are separate evaluation types. Mocked provider tests are labelled MOCKED. A file-format review is not a runtime test. No evaluation engine may self-approve or self-enable a skill.

### Persistent project progress
The isolated storage library is `lib/studio-progress-store.js`. It stores immutable, versioned snapshots inside the existing private per-channel/per-project workspace. The associated metadata has SHA-256 integrity verification; writes use restrictive permissions, atomic rename and a per-project lock.

The library records:
- ordered activity dependencies and evidence-backed completion;
- exact artifact versions and creator decisions;
- approval gates tied to those exact artifact versions;
- stale downstream artifacts and activity gates when a source version changes;
- verification checks, blockers and their evidence-backed resolution;
- pause/resume checkpoints and an append-only change history;
- a final project completion state only after required work, checks, final QC and creator release approval.

The API is covered by `tests/studio-progress-store.test.js`. The focused tests run before `npm ci` in the MUSHII Node workflow, so the storage checks do not depend on the existing lockfile install. The module is not yet called by WhatsApp or the studio runtime.

### Progress
Activity, artifact and project status are different state machines. Completion counts are not quality scores. Changed upstream artifacts invalidate dependent checks where applicable. Pause/resume preserves project IDs, artifact versions, decisions and the next pending activity.

## Channel workflow entry points

- SIKE Systems: channel intelligence/catalogue → topic scout → evidence dossier → outline/hook/script → claim audit/evaluation → creator narration/SRT → scene intelligence → visual production → CapCut → QC/release decision.
- KANE DECODING: topic scout → financial research/data ledger → learning outline/hook/script → financial claim audit/evaluation → creator narration/SRT → 2.5D visuals → CapCut → QC/release decision.
- SIKE Cinema: project canon → P01 → P02 → creator-approved P03 lock → P04 → P05 → P06 → creator narration/SRT as applicable → P08 editing → P07 packaging/release decision.

These are workflow designs, not automatic runtime dispatch. Stage-specific permissions and source-of-truth rules remain in their own skills.

## What is present now

- Five orchestration SKILL.md contracts.
- A read-only Node registry loader that derives lifecycle metadata from the source SKILL.md frontmatter and validates native paths.
- A deterministic route validator for channel scope, prerequisites, lifecycle state and exact runtime version confirmation.
- A private, project-scoped progress store with immutable snapshots, SHA-256 metadata, atomic writes and safe directory/file permissions.
- Activity dependency and evidence tracking, exact-version artifact approvals, stale dependency records, verification checks, blockers and pause/resume APIs.
- Focused `node:test` coverage for registry/route validation and 13 project-progress cases.
- A machine-readable native manifest with 48 indexed SKILL.md paths.
- A JSON Schema for the manifest.
- Reusable workflow, activity, evaluation and project-progress templates.
- Acceptance case documents for the five orchestration skills.
- Updated skill discovery catalogue.

## What is not yet present

- No production WhatsApp or studio runtime path invokes the registry or progress libraries.
- No WhatsApp command or natural-language intent handler invokes the Skill Router.
- No creator approval event handler is integrated with the activity state model.
- No automated evaluation runner loads and tests SKILL.md instructions.
- The new progress-store tests passed in the local Node 22 test environment; the repository Actions run is still required to verify the committed implementation against the real project-store dependency.
- The full bot test suite still runs after `npm ci`; any existing package-lock mismatch can block that later stage even if the dependency-free focused tests pass.
- No skills have been automatically changed to TESTED, APPROVED or ENABLED.

## Remaining implementation sequence

1. Verify the committed focused tests in GitHub Actions and resolve any failures.
2. Connect the owner-only WhatsApp interaction layer to one activity at a time, with creator decisions bound to exact artifact versions.
3. Add evaluation execution/report persistence after tests and fixtures exist.
4. Run exact-version tests in CI and obtain creator approval before any production enablement.

## Definition of done for the orchestration layer

A creator can request a project without knowing skill names; MUSHII resolves the right channel/project, proposes a minimal valid route, presents one activity at a time, saves progress, records exact approvals, blocks unsafe dependencies, resumes correctly, and never claims a DRAFT skill or unexecuted tool is production-enabled.
