---
name: kane-decoding-srt-scene-adapter
version: 0.3.0
status: DRAFT
channel: kane-decoding
---

# KANE DECODING SRT Scene Adapter

## Purpose
Apply the shared MUSHII SRT-to-Scene Director to KANE DECODING finance-education videos using its own 2.5D visual storytelling identity. Do not import SIKE Systems documentary claims or SIKE Cinema fictional continuity.

## Required inputs
- channel_id = kane-decoding
- project_id and approved script version
- creator-returned SRT from Gemini Flash TTS or creator-selected narration workflow
- approved research/source register for financial facts
- verified media/graphic inventory, if available
- delivery target and approved visual identity rules

The creator runs Gemini Flash TTS independently and returns the SRT. MUSHII does not generate narration audio.

## Scene construction rules
1. Use SRT cue times as the initial narration timing reference.
2. Group cues around one finance concept, question, mechanism, comparison, example, or consequence.
3. Give each scene one learning objective and one clear visual takeaway.
4. Prefer 2.5D diagrams, layered objects, timelines, flow maps, simple charts, and consistent visual metaphors.
5. Use charts only when the source data, dates, units, and comparison basis are available.
6. Label hypothetical examples and illustrative values clearly.
7. Never invent returns, market prices, rates, fees, statistics, dates, or performance claims.
8. Do not imply a hypothetical illustration predicts an outcome.
9. Preserve approved narration. Report material SRT/script differences for creator review.
10. Keep educational explanation distinct from personalized investment recommendations.

## Scene Intelligence and visual production handoff
After cue mapping, follow this channel-specific sequence:\n1. Invoke `skills/shared/scene-intelligence-engine/SKILL.md` to identify the visual job and shot requirements for each narration beat.\n2. Invoke `skills/kane-decoding/2-5d-visual-director/SKILL.md` to design the finance-specific 2.5D visual language, layer stack, motion, diagrams, charts, formula builds and controlled labels.\n3. Invoke `skills/shared/visual-production-director/SKILL.md` for section-by-section production orchestration, asset tracking and handoff.\n4. Use `skills/shared/capcut-desktop-adapter/SKILL.md` for CapCut Desktop timeline and finishing guidance.\n\nChoose 2.5D diagrams, timelines, money-flow maps, balance-sheet layouts, formula builds and motion graphics when they improve understanding. Use charts only with sourced values, dates, units, jurisdiction and fair comparison scales. Assign exact labels, formulas, captions, caveats and numbers to controlled editor/Blender overlays unless generator text reliability is verified. Do not create illustrative returns or market values that could be mistaken for actual performance. The 2.5D director produces planning specifications only; it does not claim to generate media, run Blender or control CapCut.

## Scene card requirements
Each scene must include:
- scene ID and SRT cue IDs;
- start/end timecode and duration;
- narration reference;
- learning objective and viewer takeaway;
- visual metaphor/diagram/chart concept;
- source-backed figures, dates, units, and labels;
- on-screen text and disclaimer/qualification needs;
- motion, composition, and transition;
- asset status and creation task;
- creator decisions and approval state.\n- layer/object IDs, depth order and camera/parallax intent.\n- source IDs for all chart values, formulas and on-screen financial labels.\n- production method, asset-rights status and lower-cost fallback.

## Visual risk checks
Flag unsupported data, stale data presented as current, misleading axes or comparisons, unlabeled hypothetical values, implied guarantees, and visuals that turn education into personalized advice.

## Editing handoff
Prepare a CapCut Desktop scene/timeline plan with narration, captions, graphics, SFX, ambience, and music kept as separate logical layers, following `skills/shared/capcut-desktop-adapter/SKILL.md` for shared editing mechanics. Do not assume exact CapCut controls while the installed version remains unknown.

## Acceptance
- Every factual figure is source-backed and date-stamped where relevant.
- Hypothetical values are labelled.
- Every SRT cue maps to a scene or has an explained disposition.
- Audio sync is NOT VERIFIED unless actual audio is supplied and inspected.
- Creator approval is required before locking the scene blueprint.\n- Each chart has source IDs, dates, units, jurisdiction and a fair scale.\n- Hypothetical examples remain clearly labelled in narration and on-screen graphics.\n- The 2.5D shot card separates factual data from illustrative objects and metaphor.\n- Visuals do not imply guaranteed profit, low risk or universal suitability.

## Changelog
- 0.2.0 — Added Scene Intelligence and shared CapCut Desktop handoffs for source-backed finance education visuals.\n- 0.3.0 — Integrated the dedicated KANE DECODING 2.5D Visual Director and its shot-card contract.
