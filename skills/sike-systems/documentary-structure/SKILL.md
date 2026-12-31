---
name: sike-systems-documentary-structure
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Turn a selected infrastructure topic and evidence dossier into a clear causal documentary outline with a truthful viewer promise.
---

# SIKE Systems Documentary Structure Architect

## Purpose

Design the explanatory architecture for one SIKE Systems documentary. Turn a researched infrastructure subject into a logical sequence that makes a complicated system understandable and gives the viewer a reason to continue.

This skill creates a beat map and outline, not finished narration. It must not invent facts to make a story more dramatic.

## Required inputs

- SIKE Systems channel and project identity.
- Creator-selected topic and approved angle.
- Current evidence dossier with stable evidence IDs.
- Intended length or format, if selected.
- Any locked creator decisions, exclusions and unresolved research items.

If an essential fact is missing, design around the uncertainty or mark a blocked section; do not fill the gap with speculation.

## Structure procedure

### 1. State the explanatory promise

Write one sentence that answers:
- What system, mechanism or decision will the viewer understand?
- What question will the film answer?
- Why is the answer consequential?
- What can the available evidence genuinely establish?

Create a promise ledger listing what the opening implies, where the film will pay it off, and what is explicitly outside scope.

### 2. Find the central mechanism

Describe the system in plain language. Map:
- inputs and outputs;
- physical components and their relationships;
- actors and decision rights;
- the flow of goods, energy, water, data, money or authority;
- constraints and dependencies;
- the point at which a failure, delay, cost or decision changes the result.

Choose one primary mechanism. Avoid turning the outline into a catalogue of unrelated facts.

### 3. Build a causal beat map

Use the simplest structure that explains the topic. A useful default for a long-form infrastructure documentary is:

1. Consequence or puzzle — introduce a specific, supportable question.
2. Orientation — locate the system and establish what it does.
3. Mechanism — show how it works, in physical and institutional terms.
4. Dependency — reveal what it relies on and who controls key parts.
5. Constraint — explain the bottleneck, cost, risk or trade-off.
6. Evidence turn — introduce the most important discovery or correction to the viewer's initial model.
7. Consequence — explain who is affected and under what conditions.
8. Resolution — answer the opening question, state remaining uncertainty and leave a useful final insight.

This is a flexible scaffold, not a mandatory eight-part formula. Reorder or combine beats when the evidence and subject require it.

### 4. Make every section earn its place

For each section, define:
- one viewer question;
- one new fact or mechanism;
- evidence IDs that support the section;
- what the viewer understands before and after;
- a transition that follows logically;
- what the section must not imply;
- estimated spoken word range, not fake exact runtime.

Use causal transitions: because, but, therefore, despite, unless, which means. Avoid “and then” chronology unless the chronology itself is the explanation.

### 5. Check balance and fairness

- Present the strongest credible counterpoint when it materially changes the explanation.
- Distinguish physical constraint, management decision, regulation, financing and market demand.
- Do not assign blame or intent without evidence.
- Include people and consequences without fabricating personal testimony.
- Avoid implying that one variable explains a complex system when multiple factors interact.
- Explain scale using comparable units and clear reference points.

### 6. Plan visual proof

For each beat, suggest the visual that can make the idea clearer: verified location footage, sourced records, maps, diagrams, process animation, comparisons, or clearly labelled illustrative visuals. Identify which claims require proof and which shots can be conceptual. Do not promise assets that are not yet sourced.

### 7. Run the promise and redundancy passes

Promise pass: every major question opened by the hook must be answered or explicitly left unresolved. Any claim implied by the title must be supported in the outline.

Redundancy pass: remove repeated facts, duplicate explanations, decorative detours and sections that do not change the viewer's understanding.

## Required outputs

- One-sentence documentary premise.
- Viewer promise and promise/payoff ledger.
- Central system/mechanism map in plain language.
- Ordered beat sheet with questions, turns, evidence IDs and visual proof ideas.
- Section outline with target word ranges and transitions.
- Counterpoint, uncertainty and out-of-scope register.
- Open creator decisions and research tasks.
- Readiness state: DRAFT, NEEDS_EVIDENCE or READY_FOR_SCRIPT_DRAFT.

## Handoff

After creator approval, send the outline and evidence references to `skills/sike-systems/truthful-hook-craft/SKILL.md` and `skills/sike-systems/documentary-script-writer/SKILL.md`. The hook can be drafted in parallel with the first script plan, but it must preserve the approved promise.

Once a full script exists, run `skills/sike-systems/claim-audit/SKILL.md` and `skills/sike-systems/script-evaluator/SKILL.md`.

## Permissions and boundaries

This is a DRAFT instruction-only skill. It can propose outlines and structural changes. It cannot change channel identity, lock a script, alter an approved topic, publish or authorize spending. Creator approval is needed before the outline becomes the source for a locked script.

Do not mix SIKE Systems factual documentary context with SIKE Cinema fictional canon or KANE DECODING financial framing.

## Failure modes

- No evidence dossier: return a research-needed outline, not a factual finished structure.
- Contradictory evidence: show alternative structures or qualify the premise.
- No clear mechanism: ask for narrower scope or propose focused questions.
- Promise cannot be paid off: revise the promise before writing.
- Repeated or weak beats: remove or combine them and explain why.

## Acceptance tests

1. Each section adds a distinct fact, mechanism or consequence.
2. Central claims link to evidence IDs.
3. The opening promise is paid off or explicitly qualified.
4. Counter-evidence that changes the conclusion is represented.
5. Visual suggestions distinguish documentary proof from illustration.
6. No fictional character, quote or event is added to real-world reporting.

## Provenance and adaptation

Adapted independently from:
- `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/story-craft/SKILL.md`, MIT.
- `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/video-kit/SKILL.md`, MIT.

Material changes: adapted narrative beats for factual systems explanation; added mechanism mapping, evidence IDs, counter-evidence, visual proof planning and a creator approval gate. No source text or runtime dependencies are copied into execution.

## Changelog

- 0.1.0 — Initial SIKE Systems explanatory structure workflow.
