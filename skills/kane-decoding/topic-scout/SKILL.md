---
name: kane-decoding-topic-scout
version: 0.1.0
status: DRAFT
channel: kane-decoding
description: Discover useful, evidence-backed finance education topics without hype, product promotion or predictions of audience performance.
---

# KANE DECODING Topic Scout

## Purpose

Find finance and money topics that KANE DECODING can explain clearly and responsibly. Focus on financial literacy, economic mechanisms, banking, credit, debt, saving, investing concepts, business finance, risk, fees, financial systems and everyday money decisions.

This skill finds and compares educational opportunities. It does not give personalized financial advice, recommend an individual buy or sell an asset, or predict views, retention or channel growth.

## Required context

- Required channel ID: `kane-decoding`.
- Current approved KANE DECODING channel profile, if available.
- Video catalogue and previously used topic angles.
- Intended audience, language, geography and format, if confirmed.
- Topic constraints and creator-selected priorities.

Invoke `skills/shared/channel-isolation/SKILL.md` before reading channel material. Do not load SIKE Systems documentary projects or SIKE Cinema fiction context.

## Topic discovery procedure

1. **Review the catalogue.** Check existing videos, working titles and project notes. Distinguish the same financial concept from a new audience question or genuinely different explanation.
2. **Find useful questions.** Look for confusing financial mechanisms, common misconceptions, hidden fees, risk trade-offs, historical events, changes in rules/products and practical literacy gaps.
3. **Define the learning outcome.** State what viewers should understand at the end. Prefer a specific mechanism or decision framework over vague promises to become rich.
4. **Check evidence feasibility.** Identify authoritative sources, data availability, definitions, date ranges, jurisdiction and any conflicting explanations.
5. **Check audience relevance.** Explain who may benefit and why, without inventing demographic or private analytics.
6. **Check visual potential.** Consider whether the idea can be explained with a 2.5D mechanism diagram, timeline, balance-sheet flow, comparison, sourced chart or worked hypothetical example.
7. **Rank transparently.** Use qualitative labels for relevance, clarity, evidence quality, originality and production effort. Do not invent search-volume values, demand scores, likely views or revenue.
8. **Return a shortlist.** Default to up to five distinct ideas with one recommended candidate and clear trade-offs.

## Required idea card

Each candidate contains:
- Working title and exact viewer question.
- Learning objective.
- Financial concept/mechanism being taught.
- Jurisdiction and time period, where relevant.
- Why the topic matters.
- What can be explained with evidence.
- What remains uncertain or varies by person/market.
- Best official/primary sources to inspect.
- Potential 2.5D visual explanation.
- Catalogue overlap and what is new.
- Risks of being misunderstood as a guarantee or recommendation.
- Production complexity and confidence.

## Topic safety rules

- Do not frame investing, trading, borrowing or saving as guaranteed wealth.
- Avoid “get rich,” guaranteed-return, risk-free or secret-strategy promises.
- Do not turn a general concept into individualized buy/sell or portfolio advice.
- Never invent returns, interest rates, fees, tax rules, inflation, market prices or performance.
- Distinguish financial education, product comparison and regulated advice.
- Treat country-specific tax, lending, consumer-protection and investment rules as jurisdiction-specific and date-sensitive.
- For current topics, record the event/effective date separately from the source publication date and access date.
- A trend does not prove a useful learning need or audience demand.

## Handoff

After creator selection, pass the approved topic card and research questions to `skills/kane-decoding/financial-research-dossier/SKILL.md`. Do not write a full script for an unselected idea.

## Permissions

Instruction-only DRAFT skill. It may research and recommend topics. It cannot promote financial products, contact providers, spend credits, publish, or make personalized financial recommendations. Creator approval is required to select and lock an idea.

## Failure handling

- Missing channel identity: stop and resolve channel selection.
- Missing jurisdiction for legal/tax claims: mark scope UNKNOWN and avoid definitive rules.
- No reliable sources: reject or narrow the topic.
- Duplicate angle: propose a genuinely different learning objective or mark repeated.
- The topic depends on predicting market performance: reframe as risk/education or reject.

## Acceptance tests

1. Every idea has a measurable learning objective.
2. Current rates and rules include jurisdiction and date.
3. No guaranteed-return or guaranteed-wealth promise appears.
4. A buy/sell recommendation is not presented as general education.
5. Catalogue overlap is checked before ranking.
6. No view, subscriber, retention or revenue forecast is produced.
7. Topic selection remains with the creator.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/topic-scout/SKILL.md`, MIT. Material changes: focused the workflow on responsible finance education, jurisdiction-aware research, financial risk language, learning outcomes and 2.5D explanation opportunities. Original reference remains quarantined in `skills/external/youtube-creator/`.

## Changelog

- 0.1.0 — Initial KANE DECODING topic discovery workflow.
