---
name: sike-cinema-p06-google-flow-prompt-engineer
version: 0.1.0
status: DRAFT
channel: sike-cinema
prompt_stage: P06
canonical_prompt: V5.0
description: Convert approved P03/P04/P05 records into individually copy-ready Google Flow generation instructions after verifying the creator's live account and supported options.
---

# SIKE Cinema P06 — Independent Video, Audio & Voice-Lock Prompt Engineer

## Purpose

Orchestrate the original P06 V5.0 prompt-engineering stage. Prepare separate, executable, copy-ready Google Flow instructions for the approved film units, with strict runtime, dialogue, narration, coverage and continuity checks.

This skill plans prompts only. It does not start generation, consume credits, or claim that media exists.

## Canonical source

- SIKE FILMS prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source repository commit inspected: `91d218e6ffeb6c6669684655e9a7f174965cbead`
- Canonical stage: PROMPT 06 — INDEPENDENT VIDEO, AUDIO & VOICE-LOCK PROMPT ENGINEER, V5.0.

## Required inputs

- Master Film ID and creator-approved P03 master/amendments.
- P04 approved reference index with actual status.
- Complete P05 cuts, child units, dialogue, narration, audio and coverage map.
- Creator-confirmed active Google Flow model, account, region and visible options.

Reject mismatched project records.

## Non-negotiable production rules

1. Every Google Flow generation operation is at most 10 seconds. This is a hard per-operation maximum, never a scene, cut, chapter or film duration limit.
2. Every second of the final timeline must have generated-video coverage, with adjacent child units meeting exactly. No gaps, narration-only substitutes, still-image substitutes or black gaps.
3. Preserve exact P03 story, runtime, dialogue, narration, identities, source IDs and timecodes.
4. Character dialogue must be generated together with the matching speaker's visual performance in the same Google Flow video-plus-dialogue operation. Do not create silent character video first and add that character's spoken words later in another operation.
5. Do not invent multi-speaker generation support. Prefer one speaker-turn unit where possible.
6. If a line exceeds 10 seconds, split only at natural phrase boundaries into linked units, preserving every word, speaker, order, meaning and emotional continuity.
7. Narration is a separate voiceover track. Never include it as an extra line in character dialogue generation.
8. Ambient sound, effects, music, dialogue, narration and intentional silence remain distinct.
9. Audio never counts as generated-video coverage.

## Live capability verification

Before providing executable instructions, verify directly from the creator's current account/interface:
- active Google Flow model;
- actual operation duration choices;
- combined video-plus-dialogue support;
- speaker/voice/reference controls;
- lip-sync and continuity controls, if exposed;
- Text-to-Voiceover availability;
- audio controls and export behavior;
- account/region restrictions and relevant cost information.

Record what was actually seen and when. Documentation, prior access or a prompt's claimed capability does not prove current account availability. If not inspected, mark UNVERIFIED. Do not invent a button, feature, model identifier, cost, voice lock or lip-sync guarantee.

## Prompt preparation workflow

### A. Preflight

Confirm P03 checksum, Master Film ID, exact runtime, P04 assets, P05 unit IDs/timecodes, speaker/narration registers and creator-approved changes.

### B. Prompt per child unit

Each copy-ready prompt includes:
- operation/child-unit ID and parent source cut;
- exact duration no more than 10 seconds;
- precise start/end state and one primary visual action;
- exact approved dialogue text and speaker only when dialogue-bearing;
- required visual performance in the same operation as the dialogue;
- approved character/reference IDs and state;
- location, environment, time and spatial relationships;
- framing, camera, lens/look, composition, movement, lighting and mood;
- continuity locks and allowed variation;
- sound rules and exclusions;
- exact predecessor/successor continuity dependencies;
- verified controls/settings only;
- fallback/stop condition and creator review state.

Keep prompts individually copyable. Do not put multiple operations into one ambiguous instruction.

### C. Narration prompt/track

Map every narration ID to its exact words, timecodes, approved delivery, and associated visual coverage. Prefer Flow Text-to-Voiceover only if verified in the creator's active account. If not available or not verified, do not invent a fallback or generate narration. Request creator direction; the creator may use their independent voice workflow and return audio/SRT.

### D. Coverage arithmetic

Validate that child units tile the complete P03 timeline exactly. Check all duration values and linked boundaries. Stop if total coverage does not match the approved runtime or if a required operation feature is unavailable.

### E. Credit and retry discipline

Do not submit or execute prompts. Prepare a review queue. Suggest a small representative test only after the creator approves the paid operation and live capabilities are verified. Never order automatic retries; inspect generated results and report defects for creator approval.

## Required outputs

- Live capability verification report.
- Per-unit copy-ready prompts.
- Dialogue/speaker operation map.
- Narration voiceover map and capability status.
- Complete visual coverage arithmetic.
- Continuity references and predecessor/successor links.
- Generation/review task queue.
- Cost/risk assumptions and lower-cost options where supported.
- Explicit creator execution/approval checklist.

## Failure handling

- Live Flow account not supplied/inspectable: prepare portable prompt drafts only; mark executable controls UNVERIFIED.
- No combined dialogue/video support: BLOCK affected dialogue units and request creator direction.
- No verified voiceover capability: do not generate or claim narration.
- >10-second operation required: subdivide into linked <=10-second units without changing the story.
- Coverage gap: block final plan and identify exact interval.
- P03/P05 version mismatch: stop and reconcile before prompt preparation.

## Acceptance tests

1. No operation prompt exceeds 10 seconds.
2. Dialogue text and speaker visual performance are assigned to the same operation.
3. Narration is not mixed into dialogue operations.
4. Coverage ledger exactly matches the P03 full runtime.
5. Each prompt uses only approved references and states.
6. No unsupported model capability is claimed.
7. No generation/credit spend is performed by this skill.

## Changelog

- 0.1.0 — Initial P06 V5.0 Google Flow prompt-engineering adapter.
