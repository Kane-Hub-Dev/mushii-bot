---
name: sike-systems-topic-scout
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Discover and rank evidence-backed infrastructure documentary topics for SIKE Systems without predicting views or growth.
---

# SIKE Systems Topic Scout

## Purpose

Find specific, defensible video opportunities for SIKE Systems: English-language, evidence-led documentaries explaining the infrastructure and systems behind shipping, ports, energy, water, subsea cables, resources, trade, ownership, cost and bottlenecks.

This skill selects and frames topics. It does not write the finished script, conduct the complete video fact-check, or publish anything.

## Required context

- Active channel key: `sike-systems`.
- Current channel identity, audience and approved format, if available.
- SIKE Systems video catalogue and dated topic history.
- Existing topic ideas and creator constraints.
- Current date and research check date for time-sensitive opportunities.

Use only SIKE Systems context. Invoke `skills/shared/channel-isolation/SKILL.md` before accessing channel-specific records. If private analytics are unavailable, say so; never ask for account credentials or infer private performance.

## Topic-selection procedure

1. **Check the catalogue.** Identify topics already covered, recurring themes, recent uploads and angles already used. A familiar subject is eligible only when the new question, evidence, event or explanatory angle is materially different.
2. **Scan opportunities.** Look for important systems, physical chokepoints, hidden dependencies, ownership structures, public decisions, technical changes, cost drivers and consequences for people or economies. Balance evergreen subjects with genuinely timely developments.
3. **Research the opportunity, not just the headline.** Confirm that credible sources exist, that the subject can be explained visually, and that the proposed question is answerable. For current developments, record both the event date and source publication date; do not mistake a newly published article about an old event for a new event.
4. **Find the SIKE angle.** Describe the mechanism or relationship that viewers may not understand. Avoid generic topics such as “the world's biggest ports” unless a precise question, system and evidence gap make the video distinctive.
5. **Test production feasibility.** Check access to primary evidence, map/diagram potential, likely footage needs, geographic complexity, research effort and creator time. Mark access that is assumed or unavailable.
6. **Rank with explicit reasoning.** Assess channel fit, importance to the viewer, evidence strength, freshness, distinctiveness, explanatory depth and production feasibility. Use qualitative High/Medium/Low judgements with reasons; do not fabricate search volume, demand scores, likely views, retention or revenue.
7. **Return a shortlist.** Default to up to five idea cards and one recommended candidate. Include at least one viable evergreen option when suitable. Do not pad the list with weak ideas.

## Required idea card

For every candidate provide:

- Working title and precise viewer question.
- System, geography and key actors involved.
- Why this matters to the intended viewer.
- The original SIKE Systems angle.
- What can be demonstrated or proved.
- What remains unknown or disputed.
- Best primary sources to obtain.
- Visual proof opportunities: map, process, diagram, real footage, records or data.
- Timeliness: event date, publication date and checked date where applicable.
- Catalogue overlap and what makes this treatment new.
- Production risks, missing access and confidence level.

Finish with the strongest recommendation, why it ranks first, what would change the ranking and the next research action.

## Quality and safety rules

- Topic opportunity is not a forecast. Never promise views, subscribers, retention, search ranking, virality or revenue.
- Do not select a topic solely because it is trending.
- Do not present public view counts or comments as representative audience research.
- Do not copy a competitor's script, title structure, thumbnail or distinctive creative expression. Extract transferable mechanisms only.
- Do not state that a company, government, port, vessel, route or facility is responsible for a problem until the evidence supports it.
- Avoid allegations, geopolitical conclusions and ownership claims that cannot be substantiated.
- Clearly separate verified facts, reasonable hypotheses and unanswered questions.
- Use current web research when freshness matters; preserve direct source links and checked dates.

## Handoff

When the creator selects an idea, pass the approved idea card and its source leads to `skills/sike-systems/evidence-dossier/SKILL.md`. Do not create a full video project for an unselected idea. Do not silently change the selected angle.

## Permissions and state

This is an instruction-only DRAFT skill. It may research and prepare recommendations. It may not access private analytics without creator-supplied access, change channel positioning, spend credits, contact people, upload assets, schedule or publish. Creator approval is required to select/lock the topic.

## Failure modes

- Missing channel identity: stop and resolve channel selection.
- Catalogue unavailable: mark overlap checking NOT VERIFIED.
- Weak or conflicting sources: downgrade confidence or reject the idea.
- Current event cannot be dated: do not label it breaking or recent.
- Evidence or visuals cannot support the proposed promise: narrow or reject the angle.

## Acceptance tests

1. A covered topic is rejected as a duplicate unless a material new angle is documented.
2. A current event card distinguishes event date from article publication date.
3. No card contains invented search volume, view forecasts or revenue estimates.
4. A promising but unprovable ownership claim is marked unresolved.
5. A selected topic hands off its evidence leads without writing the full script.
6. SIKE Cinema and KANE DECODING project context is never loaded.

## Provenance and adaptation

Adapted independently from:
- `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/topic-scout/SKILL.md`, MIT.
- `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/content-research/SKILL.md`, MIT.

Upstream reference copies remain quarantined under `skills/external/`. Material changes: narrowed to SIKE Systems infrastructure documentaries; added catalogue overlap, event/publication-date distinction, evidence feasibility, source-led visual proof and MUSHII channel/approval boundaries. No upstream scripts or runtime dependencies are enabled.

## Changelog

- 0.1.0 — Initial MUSHII-native SIKE Systems topic discovery workflow.
