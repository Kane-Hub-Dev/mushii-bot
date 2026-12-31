---
name: sike-cinema-p05-film-director-continuity
version: 0.1.0
status: DRAFT
channel: sike-cinema
prompt_stage: P05
canonical_prompt: V5.0
description: Build an exact-timecode directing and continuity blueprint for the whole P03-locked feature, including complete visual coverage and linked generation units.
---

# SIKE Cinema P05 — Film Director & Continuity Blueprint Adapter

## Purpose

Orchestrate the original P05 V5.0 Film Director & Continuity Blueprint. Translate the exact P03 master and approved P04 references into a production-ready visual, sound, coverage and continuity plan.

## Canonical source

- SIKE FILMS prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source repository commit inspected: `91d218e6ffeb6c6669684655e9a7f174965cbead`
- Canonical stage: PROMPT 05 — FILM DIRECTOR & CONTINUITY BLUEPRINT, V5.0.

## Required inputs

- Master Film ID and creator-approved P03 master/exact runtime.
- Approved dialogue and narration registers.
- P04 approved reference index with real asset statuses.
- Creator workflow constraints.
- Any approved P03 amendments.

## Hard invariants

- P03 controls story, runtime, opening, source cuts, dialogue, narration, identities and timecodes.
- No silent edits, omissions, additions or time reinterpretation.
- Exact final runtime is at least 20:00 and has no fixed maximum.
- Every second of the complete timeline must be represented by continuous generated-video coverage in the plan.
- Every Google Flow generation operation is at most 10 seconds. This is a per-operation maximum only; it is not a cut/scene/film runtime limit.
- Child-unit boundaries must meet exactly, with no uncovered gaps or unintended overlap.
- Audio never substitutes for video coverage.
- Dialogue must be generated with matching speaker visual performance in the same Google Flow operation, where the verified tool supports the required combined operation. If unsupported, stop and report the blocker; do not create a silent-first workaround.
- Narration remains a separate voiceover track with exact approved words and IDs.
- Ambient sound, effects, music, dialogue, narration and intentional silence remain distinct.

## Blueprint procedure

### 1. P03 runtime checksum

Record Master Film ID, exact P03 runtime, version, checksum/reference, amendment version, start and final timecodes. Reject mismatched master versions.

### 2. First-90-second director map

Create dedicated exact-timecode coverage for 00:00:00–00:01:30. Record viewer clarity, visual impact, story question, emotion, escalation, reveal/payoff, sound, references, transition and continuity inheritance for every cut/unit.

### 3. Cut and child-unit decomposition

Preserve every source editorial cut. For each cut longer than 10 seconds, design linked child-generation units no longer than 10 seconds each. Use IDs that preserve parent cut and sequence relationships. Boundaries must be contiguous and exact. Do not determine a fixed operation count by dividing total runtime alone; derive it from cut durations, story needs and dialogue turns.

### 4. Dialogue and narration mapping

Dialogue-bearing units must record the exact words, dialogue ID, speaker identity, turn order, visual performance and same-operation requirement. Keep speaker turns separately where practical. If a line needs splitting, use natural phrase boundaries and preserve every word and intended meaning. Never rush or rewrite.

Narration units must identify exact narration IDs, words, timecodes, associated visual units and separate voiceover placement. Do not include narration as extra character dialogue.

### 5. Continuity ledger

For each cut/child unit record:
- character/creature identity and state;
- wardrobe and visible distinguishing details;
- location/environment, time and weather;
- prop custody and exact state;
- screen geography, direction and eyelines;
- shot size, camera angle/movement, lens/look and composition;
- lighting, color, background and foreground;
- action start/end state;
- references and asset status;
- sound cues, transition and next-unit inheritance.

### 6. Coverage and batch planning

Produce a complete interval ledger from 00:00:00 to the exact P03 final runtime. Group work into manageable dependency-based batches without arbitrary quotas. Plan cost-conscious reference reuse, representative checks and review before retries. Do not claim generation has occurred.

### 7. Production feasibility

Record required Google Flow features, operation duration, account/region/model verification needs and any unsupported capability. If the 10-second maximum and continuous video coverage cannot both be met, mark BLOCKED and request creator direction before production.

## Required outputs

- P03 runtime checksum.
- First-90-second directing map.
- Complete cut/child-generation-unit table.
- Full continuous coverage ledger.
- Dialogue and narration operation maps.
- Character/environment/prop continuity ledger.
- Cinematography and sound handoffs.
- Batch plan and dependency map.
- Risk, unknown capability and creator decision log.
- P06 prompt-engineering handoff.

## Handoff

Pass the approved P03 master, P04 reference index and P05 unit/coverage/continuity blueprint to:
- `skills/sike-cinema/cinematography-director/SKILL.md`
- `skills/sike-cinema/cinematic-sound-designer/SKILL.md`
- `skills/sike-cinema/character-continuity-intelligence/SKILL.md`
- `skills/sike-cinema/p06-google-flow-prompt-engineer/SKILL.md`

Specialist modules may enrich the plan but cannot override P03 or silently alter P05 IDs/timecodes.

## Acceptance tests

1. Every source cut is represented.
2. All generation units are <=10 seconds.
3. Adjacent unit boundaries are contiguous from start to exact final runtime.
4. Dialogue operation preserves the same-operation visual-performance rule.
5. Narration is separate from character dialogue.
6. Every unit inherits a traceable continuity state.
7. No visual interval is substituted with audio or a still.
8. Unknown live-account capability blocks execution claims.

## Changelog

- 0.1.0 — Initial P05 V5.0 directing, coverage and continuity adapter.
