---
name: kane-decoding-finance-script-writer
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Write clear, record-ready finance education narration with traceable facts, transparent examples and risk-aware language.
---

# KANE DECODING Finance Script Writer

## Purpose

Turn a creator-approved finance lesson outline and research dossier into accessible narration. Explain financial mechanisms accurately using clear language, transparent examples and balanced treatment of costs and risks.

The creator independently records the voice-over or uses their selected TTS workflow, then returns the SRT to MUSHII. This skill does not generate audio.

## Required inputs

- `channel_id = kane-decoding`, project ID and deliverable ID.
- Creator-approved topic and learning outline.
- Current research dossier and source/figure IDs.
- Audience level, language and desired runtime/format if known.
- Approved channel voice guidance if available.
- Previously approved/locked script sections.

## Writing procedure

### 1. Create a section plan

For each section record:
- learning objective;
- viewer question;
- core concept;
- source/figure IDs;
- example type and assumptions;
- risk/limitation to explain;
- visual explanation suggestion;
- target word range.

### 2. Draft spoken narration

- Use clear, natural English and explain jargon before relying on it.
- Start from a familiar financial question, then show the underlying mechanism.
- Keep one main idea per paragraph.
- Use concrete examples, but label hypothetical ones.
- Explain fees, rates, inflation, taxes, time periods and risk where they materially change the conclusion.
- Avoid false certainty, sales language and pressure.
- Distinguish what a product/provider claims from what independent evidence establishes.
- Avoid implying that a viewer's personal circumstances are known.
- Do not invent testimonials, personal experiences, quotes, current prices, return histories or regulatory rules.

### 3. Preserve numerical integrity

For every number:
- retain its source ID and as-of date;
- keep units and currency clear;
- state whether it is monthly/annual, gross/net, nominal/real, before/after tax;
- retain denominator and comparison period;
- show when a number is hypothetical;
- ensure calculations match the dossier.

Do not round in a way that changes the takeaway. Do not mix APR, nominal interest, effective annual rate, yield, return and profit as interchangeable terms.

### 4. Separate narration from notes

Create separate fields for:
- clean spoken narration;
- editor/research evidence references;
- on-screen values and labels;
- formula/assumption note;
- pronunciation guidance;
- visual direction;
- qualifications/disclosures for creator review.

The clean recording copy contains no citations, editor notes or bracketed production instructions.

### 5. Review for clarity

Check for:
- terms explained before use;
- calculation steps that can be followed aloud;
- examples that are realistic for their stated context;
- clear distinction between risk and certainty;
- no implication that historical results predict future results;
- no universal recommendation hidden in a rhetorical question;
- no repetitive definition or unnecessary jargon.

### 6. Estimate timing

Report word count and an estimated runtime range using an explicit speaking-rate assumption. Do not claim accurate duration until the creator's actual recording/TTS and returned SRT are available.

### 7. Prepare creator review and lock

Show sections in manageable batches when requested. Track DRAFT, NEEDS_EVIDENCE, REVIEW_REQUIRED, APPROVED or LOCKED. Never rewrite an approved section silently. Reopen only the exact section the creator asks to revise.

## Required deliverables

1. `lesson-script-plan.md`
2. `script-working.md`
3. `script-recording-copy.md`
4. `figures-and-assumptions.md`
5. `pronunciation-and-delivery.md`
6. `creator-review-and-change-log.md`
7. `voiceover-srt-handoff.md`

The handoff must reference `skills/shared/voiceover-srt-director/SKILL.md`. After the creator returns the SRT, invoke the shared SRT-to-Scene Director, the KANE DECODING SRT adapter and the KANE 2.5D Visual Director.

## Financial education boundary

- Explain concepts, trade-offs, formulas and documented product terms.
- Do not tell viewers which investment, stock, cryptoasset, lender, bank, insurance policy or financial product to buy or sell.
- Do not tailor an allocation, loan choice, tax strategy or investment decision to an individual viewer.
- Do not imply guaranteed returns, risk-free profit or a certain market direction.
- Preserve a neutral, educational tone and flag where professional or jurisdiction-specific advice may be needed.
- Disclosures are context-specific and must not be used as a substitute for accurate claims.

## Failure handling

- Missing source for a number: mark NEEDS_EVIDENCE.
- Conflicting source definitions: explain the discrepancy and avoid a misleading combined figure.
- Unclear jurisdiction: remove definitive legal/tax language pending scope.
- Calculation mismatch: stop the script lock and return to the dossier.
- Creator revision changes a financial claim: send it back to claim audit.
- Only SRT supplied later: do not claim audio waveform synchronization.

## Acceptance tests

1. Every material financial statement links to a source or a clearly labelled hypothetical assumption.
2. Clean recording copy contains narration only.
3. Rates, returns, APR, yield, profit and inflation are not conflated.
4. No historical return is described as a future guarantee.
5. No personalized buy/sell or portfolio recommendation appears.
6. Script timing is marked as an estimate until SRT/recording is returned.
7. Creator retains approval and lock authority.

## Provenance and adaptation

Adapted independently from `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/script-writing/SKILL.md`, MIT, and `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/video-kit/SKILL.md`, MIT. Material changes: added finance-specific numerical integrity, neutral education boundaries, example labelling and transparent assumption handoffs.

## Changelog

- 0.1.0 — Initial finance education narration workflow.
