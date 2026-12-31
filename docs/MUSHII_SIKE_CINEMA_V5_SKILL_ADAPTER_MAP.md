
# SIKE CINEMA V5.0 native skill and prompt map — 2026-12-31

SIKE CINEMA's canonical production system remains the creator-maintained seven-prompt V5.0 library. MUSHII's native SKILL.md files are orchestration adapters and specialist support modules; they do not replace or modify the original prompts.

Canonical prompt source:
- https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source tree commit inspected: `91d218e6ffeb6c6669684655e9a7f174965cbead`.

| Canonical stage | Original V5.0 prompt | MUSHII adapter |
|---|---|---|
| P01 | Master Screenplay Architect | `skills/sike-cinema/p01-screenplay-architect/SKILL.md` |
| P02 | Forensic Script Audit | `skills/sike-cinema/p02-forensic-script-audit/SKILL.md` |
| P03 | Final Master Script Lock | `skills/sike-cinema/p03-final-master-lock/SKILL.md` |
| P04 | Master Reference Sheet Architect | `skills/sike-cinema/p04-reference-sheet-architect/SKILL.md` |
| P05 | Film Director & Continuity Blueprint | `skills/sike-cinema/p05-film-director-continuity/SKILL.md` |
| P06 | Independent Video, Audio & Voice-Lock Prompt Engineer | `skills/sike-cinema/p06-google-flow-prompt-engineer/SKILL.md` |
| P07 | Packaging & YouTube Release Master | `skills/sike-cinema/p07-packaging-release-master/SKILL.md` |

## Critical V5.0 invariants carried into MUSHII

- Feature runtime: at least 20:00, with no fixed maximum. Runtime must be justified by story, not padded.
- The first 90 seconds must be story-specific, meaningful, visually/ emotionally compelling and paid off by the full film.
- P01 proposes runtime; P02 audits; only creator-approved P03 locks the exact runtime for P04–P07.
- P04–P07 preserve P03's story, exact runtime, cut IDs, timecodes, dialogue, narration, identities and approved amendments.
- P05 plans continuous full-film visual coverage. Google Flow child-generation operations are each no longer than 10 seconds; this is not a scene or film runtime limit.
- P06 must verify the creator's actual Google Flow account/model/region/options before giving executable feature-specific steps.
- Character dialogue must be generated in the same operation as the matching speaker's visual performance where the verified workflow supports it. Do not invent combined-generation support; stop if unavailable.
- Narration remains a separate voiceover track. The creator independently uses Gemini Flash TTS or another chosen recording/TTS workflow and returns the SRT to MUSHII. MUSHII does not assume it generated narration audio.
- Ambient sound, effects, music, dialogue, narration and intentional silence remain separately tracked. Audio never substitutes for video coverage.
- P07 packaging must match the actual creator-approved final film, runtime and opening promise.

## Additional MUSHII Cinema skills

Project/canon:
- `skills/sike-cinema/project-canon-manager/SKILL.md` — fresh Master Film ID, selected-idea provenance, project isolation and approved amendment control.
- `skills/sike-cinema/project-canon-manager/templates/film-canon-record-template.md`.

Continuity and character intelligence:
- `skills/sike-cinema/character-continuity-intelligence/SKILL.md` — approved character/creature states, knowledge, wardrobe, injuries, screen geography and prop custody.
- `skills/sike-cinema/character-continuity-intelligence/templates/character-state-ledger-template.md`.

Cinematic specialist layers:
- `skills/sike-cinema/cinematography-director/SKILL.md` — shot size, framing, camera, lens-look, lighting and visual transitions.
- `skills/sike-cinema/cinematography-director/templates/cinematography-shot-card-template.md`.
- `skills/sike-cinema/cinematic-motion-director/SKILL.md` — action blocking, character/creature movement, physical interactions and motion continuity.
- `skills/sike-cinema/cinematic-sound-designer/SKILL.md` — dialogue, narration, ambience, SFX, music and silence.
- `skills/sike-cinema/cinematic-sound-designer/templates/cinematic-sound-cue-sheet-template.md`.
- `skills/sike-cinema/p05-film-director-continuity/templates/child-generation-unit-manifest-template.md`.

## MUSHII P08 editing extension

- `skills/sike-cinema/editing-director/SKILL.md` — P08 internal editing director (MUSHII extension, not part of the original seven prompts).
- `skills/sike-cinema/capcut-desktop-adapter/SKILL.md` — Cinema-specific CapCut Desktop adapter.
- `skills/shared/voiceover-srt-director/SKILL.md` — creator-recorded voice-over/SRT discrepancy workflow.
- `skills/shared/srt-to-scene-director/SKILL.md` — validates SRT and maps cues to scenes.
- `skills/shared/scene-intelligence-engine/SKILL.md` and `skills/shared/visual-production-director/SKILL.md` — visual reasoning and section-level production orchestration.

The practical order is P01 → P02 → P03 → P04 → P05 → P06 → P08 editing → P07 packaging. P07 is completed from the actual finished cut; it cannot change locked film content to fit packaging.

All native Cinema skills and templates remain DRAFT instruction files. No Google Flow execution, media generation, CapCut automation, upload or publication is enabled by their presence.
