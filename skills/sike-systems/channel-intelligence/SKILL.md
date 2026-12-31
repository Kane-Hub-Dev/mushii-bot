---
name: sike-systems-channel-intelligence
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Build and maintain an evidence-based SIKE Systems channel profile for topic selection, writing, visual production and editorial decisions.
---

# SIKE Systems Channel Intelligence

## Purpose

Maintain the approved operating profile for SIKE Systems so every research, topic, scripting, packaging and production task understands the channel before creating work.

This skill is the channel-context owner. It does not invent a brand identity, infer private audience analytics, decide the channel's strategy without approval, or write a video script.

## Channel boundary

- Required channel ID: `sike-systems`.
- Channel name: SIKE Systems.
- Known editorial territory: evidence-led English-language explainers/documentaries about infrastructure and systems, including shipping, ports, subsea cables, water, energy, resource corridors, resources, ownership, costs and bottlenecks.
- Other channel identities, project files, analytics and voice profiles are out of scope.
- Run `skills/shared/channel-isolation/SKILL.md` before reading or writing channel-specific information.

The editorial territory above is a starting point from the MUSHII channel profile. It is not permission to expand or change the channel's positioning.

## Information classes

Every profile field must be tagged as one of:

- **CREATOR_CONFIRMED** — explicitly provided or approved by the creator.
- **SOURCE_VERIFIED** — established by a directly inspected source, with link/date/locator.
- **OBSERVED** — visible in the channel catalogue or supplied artifact, without claiming it is a deliberate rule.
- **HYPOTHESIS** — a tentative interpretation to test, never presented as fact.
- **UNKNOWN** — not established.
- **STALE** — previously supported but due for refresh.

Never upgrade OBSERVED or HYPOTHESIS to CREATOR_CONFIRMED without approval.

## Profile domains

Maintain a concise profile covering:

1. **Channel identity:** name, handle/URL, one-sentence purpose, positioning boundaries, creator-approved mission.
2. **Viewer:** intended audience, assumed prior knowledge, geography/language focus, viewer questions and needs. Separate creator-confirmed audience facts from public signals and hypotheses.
3. **Editorial pillars:** infrastructure themes and subtopics, priority order, prohibited or out-of-scope topics.
4. **Format:** long-form/short-form mix, typical structure, desired depth, evidence density, cadence and runtime targets when confirmed.
5. **Editorial standards:** source hierarchy, uncertainty language, treatment of ownership/cost/engineering/geopolitics, corrections policy and disclosure requirements.
6. **Voice and language:** link to the approved Creator Voice profile; do not duplicate uncertain style rules.
7. **Packaging:** title/thumbnail principles, promise boundaries, approved CTA conventions and visual identity references when supplied.
8. **Production constraints:** available editing and animation workflow, weekly capacity, footage access, budget constraints and creator time.
9. **Catalogue and performance context:** link to catalogue audit and dated analytics supplied by the creator. Keep public observations separate from private channel analytics.
10. **Open decisions:** questions that require creator confirmation and their status.

## Operating procedure

### A. Bootstrap

1. Resolve the channel identity and project.
2. Read existing channel-specific profile, style guide, catalogue audit and creator-approved voice files if they exist.
3. Preserve confirmed facts and existing creator decisions.
4. Mark missing fields UNKNOWN; do not fill them with generic YouTube advice.
5. Use the current public channel page and supplied materials only where available. Record source URLs and checked dates.
6. Present a compact initial profile with the evidence class for every important field.
7. Ask for creator approval before saving a new canonical profile.

A lack of private analytics does not block general channel-context work. It only limits claims about actual viewer behavior and performance.

### B. Research and refresh

1. Load only SIKE Systems sources and project context.
2. Check whether channel identity, content mix, audience, publishing cadence or production constraints have changed.
3. Review new public catalogue entries and any creator-supplied analytics export.
4. Update facts only when a new source or creator decision supports the change.
5. Preserve prior profile versions and a dated change log.
6. Mark stale or conflicting fields instead of silently overwriting them.

### C. Task briefing

Before Topic Scout, Evidence Dossier, Documentary Structure, Script Writer or packaging work begins, provide a minimal channel brief containing:
- confirmed channel mission and editorial territory;
- intended viewer and knowledge level, including unknowns;
- approved publishing language and format;
- confirmed voice-profile reference;
- catalogue overlap warnings;
- relevant source/claim standards;
- production constraints relevant to this task;
- open assumptions.

Do not pass private analytics or unrelated video data unless the task needs them and access is authorized.

### D. Editorial decision support

When asked whether a topic or format fits:
- compare it against creator-confirmed positioning;
- identify which pillar it belongs to;
- explain the audience question it serves;
- identify catalogue overlap and the new angle required;
- state what remains a hypothesis;
- recommend approval, revision or rejection with reasoning.

Do not change the channel identity or editorial pillars by inference.

## Canonical profile format

Use `templates/channel-profile-template.md`. Keep the profile compact enough for other skills to load. Store dated source records separately rather than embedding long research notes in the profile.

## Required outputs

- `CHANNEL_PROFILE.md` — current approved channel context and evidence class labels.
- `channel-profile-sources.md` — source URLs, dates, scope and field supported.
- `channel-profile-change-log.md` — creator decisions and changes by version.
- A short task brief whenever another skill needs channel context.

Each output must include channel ID, project/workspace scope, version, status and last-reviewed date.

## Privacy and analytics rules

- Never request passwords, session cookies, recovery codes or account credentials.
- Do not claim access to YouTube Studio, private impressions, CTR, watch time, retention or revenue unless the creator supplied the data through an authorized route.
- Public views, comments and upload cadence are limited public signals, not a complete representation of audience preferences.
- Do not infer audience identity, sensitive personal attributes or demographics from comments or viewership.
- Do not upload unpublished scripts, private analytics or channel exports to external services without explicit approval.

## Permissions and state

This is an instruction-only DRAFT skill. It may inspect approved public/supplied context and prepare profile revisions. Only the creator can approve canonical identity, audience, language, positioning, cadence and brand changes. It cannot publish, schedule, spend credits or modify production behavior.

## Failure handling

- Ambiguous channel: stop and resolve identity.
- Conflicting profile values: present both with provenance.
- No public catalogue access: mark catalogue context UNKNOWN and request an export only if needed.
- No audience analytics: use creator-confirmed intent and label audience hypotheses.
- Stale source: mark STALE and avoid using it as current fact.
- Cross-channel contamination: quarantine the affected output and rerun under the correct channel context.

## Acceptance tests

1. The skill never loads SIKE Cinema or KANE DECODING private context.
2. Each important profile assertion has an evidence class.
3. A hypothesis is never written as a confirmed audience fact.
4. No private analytics or YouTube Studio access is claimed without supplied evidence.
5. A profile change preserves the prior version and change reason.
6. A strategy or brand change requires creator approval.
7. Missing information remains UNKNOWN rather than being invented.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/topic-scout/SKILL.md` and `skills/creator-voice/SKILL.md`, MIT. Material changes: introduced evidence-class labels, an explicit channel-profile lifecycle, infrastructure-documentary editorial context, privacy limits for analytics, and a minimal task-brief contract for downstream skills. Original imports remain quarantined under `skills/external/youtube-creator/`.

## Changelog

- 0.1.0 — Initial SIKE Systems channel profile and intelligence workflow.
