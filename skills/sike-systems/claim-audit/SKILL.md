---
name: sike-systems-claim-audit
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Audit each material factual and visual claim in a SIKE Systems script against the exact evidence and wording before creator lock.
---

# SIKE Systems Claim Audit

## Purpose

Audit a specific version of a SIKE Systems documentary script and its proposed visual claims. Determine whether each statement is supported, qualified, misleading, false or unresolved. Protect the viewer from invented facts and protect the creator from publishing a claim stronger than the evidence.

A claim audit is an editorial verification report. It is not legal advice and does not itself authorize publication.

## Required inputs

- SIKE Systems channel/project identity.
- Exact script version and date of audit.
- Matching evidence dossier and source register.
- Intended publication date and geographic scope.
- Visual/storyboard/scene notes when auditing visuals.
- Any prior audit and changes since that version.

If the source script or version is missing, stop and request the exact artifact. Do not audit a remembered or partial draft as if it were complete.

## Audit procedure

### 1. Freeze the audited version

Record the exact file/version, project ID, word count or hash when available, audit date and timezone, intended publication window and included layers. Do not change the source script while auditing it.

State coverage clearly: script-only, script plus on-screen text, or script plus storyboard/assets. Do not imply an audio/video review where no media was inspected.

### 2. Extract atomic claims

Assign IDs such as `CL-001`. Extract independently checkable statements, including:
- numbers, dates, costs, capacities and comparisons;
- ownership, control, operation, financing and responsibility;
- geography, routes, dimensions and technical mechanisms;
- current status, cause-and-effect and superlatives;
- quotations, attribution and named entities;
- claims implied by titles, hooks, graphics, maps and footage.

Preserve exact wording and location (section, paragraph, sentence, scene or timestamp). Separate opinion and prediction from factual premises. Audit the factual premises embedded in opinions and questions.

### 3. Match evidence to the exact claim

For each claim:
- inspect the underlying source, not only a search snippet or summary;
- check date, region, entity, unit, denominator and definition;
- determine whether the source supports the exact wording or only a narrower proposition;
- seek credible counter-evidence for central or contested statements;
- verify derived calculations independently;
- distinguish an official announcement from independent confirmation or completed operation;
- note any source access or interpretation limitation.

Recheck volatile claims close to the intended publication date. Record the trigger/date for future checks.

### 4. Assign verdict and confidence

Use one verdict:
- **SUPPORTED** — inspected credible evidence supports the exact claim and scope.
- **SUPPORTED_WITH_QUALIFICATION** — a narrower version is supported; state the required qualification.
- **MISLEADING** — wording, omitted conditions or visual framing creates a materially wrong impression.
- **FALSE** — reliable evidence directly contradicts the claim.
- **UNVERIFIED** — evidence is insufficient, inaccessible or conflicting.
- **NONFACTUAL / CREATOR_CONFIRMATION** — opinion, prediction or private experience; verify embedded factual premises separately.

Assign HIGH, MEDIUM or LOW confidence separately from verdict and explain why. Mark blockers by materiality: BLOCKER, IMPORTANT or MINOR.

### 5. Audit visuals and packaging when supplied

Check whether an illustrative map looks like an operational route, a conceptual rendering is presented as real footage, a diagram implies an unsupported relationship, labels imply an unproven owner, or a data chart distorts scale or comparability. Check that title and thumbnail promises are paid off by the actual script.

### 6. Propose corrections without mutating the source

For every issue, provide:
- original wording;
- precise problem;
- evidence and source locator;
- safest supported alternative;
- whether more evidence or creator decision is required.

Do not silently edit the source file. A revised sentence is only a proposal until the creator accepts it.

## Required deliverables

- `claim-ledger.md` — complete atomic claims, locations, verdicts, confidence and state.
- `claim-evidence/CL-xxx.md` — evidence trail for each material claim.
- `audit-report.md` — scope, coverage, verdict counts, blockers, corrections, uncertainties, freshness and next actions.
- `visual-claim-review.md` — only if visual/packaging materials were supplied.

Counts must reconcile. Distinguish unique claims from repeated occurrences. Link every substantive verdict to the exact source and locator.

## Publication-readiness recommendation

Return one of:
- `BLOCKED` — a central factual claim is false, misleading or materially unresolved.
- `REVISION_REQUIRED` — fixable important claims or qualifications remain.
- `READY_FOR_CREATOR_REVIEW` — no blocking factual issue found within the stated audit coverage.
- `NOT_AUDITED` — source, version or evidence access was insufficient.

Never use “fact-checked and safe to publish” as a blanket certification. The creator decides whether to publish.

## Failure handling

- Changed script after audit: mark prior audit STALE; re-audit changed claims and dependencies.
- Inaccessible source: record the failed access and mark UNVERIFIED.
- Conflicting reliable sources: present the conflict and its impact.
- Incomplete visual coverage: state that visual claims were not fully reviewed.
- Missing date/region/definition: narrow wording or block the claim.

## Acceptance tests

1. Every material factual claim has a stable ID and exact location.
2. Event date, publication date and reporting period are not conflated.
3. Ownership and operator roles are checked separately.
4. Supported wording never exceeds the evidence.
5. Confidence and verdict are separate.
6. No uninspected search snippet receives a SUPPORTED verdict.
7. Source text is not silently modified.
8. Changed scripts invalidate the applicable prior audit.

## Provenance and adaptation

Adapted independently from `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/fact-check/SKILL.md`, MIT. Material changes: narrowed the audit to SIKE Systems infrastructure reporting; added ownership/operations distinctions, engineering and economic figure checks, documentary map/footage risks and freshness triggers. The upstream reference remains quarantined in `skills/external/youtube-creator/`.

## Changelog

- 0.1.0 — Initial claim-level script and visual audit workflow.
