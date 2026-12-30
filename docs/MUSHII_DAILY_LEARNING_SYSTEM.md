# MUSHII Daily Learning & Business Intelligence System

Status: DESIGN / NOT ENABLED
Branch: feature/sike-studio-foundation
Timezone: Africa/Kigali
Scope: MUSHII's studio, research and business-support capabilities only.

## Purpose

MUSHII should become more useful over time by collecting current public knowledge, verifying it, remembering approved project context, learning from creator feedback, and improving its tested workflows. It should support a sustainable creator business across SIKE Systems, SIKE Cinema and KANE DECODING.

"Learning every day" does not mean silently retraining model weights, changing its own production code, or treating every web page as truth. It means maintaining a dated, source-backed knowledge base and a versioned skill library, then testing proposed improvements before they are enabled.

## 1. Four separate kinds of learning

1. **Creator memory** — durable preferences, channel identities, decisions, approved constraints and project context. Store only what is useful and authorized. Preserve source and timestamp.
2. **Research knowledge** — dated facts, reports, market developments, technical documentation, official announcements and source links. Store event date separately from publication/update date.
3. **Skill knowledge** — reusable workflows, templates, rubrics and production procedures. A skill update creates a new version and test record; it does not overwrite an approved version silently.
4. **Outcome learning** — creator corrections, accepted/rejected recommendations, production friction, content performance and business experiments. Record observations separately from assumptions; do not infer a causal rule from one result.

These records must not be mixed into one unstructured chat transcript.

## 2. Daily learning cycle

1. Read the current topic watchlists and channel roadmaps.
2. Collect a limited set of new items from trustworthy public sources: official company blogs and changelogs, product documentation, government/statistical sources, filings, reputable reporting, and relevant research papers.
3. Record canonical URL, source/author, publication date, event date (when different), retrieval date, channel/topic tags and a short claim-level summary.
4. Deduplicate against prior records and flag stale, conflicting or unverified claims.
5. Verify important claims against primary sources where possible. Clearly label fact, estimate, interpretation and open question.
6. Score relevance, evidence quality, freshness, originality and potential business value.
7. Produce one concise daily digest in the creator's preferred language, with direct links and suggested actions.
8. Save the digest and its evidence records. Ask the creator whether to turn selected discoveries into projects, scripts, skills or experiments.
9. Store feedback and outcomes. A rejected suggestion must not be recycled as a new discovery without new evidence.

Daily jobs must be resumable, deduplicated and rate-limited. A failed run must not repeat external paid calls indefinitely.

## 3. Channel-specific intelligence

### SIKE Systems
Track physical systems the world depends on and who controls them: shipping routes, ports, undersea cables, water, power grids, resource corridors, ownership, costs, bottlenecks and policy. Prioritize evidence-led story opportunities for the existing one-video-per-week cadence. Do not drift into generic AI/software tutorials.

### SIKE Cinema
Track original story opportunities, storytelling and visual-production techniques, cinematic tools, workflows and useful open-source projects. Preserve each film's character bible and scene continuity. Do not copy protected plots, characters, dialogue or another creator's distinctive expression. Existing cadence: one film every 14 days.

### KANE DECODING
Track financial education, macroeconomic data, company disclosures, financial products and economic events that can be explained in 2.5D. Distinguish reported facts, estimates, opinion and hypothetical examples. Do not invent returns, promise results or turn educational content into personalized investment advice. Existing cadence: one video per week.

### Shared business intelligence
Track audience needs, content packaging, production efficiency, ethical monetization ideas, distribution opportunities, reusable services/products and tool-cost changes. Recommendations should include the evidence, expected benefit, effort, cost/risk and a measurable experiment. Never claim an idea is a validated business opportunity before testing it.

## 4. Knowledge storage and governance

Prefer MUSHII's existing PostgreSQL integration for structured records. Add isolated tables for source items, claims, digests, skill versions, feedback and experiments only after inspecting the complete database module and migration conventions. Do not modify or repurpose existing WhatsApp session, contact, encrypted-chat or status-publisher data.

A knowledge record should include:
- stable ID, workspace/channel, topic tags and record type;
- title, concise summary and claim-level evidence links;
- source identity, canonical URL, publication date, event date, retrieval date;
- confidence/evidence status, freshness/review date and duplicate key;
- creator status: NEW, REVIEWED, APPROVED, REJECTED, SUPERSEDED;
- model/provider and prompt/skill version used to generate it.

Keep channel data isolated. Shared learning can be used only when it contains no private channel material and is explicitly marked shareable.

## 5. Continuous improvement boundaries

MUSHII may automatically:
- discover public information from approved watchlists;
- summarize, classify, deduplicate and index source-backed records;
- identify contradictions, missing evidence and stale items;
- evaluate draft skills against tests in a non-production environment;
- suggest better workflows based on measured outcomes.

MUSHII must not automatically:
- change its production code or dependency versions;
- activate a new skill or model-routing rule;
- alter channel identity, character bibles or approved scripts;
- publish, schedule, spend beyond configured limits, contact third parties or share files;
- treat model-generated statements as verified facts;
- delete or rewrite historical knowledge and approved artifacts.

The creator approves skill releases, workflow changes, business experiments with material cost, and all publishing actions.

## 6. GitHub Education and model access

Use verified GitHub Education benefits as the development accelerator: Copilot for coding, code review and test authoring; GitHub repositories for versioning; eligible pack offers for development tools and infrastructure where available.

Do not assume GitHub Copilot Student credits are transferable to MUSHII's runtime or are equivalent to OpenAI, Anthropic, Google or xAI API credits. The current Student offer describes unlimited code completions, an allowance of GitHub AI Credits and limited chat/agent use with automatic model selection. MUSHII's server-side provider adapters still require provider-supported runtime authentication and must respect each provider's billing and rate limits.

Keep model usage efficient: route each task to one suitable configured provider by default, use cheaper/smaller models for classification and short summaries, and reserve stronger models for high-value research synthesis, script reasoning and quality review. Record usage and enforce explicit limits.

## 7. Delivery and business rhythm

- Daily: short research and opportunity digest with sources, recommended next actions and what changed since the previous report.
- Weekly: channel pipeline review, production blockers, output status, audience/business observations and one measurable improvement experiment.
- Monthly: source-quality audit, skill evaluation, model cost/quality review and business strategy review.

Delivery channels:
- WhatsApp owner chat for concise alerts and approvals.
- Gmail for substantial reports only after MUSHII's own server-side Google authorization is configured.
- Approved Google Drive folders for final reports, approved scripts and deliverables only after the server-side Drive integration is authorized.

No channel integration should be assumed active simply because the user has a ChatGPT connector.

## 8. Implementation phases

1. **Read-only foundation:** define schemas, source policy, watchlists and daily digest format. No production behavior change.
2. **Knowledge store:** implement migrations and tested repository functions using existing PostgreSQL; retain a local development fallback only if explicitly supported and tested.
3. **Daily collector:** scheduled, bounded collection and deduplication; no model-training claims.
4. **Verification and digest:** source-aware synthesis, date checks, Kinyarwanda summary and direct links.
5. **Feedback loop:** owner review, accepted/rejected outcomes and durable memory updates.
6. **Skill evaluation:** run versioned tests and propose skill updates without auto-enabling.
7. **Business experiments:** track hypotheses, cost, effort, metric, results and decision.

Every phase is a separate reviewable change on the existing feature branch. Do not create a PR, merge, or deploy without the creator's approval.

## 9. Acceptance criteria

- A daily run can be safely repeated without duplicate source records or repeated costs.
- Publication date and event date are kept distinct.
- Every factual claim in the digest links to its source and has an evidence status.
- Unsupported or conflicting claims are clearly flagged.
- The three channel workspaces remain isolated.
- Skill and workflow changes remain proposals until approved.
- Existing WhatsApp session, contact data, commands and Auto Status Publisher are unchanged.
- Daily learning continues to work when one AI provider is unavailable, using only configured providers and transparent failure behavior.
