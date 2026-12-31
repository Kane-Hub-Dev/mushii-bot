---
name: sike-cinema-p01-screenplay-architect
version: 0.1.0
status: DRAFT
channel: sike-cinema
prompt_stage: P01
canonical_prompt: V5.0
description: Orchestrate the creator's original P01 Master Screenplay Architect prompt and validate its required screenplay outputs without replacing the prompt.
---

# SIKE Cinema P01 — Master Screenplay Architect Adapter

## Purpose

Guide the creator through the original P01 V5.0 Master Screenplay Architect stage. This adapter turns P01 into a consistent MUSHII activity with clear inputs, output records, validation and handoff.

**The canonical P01 prompt remains unchanged.** This SKILL.md does not replace its creative instructions or silently alter its requirements.

## Canonical source

- SIKE FILMS prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source repository commit inspected: `91d218e6ffeb6c6669684655e9a7f174965cbead`
- Canonical stage: PROMPT 01 — MASTER SCREENPLAY ARCHITECT, V5.0.
- P01 creates the complete screenplay draft; it does not lock final runtime.

## Required inputs

- Fresh Master Film ID.
- Creator-selected idea and its canon record.
- Creator notes and constraints.
- Approved subtitle/language requirements, if any.
- Project-isolated context from `skills/sike-cinema/project-canon-manager/SKILL.md`.

Do not choose an idea from the vault or reuse a prior film. If the selected idea/essential canon is missing or contradictory, ask one focused question before drafting.

## P01 orchestration

1. Verify active Master Film ID and creator-selected idea.
2. Load only that film's approved canon and creator constraints.
3. Present the original P01 prompt, preserving its text and version. Do not rewrite the canonical prompt into an allegedly improved one.
4. Produce the full screenplay draft with meaningful story development and exact timecodes.
5. Enforce the P01 feature standard: proposed finished runtime must be at least 20:00, with no fixed maximum. The length must be earned by story; do not pad or impose a cap.
6. Require a distinctive, story-specific first 90 seconds with meaningful visual and emotional progression, not a detached trailer or generic formula.
7. Keep dialogue and narration in separate registers with stable IDs and exact words. Keep ambient sound, effects, music and intentional silence distinct.
8. Record character/world/creature/technology rules and the canon created by the selected idea without inventing unsupported details.
9. Keep screenplay, dialogue register, narration register, opening architecture, runtime proposal, audio plan and canon record under the same project version.
10. Mark everything DRAFT until the creator reviews it. Do not label P01 output approved or locked automatically.

## Required P01 outputs

- Complete screenplay draft.
- Proposed runtime estimate and full time map.
- Story/sequence/cut IDs and exact timecodes.
- Dedicated first-90-second opening architecture.
- Separate dialogue register with IDs, speakers and timecodes.
- Separate narration register with IDs and timecodes.
- Separate sound/ambience/music/silence cues.
- Project canon record and open decisions.
- P02 audit handoff package.

## Validation checklist

- Runtime proposal is at least 20:00 and has no artificial maximum.
- Every section advances the story; no filler added to reach a duration.
- First 90 seconds belong to this specific story.
- Every spoken line is assigned to the correct register.
- Dialogue and narration are not conflated.
- All timecodes are ordered and use an unambiguous format.
- Every story-critical identity/rule is grounded in the selected idea or explicitly creator-approved.
- No other film's story, ID, assets or continuity are imported.

## Creator review

Present the draft and list decisions requiring the creator's attention. Creator approval is needed before a screenplay proceeds as an approved P01 artifact. P01 itself does not lock final runtime; that authority belongs only to P03.

## Handoff

Pass the complete P01 draft, registers, time map, canon and concerns to `skills/sike-cinema/p02-forensic-script-audit/SKILL.md`.

## Acceptance tests

1. Missing Master Film ID is not silently invented.
2. Missing selected idea is not chosen automatically.
3. A 19:59 runtime proposal is flagged for creator revision; no fixed upper cap is introduced.
4. First 90 seconds are evaluated as story-specific, not generic.
5. Dialogue and narration remain separate and exact.
6. P01 output is never labelled locked.
7. Cross-film material is not reused.

## Changelog

- 0.1.0 — Initial P01 V5.0 orchestration and validation adapter.
