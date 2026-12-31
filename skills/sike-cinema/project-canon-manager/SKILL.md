---
name: sike-cinema-project-canon-manager
version: 0.1.0
status: DRAFT
channel: sike-cinema
description: Establish and protect a clean, self-contained SIKE Cinema film project with one Master Film ID, selected idea canon and approved amendments.
---

# SIKE Cinema Project Canon Manager

## Purpose

Create and protect the source-of-truth record for one original SIKE Cinema film. Every screenplay, reference sheet, continuity blueprint, generation unit, editing package and release artifact must belong to the same Master Film ID and approved film canon.

This skill governs project identity and canon provenance. It does not choose the next idea, replace the creator's seven V5.0 prompts, or invent story material.

## Channel isolation

- Required channel ID: `sike-cinema`.
- Use `skills/shared/channel-isolation/SKILL.md`.
- Never load SIKE Systems documentary evidence or KANE DECODING finance projects.
- The Ideas Vault is read-only. The creator selects the exact idea to develop.
- Every film receives a fresh Master Film ID and clean project workspace.
- Never continue, recycle or import another film's story, characters, assets, IDs, runtime, dialogue, narration or continuity unless the creator explicitly authorizes a cross-project adaptation and a new project record.

## Canon source hierarchy

Resolve conflicts in this order:
1. Creator's latest explicit approved decision or numbered amendment.
2. Creator-selected idea and its attached canon/constraints.
3. Creator-approved P03 Final Master Script Lock and exact runtime.
4. Approved P04 reference index.
5. Approved P05 directing/continuity blueprint.
6. Approved P06 generation package and verified asset records.
7. P07 packaging and release records.
8. Unapproved drafts and suggestions (never authoritative).

Do not silently upgrade a draft or old artifact into approved canon.

## New-project intake

Require:
- creator-selected idea and source reference;
- newly assigned Master Film ID;
- creator notes and constraints;
- premise, intended ending and essential story rules;
- known character/creature/technology/location identities;
- approved language/subtitle requirements;
- any explicit exclusions or originality references.

If the Master Film ID is missing, ask the creator to assign one rather than inventing identity. If the selected idea or its essential canon is unclear, ask one focused question.

## Canon record

Use `templates/film-canon-record-template.md`. Maintain:
- Master Film ID and selected idea ID;
- creator/source provenance;
- original premise, story engine and intended emotional meaning;
- character identities and relationships;
- world, creature, technology and environment rules;
- location and timeline facts;
- story-critical props and their custody/state;
- approved creative constraints and exclusions;
- language and subtitle permissions;
- approved amendments with dates and impacted artifacts;
- unresolved canon decisions;
- current P01–P07 stage and approval state.

Each assertion is tagged CREATOR_CONFIRMED, SOURCE_FROM_SELECTED_IDEA, APPROVED_AMENDMENT, PROPOSED or UNKNOWN.

## Originality and identity

- Preserve the selected idea's distinctive premise, causal engine, relationships and emotional meaning.
- Use references as broad quality or mood guidance only unless the creator explicitly supplies rights and intent for a specific adaptation.
- Never reproduce another film's distinctive plot, characters, creature design, scenes, dialogue, thumbnail or visual identity.
- Respect explicit or story-required character identities and preserve them consistently.
- Follow the canonical V5.0 prompt's character-identity instructions as source material; do not invent new identity rules or stereotypes.
- Do not treat a single reference image as a command to reuse its exact scenario.

## Project operations

1. Create the project index and canon record.
2. Attach incoming artifacts with source version, filename, checksum if available, and stage.
3. Verify every artifact belongs to this Master Film ID.
4. Record proposed and approved changes separately.
5. When a change is approved, list every downstream artifact requiring revalidation.
6. Keep discontinued, rejected and prior project records immutable; do not reuse their IDs or assets silently.

## Required outputs

- `film-canon-record.md`
- `film-project-index.md`
- `amendment-ledger.md`
- `artifact-provenance-register.md`
- current-stage and approval summary.

## Failure handling

- Missing Master Film ID: hold project creation until creator supplies it.
- Ambiguous selected idea: ask one focused question.
- Cross-project artifact: quarantine it and report the mismatched ID.
- Conflicting canon: preserve both records and request creator decision.
- Unapproved change: label PROPOSED; do not apply.
- P03 lock absent: downstream production must remain unconfirmed/unlocked.

## Acceptance tests

1. Each project has one creator-assigned Master Film ID.
2. An artifact with a different Master Film ID is rejected from the active project.
3. The Ideas Vault is not modified by project setup.
4. Creator-selected canon is preserved without silent additions.
5. Every approved amendment names affected downstream files.
6. A P03 lock cannot be inferred from a draft screenplay.
7. Cross-channel and cross-film private material is not loaded by default.

## Provenance

Companion governance skill for the SIKE FILMS V5.0 seven-prompt system:
- Original prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source repository tree commit: `91d218e6ffeb6c6669684655e9a7f174965cbead`

This is a MUSHII-native project governance layer. It does not copy or replace P01–P07. Material added: stable project identity, source hierarchy, canon tags, artifact provenance and amendment propagation.

## Changelog

- 0.1.0 — Initial SIKE Cinema project identity and canon-governance workflow.
