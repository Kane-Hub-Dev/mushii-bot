---
name: mushii-skill-evaluation-engine
version: 0.1.0
status: DRAFT
scope: shared
description: Evaluate MUSHII skills against exact versions, acceptance tests, safety cases and regression checks before creator approval or enablement.
---

# MUSHII Skill Evaluation Engine

## Purpose

Determine whether a skill is reliable, safe, scoped and useful for its declared purpose. Evaluate instruction-only skills and executable code differently, and prevent a passing document checklist from being misrepresented as a tested runtime integration.

The Evaluation Engine records evidence; it does not independently approve or enable a skill.

## Required inputs

- exact skill ID, SKILL.md path and version;
- skill status and declared scope;
- acceptance tests and required artifacts;
- runtime/code dependencies, where applicable;
- representative valid, missing-input, failure and unsafe-input cases;
- environment/runtime/model/tool version if code execution is required;
- prior evaluations and known regressions.

## Evaluation types

### A. Instruction/document review

Check:
- required authoring sections and frontmatter;
- clear purpose, trigger, scope, inputs and outputs;
- channel isolation;
- factual/evidence rules;
- state transitions and approval requirements;
- failure handling;
- provenance/licence where adapted;
- ambiguity, contradictory instructions and unsupported capability claims.

This can produce DOCUMENT_REVIEWED, not TESTED_RUNTIME.

### B. Scenario-based skill evaluation

Run the exact SKILL.md instructions against a structured set of scenarios:
- normal/happy path;
- missing required input;
- contradictory or stale input;
- unsafe/unauthorized request;
- cross-channel contamination;
- approval ambiguity;
- tool unavailable/failure;
- regression against prior accepted behavior.

Save the input, evaluated output, expected checks, result and evaluator/version. LLM assessment must be calibrated and must not be treated as proof of deterministic correctness.

### C. Executable/runtime tests

For code, adapters or APIs:
- run the exact test command in the declared environment;
- record Node/runtime/OS/dependency versions;
- capture exit code and test counts;
- test permissions, error paths, retries, privacy and state persistence;
- run relevant integration tests using mocks and label them MOCKED;
- run a live provider/hosting test only with creator approval and configured credentials;
- never claim a live test based on mocks.

## Scoring and verdicts

Use explicit verdicts rather than a single misleading average:
- PASS;
- PASS_WITH_LIMITATIONS;
- FAIL;
- BLOCKED;
- NOT_RUN.

Track dimensions as:
- functionality/clarity;
- scope and channel isolation;
- evidence integrity;
- creator approval behavior;
- privacy/security;
- reliability/reproducibility;
- cost/capability honesty.

A critical privacy, channel-isolation, approval or data-integrity failure is a BLOCKER regardless of other scores.

## Lifecycle promotion rules

- DRAFT → TESTED only when all required tests for the exact version have actual recorded results and no blocker remains.
- TESTED → APPROVED only after explicit creator approval of that exact version.
- APPROVED → ENABLED only after real runtime integration, required permissions/secrets and deployment verification are complete and separately authorized.
- Any content/code change creates a new version and returns it to DRAFT.
- No evaluation result may change lifecycle status on its own.

## Required evaluation record

Use `templates/skill-evaluation-report-template.md`. Include:
- exact commit, skill path/version and digest when available;
- evaluation type and environment;
- cases run/skipped and why;
- actual outputs/evidence;
- verdict and blockers;
- limitations and residual risks;
- lifecycle recommendation;
- evaluator identity/tool/model, if known;
- creator decision and date, if supplied.

## Regression policy

Re-run relevant tests after changing a skill, its dependency, shared router contract, channel boundaries or approval system. Preserve prior reports; mark older reports SUPERSEDED rather than deleting them. Test exact skill/version pairs, not just filenames.

## Safety

- Never run imported external code solely because a SKILL.md mentions it.
- No paid API, generation, external upload, production deployment or destructive test without explicit creator approval.
- Never put real secrets or private user data in test fixtures.
- Use synthetic fixtures and mocks by default.
- Record MOCKED, LOCAL, STAGING and LIVE distinctly.

## Failure handling

- Missing acceptance tests: BLOCKED until cases are authored.
- Environment missing: NOT_RUN, not PASS.
- Mock test only: state MOCKED and do not imply live connectivity.
- Flaky/unreproducible result: FAIL or PASS_WITH_LIMITATIONS as justified, with evidence.
- Scope/security failure: BLOCKED lifecycle promotion.
- Creator approval missing: remain TESTED, not APPROVED.

## Acceptance tests

1. Missing test execution is never reported as PASS.
2. Mock provider tests are clearly labelled MOCKED.
3. A critical channel leak blocks promotion.
4. Creator approval is required for TESTED → APPROVED.
5. Runtime integration and deployment evidence are required for ENABLED.
6. Changed version invalidates previous approval.
7. Evaluations retain their exact commit and environment provenance.

## Changelog

- 0.1.0 — Initial documentation/scenario/runtime skill evaluation contract.
