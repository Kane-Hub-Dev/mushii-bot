---
name: sike-systems-srt-scene-adapter
version: 0.2.0
status: DRAFT
channel: sike-systems
---

# SIKE Systems SRT Scene Adapter

## Purpose
Apply the shared MUSHII SRT-to-Scene Director to SIKE Systems' evidence-led infrastructure documentaries. This adapter is channel-specific and does not import SIKE Cinema fiction canon or KANE DECODING finance framing.

## Required inputs
- channel_id = sike-systems
- project_id and approved script version
- creator-returned SRT from Gemini Flash TTS or the creator's chosen narration workflow
- project evidence dossier and source register
- verified media inventory, if available
- delivery target and visual identity rules, if approved

The creator—not MUSHII—runs Gemini Flash TTS and returns the SRT. MUSHII does not generate narration audio.

## Scene construction rules
1. Use the SRT cue timing as the initial narration timing reference.
2. Group cues around a clear documentary idea: system, location, process, ownership, cost, bottleneck, consequence, or transition.
3. Give each scene one primary viewer question or takeaway.
4. Make the visual prove, explain, locate, compare, or clarify the narration.
5. Prefer a sequence of evidence visuals: verified establishing context, process or infrastructure detail, sourced map/diagram, and consequence or comparison where relevant.
6. Keep conceptual animation visibly distinguishable from real documentary footage.
7. Never infer a specific facility, vessel, company, route, owner, capacity, date, or operating condition from generic stock footage.
8. If footage cannot prove a claim, use a sourced diagram or clearly labelled illustration instead.
9. Keep all numbers, labels, map routes, dates, company names, and ownership relationships traceable to the project's evidence dossier.
10. Preserve the approved narration wording. Report SRT/script differences for creator review.

## Scene Intelligence and visual production handoff
After cue mapping, invoke `skills/shared/scene-intelligence-engine/SKILL.md` and then `skills/shared/visual-production-director/SKILL.md`. Select real footage or verified stills for proof; maps, diagrams, process animation, and Blender for exact geography/mechanisms; data graphics only for sourced figures; and AI visuals only for clearly illustrative atmosphere or non-evidentiary concepts. A generated or stock visual must never be represented as a verified named port, vessel, cable, facility, route, company, or event without evidence. Every shot prompt must state what the image can establish and what it must not imply.

## Scene card requirements
Each scene must include:
- scene ID and SRT cue IDs;
- start/end timecode and duration;
- exact narration reference;
- viewer question/takeaway;
- factual claim(s) that need visual support;
- evidence IDs and source links;
- proposed footage/diagram/map/animation;
- what the visual must and must not imply;
- on-screen labels and their evidence source;
- asset status and sourcing/generation task;
- transition and sound-design intent;
- creator decision and approval state.

## Visual risk checks
Flag:
- stock footage presented as the exact named asset/location;
- illustrative maps that look operationally authoritative;
- unsourced figures or labels;
- footage whose date or context is unclear;
- causal or ownership implications not supported by sources;
- dramatic visuals that overstate risk, scale, or certainty.

## Editing handoff
Create a CapCut Desktop timeline plan using scene windows derived from SRT cues. Keep narration, music, ambience, SFX, graphics, and captions on separate logical layers. Exact UI steps remain version-dependent and must be verified against the creator's current screen.

## Acceptance
- Every factual visual claim has a source/evidence reference or is labelled conceptual.
- Every SRT cue maps to a scene or has an explained disposition.
- No unsupported visual implication is introduced.
- Actual audio sync is NOT VERIFIED unless audio was supplied and inspected.
- The creator approves the scene blueprint before it is treated as locked.

## Changelog
- 0.2.0 — Added Scene Intelligence and shared CapCut Desktop handoffs for evidence-led SIKE Systems editing.
