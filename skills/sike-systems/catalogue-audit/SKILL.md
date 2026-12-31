---
name: sike-systems-catalogue-audit
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Build and maintain a structured SIKE Systems video catalogue to prevent duplicate ideas and identify underexplored infrastructure themes.
---

# SIKE Systems Content Catalogue Auditor

## Purpose

Create a reliable map of what SIKE Systems has already published and what each video actually covered. Help Topic Scout distinguish a repeated subject from a genuinely new explanatory angle.

This skill audits and organizes catalogue information. It does not infer private performance, delete content, edit published videos or change channel strategy.

## Required inputs

- `channel_id = sike-systems`.
- Official channel URL/handle or a creator-supplied list/export of videos.
- Existing catalogue and project records, if present.
- Audit date and desired scope (all uploads, recent period, or a selected topic cluster).

Do not assume that the known SIKE Systems name or handle guarantees access to its current video list. Verify the exact channel identity before using public results.

## Data collection

Use the most reliable available source:
1. Creator-supplied YouTube Studio export or channel video list.
2. Official public channel/videos pages or YouTube Data API metadata where authorized and configured.
3. Creator-supplied titles, descriptions, URLs, transcripts and project folders.

Do not ask for passwords, cookies or account tokens. Never scrape private Studio data or claim private analytics access. If a public page is incomplete, mark the catalogue coverage PARTIAL.

For every video, capture:
- stable catalogue ID;
- exact title, URL and video ID if available;
- publication date and last checked date;
- format and duration when verified;
- topic cluster and named systems/locations/actors;
- core viewer question;
- central mechanism or explanatory angle;
- main factual claims and source references, if the script/transcript is available;
- visual treatment and format notes, if inspected;
- available project/script version and status;
- evidence coverage and known gaps.

Keep metadata-derived observations separate from transcript/script-derived coverage. A title alone does not establish everything the video discussed.

## Audit procedure

### 1. Verify channel and scope

Confirm that all records belong to SIKE Systems. Exclude videos from other channels, collaborations not owned by the channel, drafts and unrelated playlists unless the creator explicitly wants them included.

Record the number of records discovered, inspected and excluded. State the coverage limitation.

### 2. Normalize and classify

Use stable topic clusters appropriate to the actual catalogue. Possible starting clusters include:
- ports and maritime trade;
- shipping routes and chokepoints;
- subsea cables and digital infrastructure;
- energy systems and grids;
- water and critical utilities;
- resource extraction and corridors;
- infrastructure finance, ownership and concessions;
- logistics, supply chains and industrial systems.

These are classification aids, not mandatory channel pillars. Add or rename clusters only when supported by the catalogue and creator-approved positioning.

### 3. Recover the actual video angle

Where scripts or transcripts are available, summarize:
- the opening promise;
- viewer question;
- core mechanism;
- geographic/system scope;
- conclusion and key evidence.

If only title/description/metadata is available, mark the angle as TITLE-LEVEL ONLY. Do not claim a detailed duplicate check from metadata alone.

### 4. Detect overlap

For a new idea, compare at three levels:
- **Subject overlap:** same system, company, location or event.
- **Question overlap:** asks the same main viewer question.
- **Angle overlap:** explains the same mechanism or reaches the same conclusion.

Classify:
- DUPLICATE — same subject, question and explanatory angle.
- HIGH_OVERLAP — most of the explanation is already covered.
- RELATED_BUT_NEW — same broad subject with a materially different question or mechanism.
- COMPLEMENTARY — builds on an earlier video with a distinct purpose.
- NEW_TERRITORY — no meaningful catalogue overlap found within the audited scope.
- INSUFFICIENT_COVERAGE — not enough source material to decide.

A familiar topic may be worth revisiting when new evidence, an important change or a distinct viewer question justifies it. State precisely what is new.

### 5. Identify catalogue gaps carefully

Identify under-covered clusters, missing explanatory questions and possible series connections. A gap in the catalogue does not prove audience demand. Label recommendations as editorial opportunities, not performance predictions.

### 6. Preserve and update

Never silently rewrite a prior catalogue entry. Create a new dated audit version, preserve source records and log corrections. Mark outdated videos or source links as requiring refresh rather than deleting them.

## Required outputs

- `catalogue-index.md` — one structured entry per video.
- `catalogue-taxonomy.md` — topic clusters, definitions and inclusion rules.
- `catalogue-coverage-report.md` — audited scope, missing items, exclusions and confidence.
- `catalogue-gaps.md` — under-covered questions and possible series opportunities.
- `topic-overlap-report.md` — comparison of a proposed idea with existing catalogue entries.

Use `templates/catalogue-entry-template.md` for each video record.

## Handoff

Topic Scout must consult the latest catalogue audit before recommending candidates. The Evidence Dossier should use prior scripts as leads only; old video content is not automatically a current source of truth. Creator selection remains required before creating a new video project.

## Privacy and safety

- Do not collect or expose viewer personal data.
- Do not infer demographics, identity or sensitive traits from comments.
- Public views, likes and comments are not private analytics and must not be represented as such.
- Do not make causal claims about performance from raw public counts.
- Do not publish, delete, edit, schedule or change visibility of videos.
- Do not upload private Studio exports to a third party without approval.

## Failure handling

- Wrong or ambiguous channel: stop.
- Incomplete list: mark PARTIAL and state what was not inspected.
- No scripts/transcripts: classify overlap at metadata level only.
- Duplicate records: retain source identifiers and resolve without deleting originals.
- Uncertain angle: classify INSUFFICIENT_COVERAGE and recommend what source is needed.
- Old or unavailable link: preserve the record and mark source status.

## Acceptance tests

1. Every catalogue item has a stable ID and source URL or an explicit missing-link status.
2. A title-only record is never treated as a full transcript audit.
3. Subject, question and angle overlap are assessed separately.
4. Related topics are not automatically rejected as duplicates.
5. Catalogue gaps are not described as evidence of audience demand.
6. No private analytics access or performance forecast is claimed.
7. Previous catalogue versions are preserved.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/topic-scout/SKILL.md` and `skills/video-kit/SKILL.md`, MIT. Material changes: created a durable SIKE Systems catalogue schema, separated title-level and transcript-level evidence, added subject/question/angle overlap classes and explicit restrictions on interpreting public performance signals. Upstream references remain quarantined under `skills/external/youtube-creator/`.

## Changelog

- 0.1.0 — Initial SIKE Systems catalogue and overlap-audit workflow.
