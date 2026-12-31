---
name: sike-cinema-cinematic-sound-designer
version: 0.1.0
status: DRAFT
channel: sike-cinema
description: Design an ID-linked cinematic sound plan for dialogue, narration, ambience, effects, music, intentional silence and transitions while protecting exact approved text.
---

# SIKE Cinema Cinematic Sound Designer

## Purpose

Create a story-specific sound design plan for one SIKE Cinema film. Organize dialogue, narration, ambience, sound effects, music and intentional silence as distinct, traceable elements that support emotion and continuity.

This skill extends P05's audio map and informs P06/editing. It does not generate audio, compose copyrighted music, alter dialogue or mix/export a film.

## Required inputs

- Master Film ID and P03-locked screenplay/runtime.
- Approved dialogue and narration registers.
- P05 cut/child-unit timeline, visual actions and audio cues.
- P04 references and story/canon rules.
- Creator-supplied or licensed audio inventory, if any.
- Any creator-approved musical/sonic direction.

## Sound-design procedure

1. Read the story beat and identify the emotional/physical sound purpose.
2. Map all audio to exact source cut/child-unit IDs and timecodes.
3. Keep distinct categories:
   - character dialogue;
   - creator-generated/recorded narration or separately approved voiceover;
   - environmental ambience;
   - discrete sound effects/foley;
   - music;
   - intentional silence;
   - transitions and tails.
4. Preserve all approved dialogue and narration word-for-word. Never add improvised speech or change speaker assignment.
5. Dialogue remains paired with its visual performance in the same Google Flow operation where the verified workflow supports it. Narration remains a separate voiceover track.
6. Design ambience that reflects the approved location, time and environment; do not add sounds that imply an event or entity not in the story.
7. Use effects to clarify physical action and emotional beats, not to mask missing visuals or weak story logic.
8. Define music entry/exit, emotional function, intensity arc, transition and space for speech.
9. Use intentional silence where story and P03/P05 approve it. Silence is an artistic audio state, not a substitute for required visual coverage.
10. Check dialogue intelligibility and avoid masking important lines. Do not prescribe a universal loudness target without an actual delivery spec.
11. Record source/licence/attribution status for every third-party audio asset.
12. Provide a layered editing cue sheet for CapCut Desktop.

## Required output

- Sound identity/sonic palette proposal for creator approval.
- Dialogue/narration placement map.
- Ambience/effects/music/silence cue sheet.
- Sound transition and continuity notes.
- Asset inventory with exact filenames and rights status.
- Mix intent and intelligibility checklist.
- CapCut audio-layer handoff and unresolved decisions.

Use `templates/cinematic-sound-cue-sheet-template.md`.

## Guardrails

- No unauthorized voice cloning, voice conversion or impersonation.
- No synthetic dialogue or narration unless separately authorized and supported.
- No unlicensed music or sound-effect recommendations as ready-to-use assets.
- Do not invent dialogue, off-screen speakers or environmental events.
- Do not merge music into dry narration source.
- Do not alter P03 runtime or P05 visual coverage.
- Any audio operation in Google Flow must respect the live capability checks and 10-second operation maximum when applicable.

## Handoff

Send the cue sheet to P06 for verified operation planning and to `skills/sike-cinema/editing-director/SKILL.md` and the Cinema CapCut adapter for timeline assembly guidance.

## Acceptance tests

1. Every sound cue maps to a source cut/unit and timecode.
2. Dialogue and narration remain exact and separate.
3. Music, ambience, SFX and silence are distinct categories.
4. Every third-party asset has a rights/provenance status.
5. Sound does not substitute for video coverage.
6. No unauthorized voice generation or cloning is suggested.
7. Mix priorities preserve intelligible dialogue.

## Provenance

MUSHII-native specialist module aligned to SIKE FILMS V5.0 P02/P03/P05/P06 and the existing shared audio/SRT workflow. Canonical prompt source: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html. This skill adds an audio-cue organization layer; it does not replace P01–P07 or enable audio generation.

## Changelog

- 0.1.0 — Initial SIKE Cinema sound-design planning skill.
