---
name: kane-decoding-financial-claim-audit
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Audit financial facts, calculations, comparisons, product statements and visual claims for correctness, scope, date and risk context.
---

# KANE DECODING Financial Claim Audit

## Purpose

Audit a precise version of a KANE DECODING script and available visual materials. Check numbers, formulas, financial definitions, historical/current context, product terms and implied conclusions.

This is an editorial evidence check, not a legal or financial certification and not individualized advice.

## Required inputs

- KANE DECODING project identity.
- Exact script version and audit date.
- Matching research dossier and source register.
- Intended jurisdiction and publication date.
- Figures, formulas, charts, title/thumbnail and storyboard if included.
- Prior audit, if the script has changed.

If the exact script or jurisdiction is missing where material, state the limitation or stop the affected claims from passing.

## Audit procedure

### 1. Freeze and scope the material

Record script version/hash, audit date/timezone, jurisdiction, publication target and layers inspected. Mark whether coverage includes narration, text overlays, charts, thumbnail, captions, audio or final video. Never imply that uninspected layers were checked.

### 2. Extract atomic claims

Assign stable IDs such as `KD-001`. Include:
- financial figures, interest rates, returns, fees, taxes and costs;
- calculation results and comparisons;
- definitions such as APR, APY, yield, inflation and profit;
- ownership, regulation, product eligibility and contractual terms;
- causal statements and historical/current claims;
- guarantees, predictions and risk statements;
- implications made by charts, visual metaphors, titles and thumbnails.

Keep the exact wording and its location.

### 3. Verify numerical accuracy

For each amount/rate/calculation:
- validate source, date, unit, currency and jurisdiction;
- check gross/net, nominal/real and pre/post-tax basis;
- identify denominator and measurement window;
- verify percentage versus percentage-point language;
- reproduce formulas, compounding and rounding;
- check fees, contributions, withdrawals and timing;
- state missing assumptions.

Use an independent calculation or an explicitly documented arithmetic check. If the available tools cannot reproduce it, mark NOT VERIFIED.

### 4. Verify financial meaning

Check that the script does not conflate:
- nominal interest and effective annual rate;
- APR and APY;
- return, yield, profit and cash flow;
- revenue and profit;
- market capitalization and enterprise value;
- inflation rate and price level;
- gross and net returns;
- historical performance and future expectations;
- insured deposit, investment and other financial exposures.

Do not force a universal definition if the jurisdiction or contract uses a specific one; identify the source definition.

### 5. Check risks, context and balance

Look for omitted fees, taxes, liquidity limits, volatility, credit/default risk, inflation, currency risk, counterparty risk, eligibility restrictions and conflicts of interest. Determine whether the omission changes the audience's likely understanding.

### 6. Audit visuals and packaging

Check:
- chart axes, baselines and scale;
- correct time period and source labels;
- consistent units and currency;
- hypothetical versus observed values;
- whether a visual implies a return, trend or guarantee unsupported by evidence;
- whether generated currency, bank or market imagery could be mistaken for a real company/product;
- whether titles and thumbnails promise results the video cannot establish.

### 7. Verdicts and corrections

Use:
- SUPPORTED;
- SUPPORTED_WITH_QUALIFICATION;
- MISLEADING;
- FALSE;
- UNVERIFIED;
- HYPOTHETICAL_LABEL_REQUIRED;
- JURISDICTION_CHECK_REQUIRED;
- NONFACTUAL / CREATOR_CONFIRMATION.

Assign confidence separately from verdict and prioritize BLOCKER, IMPORTANT or MINOR. Provide the exact correction and its source, but do not overwrite the creator's script automatically.

## Required deliverables

- `financial-claim-ledger.md` — stable claim IDs and verdicts.
- `calculation-audit.md` — reproducible arithmetic and assumptions.
- `risk-context-review.md` — omitted risks and necessary qualifications.
- `visual-claim-review.md` — chart, graphic and packaging issues when visuals are supplied.
- `audit-report.md` — scope, coverage, blockers, corrections, unresolved matters and readiness.

Counts must reconcile with the claim ledger. Mark prior audits STALE when affected content changes.

## Readiness states

- BLOCKED — central financial claim or calculation is false, misleading or materially unresolved.
- REVISION_REQUIRED — fixable material issue remains.
- READY_FOR_CREATOR_REVIEW — no blocker found within the exact audited scope.
- NOT_AUDITED — source/version/access inadequate.

This does not certify that content is legally compliant or appropriate for every viewer. Creator decides whether to publish.

## Boundaries

- No individualized advice, portfolio recommendations or buy/sell calls.
- No guarantee of returns or future performance.
- No legal/tax conclusion without jurisdiction-specific authoritative evidence.
- No product endorsements or affiliate claims without transparent provenance and creator approval.
- No silent edits to source script or data.
- No sharing private financial information or personal account data.

## Acceptance tests

1. Every material figure has source, date, unit, scope and basis.
2. Every derived result is reproducible or labelled unverified.
3. APR/APY, rate/return and revenue/profit are not conflated.
4. Current regulations identify jurisdiction and effective date.
5. Hypothetical figures are labelled in narration and graphics.
6. Chart scale and comparison basis are reviewed.
7. The audit never becomes a personalized recommendation or blanket legal clearance.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/fact-check/SKILL.md`, MIT. Material changes: added financial formula, definition, jurisdiction, risk and chart-integrity checks, plus neutral-education boundaries. The upstream import remains quarantined.

## Changelog

- 0.1.0 — Initial finance-specific factual and visual claim audit.
