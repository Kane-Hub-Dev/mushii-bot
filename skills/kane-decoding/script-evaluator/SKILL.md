---
name: kane-decoding-script-evaluator
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Evaluate finance education scripts for learning clarity, numerical integrity, balance, ethical framing and visual explainability.
---

# KANE DECODING Script Evaluator

## Purpose

Review a complete KANE DECODING script and diagnose whether it teaches the intended concept clearly, treats financial risks fairly and stays within its evidence. This skill recommends revisions; it does not silently rewrite, approve or publish the script.

## Required inputs

- Exact script version.
- Approved learning outline and promise/payoff notes.
- Matching financial research dossier.
- Financial claim audit or an explicit reason it has not yet run.
- Audience level, jurisdiction, language and format.
- Approved visual plan, if available.

If the claim audit is missing or stale, factual readiness cannot be marked ready.

## Evaluation dimensions

Assess each dimension as STRONG, ADEQUATE, NEEDS_WORK, BLOCKED or NOT_ASSESSED:

1. Learning promise — clear, specific and fulfilled.
2. Concept accuracy — definitions and mechanisms are explained correctly.
3. Numerical integrity — figures, units, dates, assumptions and calculations are traceable.
4. Risk and balance — costs, fees, uncertainty and material downside are not hidden.
5. Accessibility — jargon, math and examples are understandable to the intended viewer.
6. Learning progression — sections build understanding without repetition or unexplained jumps.
7. Neutrality — no hidden product promotion, pressure or individualized advice.
8. Speakability — spoken narration flows naturally and preserves precise meaning.
9. Visual explainability — a viewer can understand the idea from the proposed diagram/chart/2.5D treatment.
10. Ending — the original question is answered without a guaranteed outcome or generic motivational claim.

A 1–5 score may be used as a diagnostic when the source permits. Do not let an average score hide a financial-accuracy blocker.

## Review procedure

1. Confirm that outline, script, dossier and claim-audit versions match.
2. Read the entire script as narration.
3. Trace the key statements and numbers to the claim ledger.
4. Check whether any caveat necessary to understand the result is missing.
5. Recalculate a sample of important derived figures from their registered assumptions.
6. Find jargon, repeated definitions, examples that conceal assumptions and paragraphs that teach too many concepts at once.
7. Check for advice-like language, guarantees, pressure or product promotion.
8. Assess whether the planned visuals can accurately explain the concept and data.
9. Return a prioritized revision queue with exact section/paragraph references.
10. Provide example replacement lines only as proposals. Do not change the source file.

## Required output

- Script/version and review coverage.
- Evaluation summary with status and evidence.
- Strongest teaching moments.
- Highest-risk factual/ethical issues.
- Clarity, structure and speakability revisions.
- Visual opportunities and limitations.
- Prioritized revision queue: BLOCKER, HIGH, MEDIUM, OPTIONAL.
- Overall readiness: BLOCKED, REVISION_REQUIRED or READY_FOR_CREATOR_REVIEW.
- Explicit statement that this is not a forecast of views, retention, revenue or financial outcomes.

## Failure handling

- Missing claim audit: factual readiness BLOCKED.
- Stale data or rules: require refresh.
- Missing jurisdiction: mark jurisdiction-dependent statements NOT_ASSESSED or BLOCKED.
- No source for a material calculation: return to research.
- Partial script: report only partial coverage.
- No audio supplied: assess written speakability, not actual vocal delivery.

## Approval and safety

The creator decides which recommendations to accept. Accepted factual changes must return to Financial Claim Audit. No change to a locked section without explicit reopening. No publication, financial product endorsement or personalized advice.

## Acceptance tests

1. No script passes factual readiness with an unresolved central number or claim.
2. A high average score cannot override a blocker.
3. Hypothetical examples are clearly identified.
4. No individualized buy/sell or allocation recommendation is introduced.
5. Evaluation cites exact script locations.
6. Suggested edits remain proposals until creator approval.
7. No audience-performance forecast is created.

## Provenance and adaptation

Adapted independently from `sb-dev/narrative-production-skills`, pinned commit `3215a7d89556b770ac3f88e93e6fd46804c5c791`, `skills/narrative-evaluate/SKILL.md`, MIT, and informed by the quarantined GitHub `agentic-eval` reference. Material changes: evaluation dimensions are finance-education-specific, including calculations, uncertainty, neutrality, audience comprehension and chart integrity. No upstream runtime/evaluation framework is activated.

## Changelog

- 0.1.0 — Initial KANE DECODING script evaluation workflow.
