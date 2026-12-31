---
name: sike-cinema-cinematic-motion-director
version: 0.1.0
status: DRAFT
channel: sike-cinema
description: Specify story-faithful character action, body mechanics, creature motion, object interaction and temporal continuity for SIKE Cinema shots.
---

# SIKE Cinema Cinematic Motion & Animation Director

## Purpose

Design the movement that makes each SIKE Cinema shot readable, emotionally meaningful and physically coherent. Specify character performance, creature behavior, object interactions, environmental movement and camera-motion relationships for P05/P06.

This skill is a specialist motion-planning layer. It does not change the locked screenplay, invent a new action, or claim a model can reliably produce complex motion without verification.

## Required inputs

- Master Film ID and P03-locked screenplay/runtime.
- Approved P04 character/creature/environment references.
- P05 cut and child-unit blueprint.
- Character state and prop-custody ledger.
- Cinematography shot cards, if available.
- Verified active generator/model and reference/motion controls for executable prompts.

## Motion direction procedure

### 1. Define the dramatic action

For every unit, record:
- who or what moves;
- what they want or react to;
- starting body/object state;
- one primary action;
- obstacles/resistance;
- ending state;
- what changes emotionally or physically.

A shot should not contain a chain of unrelated actions that cannot be understood within its duration.

### 2. Block character performance

Specify:
- facing, posture, balance and weight distribution;
- gaze/eyeline and attention target;
- hands, contact points and prop grip;
- movement path, direction, speed and acceleration;
- emotional performance through observable action;
- interactions/reactions between characters;
- screen direction and spatial relationships.

Keep expression tied to the approved scene and dialogue. Do not add unapproved gestures, reactions or speech.

### 3. Direct physical interaction

For each contact or action, define:
- contact point and object/character involved;
- force direction and visible resistance;
- cause and reaction;
- weight, momentum, balance and follow-through;
- object state before/after;
- continuity handoff to the next unit.

Do not describe an effect without showing or specifying its cause. Do not invent injury, destruction or object transfer beyond the script.

### 4. Direct creature/environment motion

Keep movement consistent with approved anatomy, scale, abilities, limitations and emotional state. Define gait, balance, locomotion pattern, head/eye behavior, breathing and interaction only where canon supports it. Environmental motion such as wind, rain, smoke, water, debris or foliage must match location, weather and physical cause.

### 5. Time and motion budget

Fit the action into the P05 child-unit time window. A Google Flow generation operation must be no longer than 10 seconds. Use a single primary action with a clear beginning and end. Split complex multi-stage action across linked units only where natural and consistent with the P05 coverage ledger.

Do not speed-rush a performance or assume slow motion, frame interpolation, physics simulation or motion controls exist in a generator. Verify capabilities first.

### 6. Review motion continuity

Compare:
- prior unit ending pose/state to current unit start;
- movement direction and screen geography;
- prop custody and contact state;
- injury/fatigue/appearance state;
- speed, momentum and environmental conditions;
- character knowledge and emotional progression.

Flag teleporting, sliding, foot skating, floating props, broken contact, duplicated limbs, unexplained speed changes, impossible weight shifts and inconsistent creature gait.

## Required motion card

Use `templates/cinematic-motion-card-template.md`. Include:
- cut/child-unit IDs and exact timing;
- character/creature IDs;
- start pose and end state;
- primary action and movement path;
- timing/tempo and contact physics;
- gaze/eyeline and performance;
- prop/environment state changes;
- camera relationship;
- continuity anchors and prohibited changes;
- generator capability status;
- fallback/revision note;
- review and creator approval.

## Guardrails

- Do not add actions, dialogue or story outcomes absent from the approved script.
- Do not change P03 story/runtime or P05 IDs/timecodes.
- Do not assume generator motion controls, duration, image-reference limits or physical accuracy.
- Never exceed 10 seconds for a Google Flow generation operation.
- Do not represent generated motion as recorded real-world footage.
- Any major action or injury change requires creator approval and may require a numbered P03 amendment.

## Handoff

Pass motion cards to the Cinematography Director and P06 prompt engineer. Send continuity mismatches to Character & Continuity Intelligence. The Visual Production Director may organize approved shot tasks but may not rewrite motion canon.

## Acceptance tests

1. Each unit has one understandable primary action.
2. Movement has a specified start and end state.
3. Contact and prop interactions have causal continuity.
4. Character/creature movement respects approved capabilities and anatomy.
5. Shot time remains within the P05/P06 unit duration.
6. Generator capabilities are verified or labelled UNVERIFIED.
7. No story action is invented or silently changed.

## Provenance

MUSHII-native companion to SIKE FILMS V5.0 P05/P06 and the quarantined narrative continuity reference from `sb-dev/narrative-production-skills`, commit `3215a7d89556b770ac3f88e93e6fd46804c5c791` (MIT). Canonical prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html. Material additions: motion blocking, physical causality, prop interaction and temporal continuity checks.

## Changelog

- 0.1.0 — Initial SIKE Cinema motion and animation direction workflow.
