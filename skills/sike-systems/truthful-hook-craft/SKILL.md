---
name: sike-systems-truthful-hook-craft
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Develop compelling, accurate documentary openings and re-hooks whose promises are supported and paid off by the evidence.
---

# SIKE Systems Truthful Hook Craft

## Purpose

Create strong openings and re-hooks for SIKE Systems documentaries. A hook should make a viewer curious about a real mechanism, consequence or unanswered question while remaining faithful to the evidence and the actual video.

A hook is an editorial promise, not permission to exaggerate.

## Required inputs

- Approved or review-ready topic and documentary angle.
- Documentary outline and promise ledger.
- Evidence dossier and claim IDs supporting the opening.
- Intended video language, audience and format.
- Any opening style or length approved by the creator.

## Procedure

1. Identify the most interesting supportable tension: a hidden dependency, surprising mechanism, costly bottleneck, counterintuitive relationship, meaningful scale or gap between how a system appears and how it works.
2. Select an opening mechanism appropriate to the evidence: concrete question, verified contrast, consequence-first opening, system reveal, or a short scene built from real sourced details.
3. Draft five materially different hook options. Do not create five superficial rewrites of one sentence.
4. For each option, write:
   - exact proposed narration;
   - evidence IDs and source references supporting every factual premise;
   - the viewer question opened;
   - the payoff section/beat;
   - what the line might misleadingly imply;
   - a safer alternative if the evidence is qualified.
5. Choose the strongest option based on clarity, specificity, credibility, curiosity and payoff—not sensationalism.
6. Draft re-hooks at major section turns only where the viewer's understanding genuinely changes or a new question opens.
7. Check the complete opening against the script. Remove any promise the final video does not fulfill.

## SIKE Systems hook rules

- Start with the system, consequence or puzzle; avoid generic greetings and empty channel introductions.
- Prefer concrete, named, sourced details over vague superlatives.
- A surprising statistic must have a traceable source, correct unit, date, scope and comparison.
- Do not imply secrecy, conspiracy, collapse, deliberate manipulation, danger or imminent failure unless evidence supports the exact implication.
- Do not use “nobody knows,” “the truth,” “secret,” “impossible,” “controls the world,” “the most powerful” or similar claims as automatic drama.
- Do not imply that one company or government controls an entire system when control is shared or fragmented.
- Never invent a first-person experience, quote, eyewitness moment or dialogue.
- A question is not a loophole for asserting a false premise.
- No clickbait that the body of the documentary cannot pay off.

## Hook promise ledger

Every candidate must include:
- Promise ID.
- Exact wording.
- Factual premises and evidence IDs.
- Question raised.
- Planned payoff location.
- Required qualification.
- Risk of misunderstanding.
- Status: DRAFT, APPROVED, REJECTED or NEEDS_EVIDENCE.

## Output

Return five hook options, a recommended option with reasoning, re-hook placements, promise ledger and unresolved evidence needs. Do not silently replace the creator's previously approved hook.

## Handoff

Pass the approved hook and promise ledger to `skills/sike-systems/documentary-script-writer/SKILL.md`. Run another promise-payoff check after the full script and claim audit.

## Permissions

This skill may draft copy for creator review. It cannot change the selected topic, lock the script, publish, or claim performance outcomes. Creator approval is required for a hook to become final.

## Acceptance tests

1. Each factual premise has evidence or is clearly framed as a question/uncertainty.
2. A question does not conceal an unsupported accusation.
3. Every hook promise has a planned payoff.
4. The strongest option is specific without exaggeration.
5. Re-hooks add a real new question instead of repeating the title.
6. No predicted view or retention improvement is claimed.

## Provenance and adaptation

Adapted independently from `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/hook-craft/SKILL.md`, MIT. Material changes: constrained hooks to evidence-led infrastructure reporting, added factual-premise IDs and a promise/payoff ledger, and prohibited misleading geopolitical, ownership and failure implications. Original reference remains quarantined under `skills/external/creator-skills/`.

## Changelog

- 0.1.0 — Initial evidence-bound documentary hook workflow.
