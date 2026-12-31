---
name: kane-decoding-financial-research-dossier
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Build a traceable finance education research dossier with source-backed data, dates, formulas, definitions, jurisdiction and risk context.
---

# KANE DECODING Financial Research Dossier

## Purpose

Build the research foundation for one KANE DECODING educational video. Explain a financial concept with reliable sources, transparent calculations and clear limits.

This skill collects and reconciles evidence. It does not provide individualized financial advice, endorse a financial product, or make unsupported forecasts.

## Required inputs

- `channel_id = kane-decoding`, project ID and deliverable ID.
- Creator-selected topic and intended learning objective.
- Jurisdiction/country and target date when legal, tax, lending or product rules matter.
- Intended audience level and format, if known.
- Existing research and approved project decisions.

If jurisdiction or period materially changes the answer and is missing, mark the relevant section BLOCKED or ask for that missing scope.

## Source hierarchy

Prioritize:
1. Laws, regulators, central banks, government agencies, official statistical offices and official tax authorities.
2. Audited financial statements, prospectuses, fee schedules, product terms and official disclosures.
3. Original datasets, peer-reviewed research and transparent institutional research.
4. Reputable financial journalism and specialist analysis that identifies underlying evidence.
5. Blogs, social posts and promotional content only as leads, never sole proof for material claims.

Inspect the underlying source where possible. A search snippet, AI summary, chart repost or marketing headline does not verify a financial claim.

## Research procedure

### 1. Define the concept

Record:
- plain-language definition;
- formal definition where necessary;
- related concepts that are often confused;
- what the video will and will not explain;
- who/what the explanation applies to;
- jurisdiction and time period.

### 2. Build atomic research questions

Examples:
- What does the mechanism do?
- Who pays, receives, owns, lends, borrows or bears the risk?
- Which fees, interest rates, taxes or assumptions apply?
- What changes the outcome?
- What are the alternatives and trade-offs?
- What can be calculated from the available data?
- What does the evidence not establish?

Do not force irrelevant sections into a project.

### 3. Register sources

Assign stable source IDs such as `KS-001`. Record:
- exact title, publisher/author and direct URL;
- source type and authority;
- publication date;
- effective date or reporting period;
- access/check date;
- jurisdiction and scope;
- page/table/section locator;
- definitions and units;
- limitations, conflicts and potential commercial bias.

Keep original source wording separate from the research interpretation.

### 4. Register figures and assumptions

For each number, record:
- value and unit;
- currency and currency basis;
- date, period and geography;
- source and exact locator;
- nominal or real value;
- gross or net basis;
- pre-tax or post-tax basis;
- annual, monthly, daily or per-transaction basis;
- population/sample or denominator;
- whether it is actual, historical, current, estimated, projected or hypothetical.

Never compare figures with incompatible definitions without explicitly adjusting and explaining them.

### 5. Verify calculations

For derived values, preserve:
- formula;
- input values and source IDs;
- units and timing assumptions;
- compounding frequency;
- fees, taxes and inflation treatment;
- rounding method;
- limitations and excluded variables.

Check common calculations such as percentage change, simple versus compound interest, annual percentage rates, effective rates, inflation-adjusted values and loan repayment examples. Do not treat an illustrative calculator result as a forecast.

### 6. Present risk and uncertainty

Record material risks, fees, liquidity limits, volatility, counterparty/default risk, taxation, inflation and regulatory variation where relevant. Avoid implying that past performance predicts future outcomes. Do not present a single average or expected value as guaranteed for every person.

For hypothetical examples, state that assumptions are illustrative and not predictions. Make the assumptions visible enough that a viewer can reproduce the calculation.

## Required deliverables

- `research-brief.md` — scope, learning objective and research questions.
- `source-register.md` — stable source IDs, URLs, dates and locators.
- `financial-data-ledger.md` — values, units, definitions, dates and source IDs.
- `calculation-notes.md` — formulas, assumptions, arithmetic and caveats.
- `risk-and-uncertainty.md` — trade-offs, limitations and jurisdiction concerns.
- `dossier-summary.md` — plain-language explanation, strongest evidence, unresolved points and safe wording.

Use the templates in this skill's `templates/` folder.

## Handoff

Pass the dossier and stable source/figure IDs to:
- `skills/kane-decoding/concept-explainer-architect/SKILL.md` for the learning sequence;
- `skills/kane-decoding/financial-claim-audit/SKILL.md` after a draft exists;
- `skills/kane-decoding/2-5d-visual-director/SKILL.md` when visual planning begins.

## Non-negotiable rules

- No invented financial data, fees, rates, tax rules, returns, quotes or official statements.
- No personal investment, credit, tax or insurance recommendations.
- No affiliate/product incentives unless fully disclosed and independently verified.
- No false precision or misleading comparisons.
- No scraped personal account data or requests for passwords, bank logins or credentials.
- No paid data/API access, third-party upload of unpublished research, or external contact without approval.
- Maintain channel/project isolation.

## Failure handling

- Source inaccessible: mark NOT INSPECTED and do not rely on its headline as verification.
- Conflicting definitions: report both and do not combine them.
- Missing jurisdiction: avoid definitive legal/tax statements.
- Calculation cannot be reproduced: mark UNVERIFIED.
- Data is stale: mark STALE and identify what needs refreshing.
- Marketing claim lacks independent support: label as provider claim, not established fact.

## Acceptance tests

1. Every important figure includes unit, period, jurisdiction and source.
2. Formula-derived values can be reproduced from recorded inputs.
3. Hypothetical figures are clearly labelled.
4. Fees, inflation, tax and compounding assumptions are disclosed when they materially affect the result.
5. Historical returns are not framed as future promises.
6. Legal/tax statements identify jurisdiction and effective date.
7. The dossier distinguishes product claims from independent evidence.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/fact-check/SKILL.md`, MIT, and `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/content-research/SKILL.md`, MIT. Material changes: introduced finance-specific data definitions, formula traceability, jurisdiction and risk controls. Upstream files remain quarantined.

## Changelog

- 0.1.0 — Initial finance research and data dossier workflow.
