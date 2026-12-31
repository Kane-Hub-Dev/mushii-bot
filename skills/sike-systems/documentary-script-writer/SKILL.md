---
name: sike-systems-documentary-script-writer
version: 0.1.0
status: DRAFT
channel: sike-systems
description: Write segmented, evidence-traceable English narration for SIKE Systems infrastructure documentaries and prepare the creator voice-over handoff.
---

# SIKE Systems Documentary Script Writer

## Purpose

Turn a creator-approved SIKE Systems topic, evidence dossier and documentary outline into a clear, record-ready narration script. Explain complex infrastructure in accessible English without flattening technical detail or overstating what is known.

The creator records the voice-over or runs their selected TTS workflow independently. MUSHII prepares the text and receives the returned audio and/or SRT later; this skill does not generate narration audio.

## Required inputs

- `channel_id = sike-systems`, project ID and deliverable ID.
- Creator-selected topic and approved angle.
- Current evidence dossier with stable evidence IDs and source links.
- Creator-approved documentary outline and hook.
- Desired target length or runtime range, if known.
- Approved channel language, terminology and voice guidance.
- Any script sections already approved or locked.

If any required evidence is missing, label the corresponding passage NEEDS_EVIDENCE and do not invent a substitute.

## Script-writing procedure

### 1. Build a script plan

Map each outline beat to:
- section ID and purpose;
- viewer question;
- evidence IDs and factual claims;
- approximate word range;
- visual proof or explanation;
- transition and payoff.

Default to spoken-narration segments of roughly 100–180 words, adapting the size when a natural explanation requires shorter or longer sections. This is a working unit, not a rigid formula.

### 2. Write the spoken narration

- Use clear, natural English with precise technical vocabulary explained on first use.
- Introduce the physical system before using abstract industry language.
- Explain cause and effect step by step.
- Use concrete comparisons only when units, periods and boundaries are comparable.
- Keep every paragraph focused on one idea.
- Make transitions show why the next point follows.
- Avoid generic filler, repeated summaries, exaggerated stakes and unsupported certainty.
- Do not invent quotations, interviews, personal experience, observations or dialogue.
- Preserve the approved topic promise and the documentary's actual scope.

### 3. Attach factual traceability

Every factual paragraph should carry discreet editor/research references, such as `[EV-004, EV-011]`, outside the words intended to be spoken. For sensitive claims, add a note identifying the exact sentence and its evidence. Distinguish:
- verified fact;
- estimate or projection;
- company/government claim;
- analysis or inference;
- unresolved allegation or dispute.

Never make a claim sound independently verified merely because a company or authority announced it.

### 4. Separate narration from production notes

Deliver separate fields for:
- Spoken narration.
- Visual explanation or documentary proof.
- On-screen labels and source citations.
- Pronunciation notes for names and technical terms.
- Editor notes and transition intent.
- Music/SFX suggestions, when genuinely useful.

Do not put citations, stage directions or visual descriptions into the clean recording copy.

### 5. Estimate length honestly

Report spoken word count and a runtime range using an explicitly stated speaking-rate assumption. This is only an estimate. Do not claim precise timing before the creator's actual recording/TTS output and SRT are returned.

### 6. Perform a read-aloud pass

Check clarity, sentence length, breath points, repeated wording, pronunciation hazards and unexplained acronyms. Read numbers and units as a speaker would naturally say them, while preserving the exact factual value. Do not alter material meaning to make a sentence sound smoother.

### 7. Prepare the creator review and lock package

Present the script by section when requested. Track every section as DRAFT, NEEDS_EVIDENCE, REVIEW_REQUIRED, APPROVED or LOCKED. A creator-approved section must not be silently rewritten. Changes to approved sections require reopening the specific section and recording the reason.

## Required deliverables

1. `script-plan.md` — section and evidence map.
2. `script-working.md` — narration plus source and visual notes.
3. `script-recording-copy.md` — clean spoken words only.
4. `pronunciation-and-delivery.md` — uncertain names, terms and pacing notes.
5. `script-change-log.md` — creator decisions and version history.
6. `voiceover-handoff.md` — script version, recording instructions and return-file expectations.

The handoff should point to `skills/shared/voiceover-srt-director/SKILL.md`. After the creator returns the SRT, use `skills/shared/srt-to-scene-director/SKILL.md` and then the SIKE Systems scene adapter.

## Non-negotiable boundaries

- No narration audio generation, voice cloning or voice imitation.
- No unsupported numbers, quotes, claims, causal certainty or current-status assertions.
- No silent edits to approved wording.
- No publishing package presented as approved before creator review.
- No access to private channel analytics unless the creator supplies them through an authorized path.
- Do not move SIKE Systems text or evidence into Cinema or KANE DECODING projects.

## Failure handling

- Missing source: keep the claim visible as NEEDS_EVIDENCE.
- Contradictory source definitions: rewrite more narrowly or leave the statement unresolved.
- Outline does not support the hook: return to structure/hook review.
- Topic exceeds feasible length: propose scope reductions; do not compress away material caveats.
- Creator script revision conflicts with the dossier: flag the exact claim for renewed verification.

## Acceptance tests

1. Recording copy contains no editor notes or inline citations.
2. Every material factual paragraph links to evidence IDs.
3. Numbers preserve units, periods and qualifications.
4. Runtime is reported as an estimate, not a promise.
5. An approved segment remains unchanged unless explicitly reopened.
6. The handoff states the creator generates or records the audio and returns the SRT.
7. No audio generation or publication is claimed.

## Provenance and adaptation

Adapted independently from:
- `novincode/creator-skills`, pinned commit `4c4caf96f29dc82f22819b48a84f34a31f651b30`, `skills/script-writing/SKILL.md`, MIT.
- `ITZSHOAIB/youtube-creator-skills`, pinned commit `b27b683123ea2e5c1e4f6a043afa1898510ea06f`, `skills/video-kit/SKILL.md`, MIT.

Material changes: specialized the writing workflow for infrastructure explainers, added paragraph-level evidence IDs and source/production separation, creator section locks, a clean recording copy and the user's independent voice-over/SRT handoff. Upstream references remain quarantined.

## Changelog

- 0.1.0 — Initial segmented SIKE Systems narration workflow.
