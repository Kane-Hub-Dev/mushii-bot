---
name: sike-cinema-p03-final-master-lock
version: 0.1.0
status: DRAFT
channel: sike-cinema
prompt_stage: P03
canonical_prompt: V5.0
description: Govern the final screenplay reconciliation and creator-approved exact runtime lock for P04–P07.
---

# SIKE Cinema P03 — Final Master Script Lock Adapter

## Purpose

Orchestrate the original P03 V5.0 Final Master Script Lock. Reconcile the creator-approved screenplay and P02 audit into one definitive master. P03 is the only authority that may lock the exact final runtime and source script used by P04–P07.

## Canonical source

- SIKE FILMS prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source repository commit inspected: `91d218e6ffeb6c6669684655e9a7f174965cbead`
- Canonical stage: PROMPT 03 — FINAL MASTER SCRIPT LOCK, V5.0.

## Required inputs

- Master Film ID and selected idea/canon record.
- Creator-approved P01 screenplay/amendments.
- P02 audit and creator-approved corrections.
- Approved dialogue register and narration register.
- Complete time map and audio/silence plan.

Any material unresolved conflict blocks lock.

## Lock procedure

1. Freeze and identify exact source versions and approved amendments.
2. Reconcile every scene, sequence, editorial cut, dialogue, narration, sound cue and final frame against one exact runtime.
3. Confirm final runtime is at least 20:00 and has no fixed maximum. Do not force 20 minutes; do not impose a 25/30/40/45/60-minute cap.
4. Preserve story, opening 90 seconds, cut IDs, timecodes, exact dialogue/narration wording, speaker assignments, identities, audio cues and intentional silence.
5. Build a continuous timeline from 00:00:00 to the exact final frame.
6. Verify the approved coverage map accounts for the complete film timeline. No audio-only interval, missing visual interval, still-image substitute or unintended black gap may be treated as complete coverage.
7. Preserve the 10-second maximum as a per-operation Google Flow rule for downstream production; this is not a scene, cut or film runtime limit.
8. Produce the definitive screenplay, runtime manifest, dialogue register, narration register, audio/silence map, continuity manifest, coverage map and amendment ledger.
9. Present the exact master version and runtime to the creator for explicit lock approval.
10. Only after explicit creator approval mark the record P03_LOCKED and hand off to P04.

## P03 lock authority

- P01 estimates runtime.
- P02 audits the draft and recommends corrections.
- **Only creator-approved P03 locks the exact runtime and master.**
- P04, P05, P06 and P07 must preserve that exact runtime, story, IDs, wording and timecodes.
- Later changes require a numbered creator-approved amendment and downstream revalidation.
- P03 may not lock if material audit issues, missing source registers or unreconciled timings remain.

## Required outputs

- Definitive master screenplay.
- Exact runtime and full cut/sequence manifest.
- Separate dialogue master register.
- Separate narration master register.
- Audio and silence map.
- Continuous-coverage verification map.
- Essential continuity manifest.
- Amendment/reconciliation ledger.
- Creator lock approval record and exact downstream handoff versions.

## Handoff

Pass the creator-approved P03 master, exact runtime, continuity manifest, cut/timecode map and amendment register to:
- `skills/sike-cinema/p04-reference-sheet-architect/SKILL.md`
- `skills/sike-cinema/p05-film-director-continuity/SKILL.md`

Do not begin P04–P07 as locked production tasks without P03 approval.

## Acceptance tests

1. P03 runtime is >=20:00 and no fixed maximum is introduced.
2. Runtime and full timeline reconcile exactly.
3. Exact dialogue/narration and all source IDs are preserved.
4. P03 approval is explicit and recorded.
5. No material unresolved audit blocker is silently ignored.
6. P04–P07 inherit the exact same runtime.
7. A downstream change triggers a numbered amendment and revalidation.

## Changelog

- 0.1.0 — Initial P03 V5.0 master-lock governance adapter.
