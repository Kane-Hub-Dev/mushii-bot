---
name: mushii-skill-registry
version: 0.1.0
status: DRAFT
scope: shared
description: Maintain the versioned inventory and lifecycle metadata for MUSHII-native skills, while keeping quarantined external references separate.
---

# MUSHII Skill Registry

## Purpose

Provide one reliable catalogue of MUSHII-native skills so the Skill Router can discover what exists, identify channel scope, check lifecycle status and resolve the exact instruction file.

The registry is an index and governance contract. It is not itself a runtime loader. A skill appearing in the manifest does not mean it is installed in memory, tested, approved or enabled in production.

## Scope and source of truth

- Registry manifest: `skills/registry/native-skills.json`.
- Skill instructions: each skill's own `SKILL.md`.
- Version, status, description and declared scope are read from each SKILL.md frontmatter at validation time.
- External imports under `skills/external/` are excluded from the native registry and remain QUARANTINED unless separately reviewed and approved.
- Project-specific records and private data are not stored in this registry.

The SKILL.md frontmatter is authoritative for individual skill metadata. The registry manifest is authoritative only for the declared index of paths and the registry's own indexing metadata. A mismatch must be reported, not silently reconciled.

## Registry entry contract

Each native entry contains:
- stable skill ID (channel/scope + directory name);
- exact repository-relative SKILL.md path;
- declared scope/channel;
- channel allow-list where relevant;
- registry state (CATALOGUED, MISSING_FILE, METADATA_MISMATCH, DUPLICATE_ID, QUARANTINED);
- version source (SKILL.md frontmatter);
- last indexed commit;
- optional explicit dependency IDs only when the dependency is stated by the skill owner.

Do not infer unsupported capability, model provider, paid API need, execution mode or quality certification from a skill name.

## Lifecycle states

- **DRAFT** — authored but not evaluated; candidate for design/advisory use only. Not eligible for unattended production execution.
- **TESTED** — all required tests were actually run against the exact version; evidence and result are recorded.
- **APPROVED** — creator explicitly approved that exact tested version.
- **ENABLED** — the approved skill has been wired into a verified runtime path and deployment is separately authorized.
- **DEPRECATED** — not selected for new tasks; preserve historical records and migration notes.

Allowed transitions are DRAFT → TESTED → APPROVED → ENABLED → DEPRECATED. Revisions to a tested/approved version create a new version and return to DRAFT. Approval for one version does not approve future versions.

## Registry validation procedure

1. Read the manifest from the current branch/commit.
2. Validate that each path exists and resolves inside `skills/`.
3. Reject paths under `skills/external/` from the native registry.
4. Read each SKILL.md frontmatter; check unique IDs, version, declared scope/channel and status.
5. Compare manifest scope with frontmatter scope. A mismatch becomes METADATA_MISMATCH.
6. Check that channel-specific skills are scoped to exactly the permitted channel. Shared skills must declare allowed channels where the workflow requires it.
7. Check dependency paths/IDs for existence and dependency cycles.
8. Report duplicate IDs, missing frontmatter, invalid lifecycle values and broken references.
9. Preserve unrecognized metadata for forward compatibility; do not silently delete it.
10. Produce a dated validation report with exact commit and registry checksum when available.

## Discovery and lookup

Lookup order:
1. Exact skill ID requested by creator or workflow.
2. Exact channel + task category match.
3. Explicitly shared skill declared compatible with the active channel.
4. Candidate search by declared description and documented inputs/outputs.

Never select a skill merely because its name contains a keyword. Check scope, status, prerequisites and project stage. Never load two competing skills that claim the same source-of-truth responsibility without an explicit precedence rule.

## Outputs

- validated native registry;
- missing/mismatch/duplicate report;
- skill lifecycle inventory;
- available-for-draft versus tested/approved/enabled skill groups;
- dependency graph and unresolved dependencies;
- change log tied to a commit.

## Safety and approvals

- Registry generation does not execute skill code.
- Do not add external skills to native inventory without licence/provenance review.
- Do not enable, install packages, configure APIs, spend credits, deploy, merge or alter production from a registry update.
- Do not include credentials, WhatsApp session files, private analytics, unpublished scripts or private assets.
- A skill's own permission boundaries remain in force.
- Channel/project isolation is mandatory.

## Failure handling

- Missing SKILL.md: mark MISSING_FILE and exclude from routing.
- Invalid or duplicate ID: mark conflict and request repair.
- Unsupported status/version: mark METADATA_MISMATCH.
- External import requested as native: keep quarantined pending review.
- Dependency missing/cyclic: block the route that requires it.
- Registry stale versus branch head: state exact indexed commit and require refresh.

## Acceptance tests

1. Every manifest path exists and remains inside native skills folders.
2. No external/quarantined file appears as a native skill.
3. The manifest never claims a DRAFT skill is ENABLED.
4. Frontmatter version/status are used rather than duplicated guesses.
5. Scope mismatch and duplicate IDs are reported.
6. A missing dependency blocks dependent routing.
7. Registry refresh preserves prior provenance and does not execute code.

## Changelog

- 0.1.0 — Initial native skill index and lifecycle governance.
