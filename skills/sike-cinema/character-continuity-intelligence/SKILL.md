---
name: sike-cinema-character-continuity-intelligence
version: 0.1.0
status: DRAFT
channel: sike-cinema
description: Track approved character and creature identity, appearance states, relationships, knowledge, injuries, wardrobe and prop continuity across one SIKE Cinema film.
---

# SIKE Cinema Character & Continuity Intelligence

## Purpose

Maintain a precise, project-scoped continuity model for the characters and creatures in one SIKE Cinema film. Protect identity and story logic across screenplay scenes, reference sheets, generated units and CapCut editing.

This skill supports P04/P05; it does not supersede the selected idea, P03 master or canonical continuity blueprint.

## Required inputs

- Master Film ID and selected idea/canon record.
- P03-locked screenplay and exact scene/cut IDs, if available.
- P04 approved reference index and actual asset status.
- P05 continuity blueprint and amendments.
- Supplied reference images/asset identifiers, if available.

## Character/creature records

For each approved character/creature maintain:
- stable entity ID and canonical name;
- story role and relationships;
- approved identity and distinguishing features;
- age/range or species only where canon states it;
- face/body/scale details established by approved references;
- wardrobe by scene/state;
- injuries, dirt, wetness, fatigue and physical changes;
- emotional/behavioral state only as defined by scene/story;
- capabilities, limitations and world rules;
- knowledge held and when learned;
- voice/dialogue register references (without cloning or guaranteeing voice consistency);
- approved reference IDs and actual files;
- first/last appearance and dependent scene/cut/unit IDs.

Do not invent identity, biography, personality, species, physical attributes or relationships.

## State tracking

Track each scene transition for:
- appearance and wardrobe state;
- injury/recovery progression;
- carried objects and prop custody;
- position/geography/screen direction;
- physical ability and fatigue;
- emotional beat and motivation;
- knowledge gained/lost;
- time/weather/lighting continuity.

A change must have an approved story cause or be flagged as an inconsistency.

## Review procedure

1. Check active project ID and canon source hierarchy.
2. Compare screenplay descriptions with approved P04 reference records.
3. Compare P05 unit state at the end of one cut with the next cut's starting state.
4. Check repeated appearances for visual identity drift.
5. Check prop handoffs, injury timelines, costume changes and screen geography.
6. Check knowledge continuity: a character cannot act on information they have not received unless canon explains it.
7. Identify exact affected IDs and propose the smallest correction.
8. Preserve the locked story and request creator approval for any change.

## Required outputs

- character/creature bible;
- per-character approved state sheets;
- scene-by-scene state ledger;
- prop custody ledger;
- knowledge/relationship continuity notes;
- mismatch report with exact cut/unit references;
- approval and amendment handoff.

Use `templates/character-state-ledger-template.md`.

## Guardrails

- Use only this film's canon; never import another project's character/creature.
- No automatic redesign or change of approved identity.
- Do not infer sensitive traits from appearance beyond explicit canon.
- Do not reduce identity to costume or stereotype.
- No voice imitation, cloning or synthetic speech generation.
- No claims that an image/video reference was inspected unless supplied and actually inspected.

## Handoff

Provide verified continuity references and mismatch findings to P05 and P06. Any change to P03 story or locked identity must go through the creator's numbered amendment process.

## Acceptance tests

1. Every character identity statement traces to canon or approved reference.
2. Scene-to-scene state transitions are accounted for.
3. Prop custody has no unexplained teleportation/disappearance.
4. Character knowledge changes only after a recorded story event.
5. No previous film's character record is reused.
6. A proposed correction never silently changes a locked script.
7. Unknown states remain UNKNOWN.

## Provenance

MUSHII-native companion to SIKE FILMS V5.0 P04/P05, informed by the quarantined `sb-dev/narrative-production-skills` `narrative-continuity` reference at commit `3215a7d89556b770ac3f88e93e6fd46804c5c791` (MIT). It is adapted for strict Master Film ID, P03/P04/P05 authority and asset provenance; upstream content remains quarantined.

## Changelog

- 0.1.0 — Initial character and continuity state intelligence skill.
