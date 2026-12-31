---
name: sike-cinema-p02-forensic-script-audit
version: 0.1.0
status: DRAFT
channel: sike-cinema
prompt_stage: P02
canonical_prompt: V5.0
description: Run a complete forensic audit of the P01 screenplay, opening, dialogue, narration, continuity, runtime justification and production feasibility.
---

# SIKE Cinema P02 — Forensic Script Audit Adapter

## Purpose

Orchestrate the original P02 V5.0 Forensic Script Audit. Check the complete P01 screenplay, not a sample, and prepare traceable corrections for creator approval.

P02 audits and recommends. It does not rewrite the screenplay without permission, lock runtime, or approve production.

## Canonical source

- SIKE FILMS prompt library: https://github.com/Kane-Hub-Dev/simulating-what-if-ideas/blob/main/sike-prompts/index.html
- Source repository commit inspected: `91d218e6ffeb6c6669684655e9a7f174965cbead`
- Canonical stage: PROMPT 02 — FORENSIC SCRIPT AUDIT, V5.0.

## Required inputs

- Master Film ID and creator-selected idea/canon.
- Complete P01 screenplay and runtime map.
- P01 dialogue and narration registers.
- Creator-approved amendments and concerns.
- Exact artifact version and approval provenance.

Use only the current Master Film ID. Never pull in another film's canon, asset or records.

## Audit procedure

### 1. Freeze and verify

Record the exact P01 version, project ID, audit date, timecode format and supplied artifact coverage. Do not modify the source while auditing.

### 2. Story and runtime audit

Evaluate:
- originality and fidelity to selected canon;
- causal logic, character motivation and consequences;
- character transformation and relationship development;
- world/creature/technology rules;
- scene progression, middle engagement, pacing and resolution;
- geography, identity, state/wardrobe and prop custody;
- filmable action and solo-creator feasibility.

The proposed finished runtime must be at least 20:00, with no fixed maximum, and must be justified by story substance. A duration threshold alone does not prove story quality. Identify padding or underdeveloped sections.

### 3. Dedicated first-90-second audit

Inspect exact opening timecodes for immediate impact, clarity, curiosity, emotional investment, escalation, story relevance, payoff and visual feasibility. Identify weak moments by exact timecode and propose the smallest story-faithful correction.

### 4. Separate dialogue and narration audit

Dialogue: inspect every ID, exact wording, speaker, turn order, timecode, motivation, delivery and natural speaking duration. Never silently paraphrase, shorten, add, delete or reassign dialogue.

Narration: inspect IDs, exact words, timing, delivery, associated visual cut and whether it adds information beyond dialogue/visuals. Identify repetition, exposition and masking of intentional silence. Keep narration separate from character dialogue.

### 5. Audio and visual coverage audit

Keep ambience, effects, music, dialogue, narration and intentional silence distinct. Audio never substitutes for video. Audit the planned whole runtime for gaps and unsupported still-image/audio-only substitutes. Preserve the V5.0 maximum 10-second limit per Google Flow generation operation as a later production constraint, not a film runtime limit.

### 6. Correction control

For each issue, record:
- exact ID/timecode and source wording;
- problem and why it matters;
- smallest proposed correction;
- downstream artifacts affected;
- state: MECHANICAL, PROPOSED, CREATOR_APPROVED, REJECTED or DEFERRED.

Do not apply a substantive change merely because the audit found it.

## Required P02 outputs

1. Verdict: ready for creator approval, mechanical correction required, or blocked on creator decision.
2. Runtime justification and weak/overlong/underdeveloped section report.
3. First-90-second findings by exact timecode.
4. Complete story/continuity/production feasibility audit.
5. Dialogue integrity report.
6. Narration integrity report.
7. Audio and visual coverage report.
8. Correction/change ledger.
9. Creator decisions and unresolved blockers.
10. Handoff to P03.

## P02 authority boundary

P02 cannot lock runtime, final wording, story or assets. It cannot treat its recommendations as approval. Preserve the source draft and give the creator control of every amendment.

## Handoff

Pass the complete audited draft, approved corrections only, runtime justification/map, exact registers, opening findings and unresolved decisions to `skills/sike-cinema/p03-final-master-lock/SKILL.md`.

## Acceptance tests

1. The complete screenplay is audited, not a short sample.
2. First 90 seconds receive a separate timecoded review.
3. Every spoken line retains exact ID, wording and speaker assignment.
4. A recommendation is not applied without creator approval.
5. A minimum of 20 minutes is checked but no maximum is invented.
6. Audio is never counted as video coverage.
7. P02 never labels the screenplay locked.

## Changelog

- 0.1.0 — Initial P02 V5.0 forensic audit adapter.
