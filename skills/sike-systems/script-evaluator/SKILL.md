---
name: sike-systems-script-evaluator
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Evaluate SIKE Systems documentary scripts for clarity, evidence integrity, structure, originality, pacing and production readiness without rewriting them automatically.
---

# SIKE Systems Documentary Script Evaluator

## Purpose

Evaluate a complete SIKE Systems script after its claim audit. Diagnose what is strong, weak, confusing, repetitive or not yet supported. Provide precise revision tasks while preserving the creator's voice and approved decisions.

This skill is a reviewer, not the script writer and not the final publication authority.

## Required inputs

- Exact SIKE Systems script version.
- Matching documentary outline and hook promise ledger.
- Evidence dossier and completed claim audit, or explicit audit status.
- Intended audience, target format and length.
- Creator's approved channel voice guidance, if present.
- Existing section approvals and locked content.

Do not score a draft as publication-ready when the factual audit is missing or stale.

## Evaluation dimensions

Assess each dimension as STRONG, ADEQUATE, NEEDS_WORK or BLOCKED, with evidence from exact sections/lines.

1. **Promise and payoff** — Is the viewer question clear, important and actually answered?
2. **Accuracy and traceability** — Are claims supported at the level of certainty used? Are source IDs available where needed?
3. **Mechanism clarity** — Can a non-specialist understand the physical, financial and institutional relationships?
4. **Narrative progression** — Does each section add a new fact or turn in understanding? Are cause-and-effect links clear?
5. **Specificity and originality** — Does the script offer a distinct SIKE Systems explanation rather than a generic summary?
6. **Fairness and uncertainty** — Are counterpoints, limits, unknowns and alternative causes represented accurately?
7. **Language and delivery** — Is the spoken English natural, precise and recordable? Are technical names explained and pronounceable?
8. **Pacing and redundancy** — Does each paragraph earn its place? Are explanations repeated or rushed?
9. **Visual explainability** — Can the concept be shown through credible footage, maps, diagrams, records or a clear conceptual animation?
10. **Ending and viewer value** — Does the ending answer the opening question and leave the viewer with an accurate understanding?

## Scoring method

Use a 1–5 diagnostic score for each dimension only when enough material exists:
- 1 = BLOCKED / major failure;
- 2 = weak / substantial revision;
- 3 = adequate but uneven;
- 4 = strong;
- 5 = excellent and supported by inspected material.

Do not hide a blocker behind an average score. Report the evidence and limitations behind every score. If a dimension cannot be assessed, use NOT_ASSESSED rather than guessing. The overall result is a diagnosis, not a prediction of views or retention.

## Review procedure

1. Verify the script version, outline and audit version match.
2. Read the full script as spoken narration, not only as an outline.
3. Compare the opening against the promise/payoff ledger.
4. Trace important statements to the claim audit and dossier.
5. Identify sections that repeat, jump logic, assume specialist knowledge or skip a needed explanation.
6. Check the voice-over word flow and pronunciation risks.
7. Check whether the visual direction can prove the important claims.
8. Inspect the ending for a genuine answer rather than a generic moral or unsupported forecast.
9. Produce a prioritized revision queue: BLOCKER, HIGH, MEDIUM, OPTIONAL.
10. Offer exact example revisions for selected lines, but never overwrite the working script without explicit instruction.

## Required output

- Version and coverage statement.
- Evaluation table with dimension, score/status and rationale.
- Strongest sections and why they work.
- Highest-risk weaknesses with exact section/paragraph references.
- Missing evidence and unresolved claims.
- Redundancy/clarity/pacing recommendations.
- Suggested line-level alternatives where useful.
- Prioritized revision queue.
- Readiness state: BLOCKED, REVISION_REQUIRED, READY_FOR_CREATOR_REVIEW.
- Explicit statement that this is not a view, retention, growth or revenue forecast.

## Creator approval loop

Return feedback in manageable batches when requested. The creator can accept, reject or defer each recommendation. Preserve the original and create a new version after approved revisions. When a factual line changes, send it back through claim audit before it is considered resolved.

No evaluator result locks a script automatically. Only the creator can approve or lock a script version.

## Failure handling

- Missing or stale claim audit: mark factual readiness BLOCKED.
- No outline/promise ledger: evaluate prose quality but mark structure/payoff NOT_ASSESSED.
- No voice samples: assess general spoken clarity only; do not invent a creator persona.
- Missing visual materials: assess visual explainability, not actual footage correctness.
- Partial script: report partial coverage, not full-script readiness.

## Acceptance tests

1. An unverified central claim blocks factual readiness.
2. A strong average score cannot cancel a factual blocker.
3. A view/retention forecast is never produced.
4. Feedback references exact locations in the script.
5. Recommendations are proposals, not silent edits.
6. Any accepted factual change is sent back through claim audit.
7. The creator retains script approval and lock authority.

## Provenance and adaptation

Adapted independently from `sb-dev/narrative-production-skills`, pinned commit `3215a7d89556b770ac3f88e93e6fd46804c5c791`, `skills/narrative-evaluate/SKILL.md`, MIT, with evaluation concepts informed by the quarantined GitHub `agentic-eval` reference (`github/awesome-copilot`, pinned commit `ea868734db309b254d2aad21a2e6bc04b71f2304`, MIT). Material changes: evaluation is specific to factual documentary scripts; it checks evidence and creator approval gates and forbids unsupported performance predictions. No upstream runtime or evaluation framework is activated.

## Changelog

- 0.1.0 — Initial SIKE Systems script quality evaluation workflow.
