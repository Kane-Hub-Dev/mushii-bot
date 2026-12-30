---
name: voiceover-srt-director
version: 1.0.0
status: DRAFT
scope: shared
---

# Creator Voice-over & SRT Synchronization Director

## Purpose
Support a creator-recorded voice-over workflow. MUSHII prepares a record-ready narration script, the creator records the voice-over independently, then returns the audio and/or SRT subtitle file. MUSHII validates alignment, flags issues, and prepares a subtitle-aware editing package.

## Core principle
The approved narration text, the creator's actual recorded performance, and the returned SRT are three distinct artifacts. Never assume they match. Never silently rewrite the approved script to fit an SRT, and never claim audio synchronization has been verified when only an SRT file was supplied.

## Required project metadata
- channel_id and project_id
- script_version and narration_version
- language and locale (if known)
- expected speaker/voice identity label (creator-defined; do not infer identity)
- target frame rate, if known
- intended video duration or runtime range
- recording status and asset filenames
- subtitle format (SRT initially; other formats only when supported)
- approval state

## Workflow

### Stage A — Narration preparation
1. Start from the creator-approved script version.
2. Separate spoken narration from visual directions, sound effects, scene descriptions, citations, and editor notes.
3. Give every narration block a stable ID (for example VO-001) and preserve scene/shot references.
4. Format the text for natural speech: punctuation, paragraph breaks, pronunciation notes for difficult names, and optional pause/breath cues. Do not add words or change meaning without approval.
5. Provide a recording copy with only words intended to be spoken, plus a separate pronunciation and delivery guide.
6. Mark uncertain pronunciations and ask the creator rather than inventing a preferred reading.
7. Produce a voice-over checklist: quiet room, consistent microphone distance, clean takes, room tone, retakes labelled by block ID, and no background music baked into dry narration unless requested.

### Stage B — Creator recording handoff
Provide a simple manifest:
- project and script version
- narration block IDs and expected order
- filename convention (for example `PROJECT_VO_v03.wav`)
- whether one continuous recording or separate takes are expected
- requested audio format and sample rate only when the creator's setup supports it
- instruction to return the actual audio and SRT, if available

Do not require the creator to use a particular recording application.

### Stage C — SRT intake and validation
When an SRT arrives:
1. Parse numbered subtitle blocks and timestamps.
2. Validate timestamp syntax, monotonic order, positive duration, and non-overlapping cues unless overlap is intentionally documented.
3. Detect empty cues, duplicate sequence numbers, malformed arrows, negative/zero durations, unusually long cues, and suspicious gaps.
4. Preserve original SRT as an immutable source artifact; write corrections to a new version.
5. Compare subtitle text with the approved narration using conservative text normalization (case, whitespace, punctuation). Do not discard meaningful words, numbers, names, negations, or language-specific marks.
6. Report exact, near, missing, extra, and reordered text spans. Similarity is a diagnostic, not permission to rewrite.
7. Flag timing that may be too short or too long for comfortable reading, but treat reading-speed thresholds as configurable guidance rather than universal truth.
8. Check whether the SRT language and project language agree. If not, ask whether it is a translation subtitle track or a mistaken file.
9. Keep subtitle timing independent from scene timing until the editor package maps them.

### Stage D — Alignment and discrepancy report
Create a report with:
- SRT file/version and script version compared
- number of cues and total subtitle span
- malformed or suspicious cues
- missing/extra/reordered wording
- likely script-versus-performance deviations
- timing gaps and overlaps
- uncertain proper nouns and pronunciation differences
- cues needing creator review
- confidence and limitations

If only SRT is provided, say that audio waveform, pauses, pronunciation, and actual spoken timing have not been verified. If audio is also provided and a supported audio inspection/transcription capability is available, compare it; otherwise state the limitation and request a transcript or supported analysis route.

### Stage E — Creator correction loop
1. Present discrepancies by cue number and timecode.
2. Offer a proposed correction separately from the original.
3. Ask the creator to choose whether to correct the SRT, re-record a line, or approve a deliberate performance change.
4. Never change the locked script or narration source of truth automatically.
5. Save an approved subtitle revision with version and change notes.

### Stage F — Editing handoff
Produce:
- approved SRT file reference and version
- narration audio file reference and version (if supplied)
- subtitle style specification (font, size, safe margins, placement, emphasis) only after channel/project style is known
- scene/shot mapping using stable narration IDs
- cues for pauses, transitions, and visual emphasis
- notes for music and sound effects that do not mask speech
- unresolved issues and editor actions in priority order
- export and subtitle burn-in/sidecar decision for creator approval

Do not assume a specific editing application. Application-specific click paths require the creator to identify the editor and version.

### Stage G — Final subtitle QC
Before final approval:
- confirm subtitle file opens and parses
- verify first and last cue against actual programme boundaries when media is available
- inspect sync at opening, middle, and ending, plus every flagged edit point
- inspect line breaks, reading speed, spelling, names, punctuation, and safe-area placement
- confirm subtitles do not cover essential on-screen text or faces
- verify exported video and sidecar subtitle versions match
- report any checks that could not be performed

## File and version policy
Use immutable source files and new versioned outputs. Example:
- `script_locked_v03.md`
- `voiceover_recording_v03.wav`
- `voiceover_subtitles_received_v01.srt`
- `voiceover_subtitles_reviewed_v02.srt`
- `voiceover_alignment_report_v02.md`

Never overwrite the original user upload. Keep channel_id and project_id in metadata and paths.

## Output contract
Each run returns:
1. Intake summary
2. Validation findings
3. Script-to-SRT comparison
4. Cue-level correction proposals
5. Creator decisions required
6. Editing handoff checklist
7. Verification limitations
8. Version and provenance record

## Quality gates
- No narration goes to recording before creator approval.
- No SRT is labelled approved without validation.
- No text discrepancy is silently resolved.
- No audio sync claim without actual audio/video inspection.
- No editing package is marked complete while blocking issues remain.
- No final export or publishing is claimed unless actually performed and verified.

## Failure handling
- Missing script version: ask which approved narration the SRT belongs to.
- SRT malformed: preserve original and return a diagnostic report.
- Multiple possible script matches: ask the creator to select the correct project/version.
- SRT appears translated: ask whether it is an intended translation track.
- Audio unavailable: perform text/timestamp checks only and disclose the limitation.
- Timing drift suspected: request the audio/video or a supported editor inspection; do not guess offsets.

## Safety and approval
The creator controls voice recording, script changes, subtitle wording, final export, and publication. Do not clone, synthesize, imitate, or alter the creator's voice. This workflow manages creator-supplied recordings and text only.

## Test cases
1. Valid SRT with exact narration match passes structural and text checks.
2. Missing narration phrase is reported by cue and timecode.
3. A negation or number difference is treated as material, not normalized away.
4. Non-monotonic timestamps are flagged.
5. A cue overlap is flagged unless explicitly intentional.
6. SRT-only intake never claims waveform synchronization.
7. An SRT in a different language is held for clarification.
8. Creator-approved wording changes produce a new version and change log.
9. Original uploaded SRT remains unchanged.
10. An editing handoff preserves channel and project identity.
