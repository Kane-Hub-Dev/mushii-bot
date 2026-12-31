---
name: kane-decoding-concept-explainer-architect
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Turn a sourced finance topic into a progressive learning outline with plain-language mechanisms, examples, trade-offs and a clear educational payoff.
---

# KANE DECODING Concept Explainer Architect

## Purpose

Design the teaching structure for one KANE DECODING video. Help viewers move from a familiar question to an accurate understanding of the financial mechanism and its consequences.

This skill owns the learning sequence and outline. It does not write final narration or give viewers personalized financial recommendations.

## Required inputs

- KANE DECODING channel/project identity.
- Creator-approved topic and learning objective.
- Financial research dossier with source, figure and calculation IDs.
- Intended viewer knowledge level, if known.
- Target format/length, if known.
- Creator-approved scope and exclusions.

Do not fill evidence gaps with fictional market data or a convenient but false example.

## Learning-design procedure

### 1. Define the viewer's starting model

State what a viewer may already know, what they may misunderstand and what the lesson will clarify. If this is based on a hypothesis rather than research or creator input, label it as such.

### 2. Write the learning promise

Complete:
- By the end, the viewer should be able to explain…
- The mechanism that makes this happen is…
- The important limitation or trade-off is…
- This video does not attempt to decide…

Avoid promises of wealth, profit, debt elimination or guaranteed financial success.

### 3. Map the mechanism

Explain in plain language:
- participants and their roles;
- money/value flow;
- timing;
- incentives;
- costs and fees;
- risks and constraints;
- what changes the outcome.

Use a simple flow diagram or worked example where it clarifies the relationship. Do not reduce a multi-factor result to one cause.

### 4. Build the learning sequence

Use a flexible structure such as:
1. Everyday question or misconception.
2. Plain-language definition.
3. Basic mechanism with a simple example.
4. Step-by-step breakdown of the money/value flow.
5. Variables that change the result.
6. Costs, risks and common mistakes.
7. Comparison with a relevant alternative.
8. Summary of what the viewer can now understand.

Reorder or shorten sections when the concept requires it. Every section should teach one new thing.

### 5. Design examples responsibly

Classify each example as:
- REAL_DATA — sourced, dated and scoped.
- HISTORICAL_CASE — tied to its actual period and context.
- HYPOTHETICAL — explicitly illustrative, with visible assumptions.
- FORMULA_ONLY — shows the relationship without claiming a real outcome.

Do not use a hypothetical number that resembles a current rate or expected return without a clear label. Avoid examples that silently assume tax treatment, fees, compounding or eligibility.

### 6. Design viewer checks

Add simple questions that test understanding, not engagement bait. For each key concept, identify a common wrong answer and explain why it is wrong.

### 7. Plan the ending

Return to the opening question. Summarize the mechanism and its limitation. Avoid a generic motivational conclusion or pressure to buy, borrow, trade or invest.

## Required outputs

- Learning promise and scope.
- Viewer starting-model notes with evidence class.
- Mechanism map.
- Ordered outline with one learning objective per section.
- Example register showing source/assumptions/type.
- Misconception and correction list.
- Section transitions and visual explanation ideas.
- Open evidence/creator decisions.
- Readiness status: DRAFT, NEEDS_EVIDENCE or READY_FOR_SCRIPT.

## Handoff

After creator approval, pass the outline and source IDs to `skills/kane-decoding/finance-script-writer/SKILL.md`. Include visual explanation concepts for the 2.5D director, but do not lock the final visual style or chart values.

## Guardrails

- Education, comparison and advice must remain distinct.
- Never tell a viewer what asset, loan, bank, insurance product or investment to choose for their personal situation.
- Do not imply a hypothetical outcome is typical or guaranteed.
- Do not present a single path as universally suitable.
- Preserve uncertainties and jurisdiction-specific caveats.
- Creator approves the learning promise and outline before script lock.

## Failure handling

- Missing dossier: outline only at concept level and mark factual sections NEEDS_EVIDENCE.
- No clear learning objective: narrow the question.
- Example assumptions are unrealistic or hidden: revise or remove the example.
- Outline becomes sales copy: return to neutral education.
- The conclusion exceeds the evidence: qualify it.

## Acceptance tests

1. The viewer learning outcome is stated in measurable terms.
2. Each section introduces a distinct concept or application.
3. Every numeric example is sourced or labelled hypothetical.
4. The mechanism and trade-offs are both explained.
5. No personalized recommendation or guaranteed outcome is made.
6. The ending answers the original learning question.
7. Creator approval is required before script drafting is locked.

## Provenance and adaptation

Adapted independently from `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/story-craft/SKILL.md`, MIT, and `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/video-kit/SKILL.md`, MIT. Material changes: converted story/creator structures into a finance learning sequence with mechanism mapping, explicit example types and a hard education-versus-advice boundary.

## Changelog

- 0.1.0 — Initial KANE DECODING learning architecture.
