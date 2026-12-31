---
name: sike-cinema-capcut-desktop-adapter
version: 0.2.0
status: DRAFT
channel: sike-cinema
application: CapCut Desktop
application_version: UNKNOWN
---

# SIKE Cinema — CapCut Desktop Editing Adapter

## 1. Purpose and scope

Provide SIKE Cinema-specific continuity and production rules on top of the shared `skills/shared/capcut-desktop-adapter/SKILL.md`. Use the shared adapter for common CapCut Desktop preflight, timeline, SRT, voice-over, action-card, and export mechanics. This adapter adds Cinema-specific requirements and must not duplicate or contradict the shared editing mechanics.

Provide a practical CapCut Desktop handoff for SIKE Cinema projects. This adapter turns an approved edit decision list, creator-recorded voice-over, validated SRT, and verified media inventory into beginner-friendly editing actions and professional timeline notes.

This is an application adapter, not a replacement for the shared Editing Director or Voice-over & SRT Director. It is SIKE Cinema scoped and must not load SIKE Systems or KANE DECODING private project context.

## 2. Shared adapter inheritance\n\nThe shared CapCut Desktop adapter is the base for all editing mechanics. When the shared and Cinema-specific instructions differ, keep shared mechanics and apply the stricter SIKE Cinema screenplay/continuity constraints. Do not access SIKE Systems or KANE DECODING project files.\n\n## 3. Current application facts

- Selected editor: CapCut Desktop.
- Exact installed version: UNKNOWN.
- Operating system: UNKNOWN until creator confirms or supplies a screenshot.
- Therefore, do not assume exact menu names, button positions, keyboard shortcuts, supported codecs, subtitle import behavior, or export options.
- Prefer stable concepts and verify UI labels against the creator's visible screen before giving version-sensitive clicks.

## 4. Required inputs

- channel_id = sike-cinema
- project_id and Master Film ID
- locked P03 script version and approval state
- P05 continuity blueprint and P06 generated-asset package
- verified asset inventory with actual filenames and media properties
- approved narration version and creator-recorded voice-over file, if recorded
- received/validated SRT file, if available
- target aspect ratio, resolution, frame rate, and delivery platform when confirmed
- creator's current CapCut Desktop screen or version details for exact click-by-click guidance

Missing inputs must be listed; never invent asset filenames or assume an SRT has been imported.

## 5. Preflight and project organization

Before editing:
1. Confirm project ID, channel, locked script version, and current editing package version.
2. Keep original assets untouched. Work from copies or references in a project workspace.
3. Create a clear project folder structure:
   - 01_Project
   - 02_Video
   - 03_Images
   - 04_Voiceover
   - 05_Dialogue
   - 06_Music
   - 07_SFX_Ambience
   - 08_Subtitles
   - 09_Exports
   - 10_Reports_Approvals
4. Use filenames that preserve scene/cut IDs and versions.
5. Before importing, check that expected files exist and that no file belongs to another channel/project.
6. Ask the creator to create/open a CapCut project and confirm the visible project workspace. Do not claim the project has been created by MUSHII.

## 6. Timeline assembly order

Use the following logical track plan. Actual track names and available track behavior may differ by CapCut version.

- Base video: primary scene clips in approved chronological order.
- Overlay video/image: approved inserts, cutaways, graphics, and visual effects.
- Voice-over: creator-recorded narration, kept as a distinct audio layer.
- Dialogue: separate dialogue clips where present.
- Sound effects and ambience: separate layers where practical.
- Music: separate layer, mixed so it does not mask speech.
- Captions/subtitles: imported SRT or CapCut caption track, depending on verified version support.

Do not bake music into the creator's dry voice-over source. Preserve original audio assets and use non-destructive edits where possible.

## 7. Voice-over-first synchronization workflow

1. Identify the approved narration version and the corresponding recording filename.
2. Listen/inspect the supplied recording when supported; do not assume the recording matches the script.
3. Place the creator's voice-over on its own audio layer as the timing anchor for narration-led scenes.
4. Use the validated SRT as a subtitle timing reference, not as proof of audio accuracy.
5. Compare SRT cue boundaries with audible phrase starts/ends when actual audio inspection is available.
6. Align visual cuts to narration meaning, approved scene IDs, and P05 timing guidance. Do not force every cut to a subtitle boundary.
7. Preserve intentional pauses, breaths, and dramatic silence where they serve the approved direction.
8. If narration and SRT differ, stop at the flagged cue and ask the creator whether to correct the SRT, re-record, or approve a deliberate performance variation.
9. Check opening, middle, ending, and every suspected drift point.
10. Keep a sync report with cue number, timecode, observed issue, proposed correction, and approval status.

If only SRT is supplied, perform structural and script-text checks only. Mark waveform/audio synchronization as NOT VERIFIED.

## 8. SRT and caption workflow

- Preserve the original received SRT unchanged.
- Use the validated, versioned SRT for the editing project.
- Before import, verify numbering, timestamp syntax, monotonic timing, positive cue durations, and language.
- Confirm CapCut's SRT import support and current import route for the installed version before providing exact clicks.
- If direct SRT import is unavailable or changed, do not invent a workaround. Ask for a screenshot/version and provide an approved alternative only after verification.
- After import, inspect the first cue, a middle cue, the final cue, and every flagged cue.
- Check line breaks, spelling, punctuation, reading speed, safe margins, and overlap with essential visuals.
- Apply a consistent subtitle style only after the channel's approved style guide is available. Do not invent a new SIKE Cinema brand treatment.
- Keep subtitle text faithful to the approved narration. Do not auto-rewrite for style.

## 9. Beginner action-card format

Give one action at a time. Each card must include:

- **ACTION ID and objective**
- **Starting state** — what the creator should see
- **Action** — concise click/type/drag instruction
- **Expected result** — visible confirmation
- **Check** — how to verify success
- **If different** — stop and request a screenshot; do not guess
- **Undo/recovery** — safe non-destructive recovery where known

Never deliver a long chain of unverified UI actions. Wait for the creator to confirm the expected result before advancing when guiding interactively.

## 10. Export and quality control

Do not assume export settings. First confirm delivery requirements and the actual options exposed by the creator's CapCut version.

Before export:
- verify project aspect ratio and resolution against the approved delivery target;
- verify frame rate against source/project requirements;
- inspect the start and end of every scene;
- check missing media, offline assets, unintended black frames, frozen frames, and gaps;
- listen for clipping, abrupt cuts, silence, masking music, and voice-over drift;
- verify subtitle sync and readability;
- verify final scene, end card, and credits;
- confirm music/footage licensing and required attribution.

After export, inspect the actual exported file if it is supplied and supported. Report each QC item as PASS, FAIL, or NOT VERIFIED. Never mark an export complete merely because the creator clicked Export.

## 11. Output contract

Return a versioned CapCut Editing Handoff containing:
1. Preflight and missing-input report.
2. Project folder and media organization plan.
3. Timeline/track map.
4. Voice-over and SRT synchronization map.
5. Scene-by-scene action cards.
6. Subtitle styling and placement specification.
7. Audio balance and sound-design notes.
8. Export specification, confirmed or pending.
9. Final QC checklist and unresolved issues.
10. Version, provenance, and creator approvals.

All artifacts must include channel_id, project_id, Master Film ID, source script version, adapter version, and status.

## 12. Failure handling

- `APP_VERSION_UNKNOWN`: use conceptual instructions only; request version/screenshot for UI-specific actions.
- `UI_MISMATCH`: stop, request screenshot, and revise the action card.
- `MEDIA_MISSING`: list the missing filename and block the dependent action.
- `SRT_INVALID`: preserve source and return a validation report.
- `VOICEOVER_SRT_MISMATCH`: list cue-level differences; request creator decision.
- `DELIVERY_SPEC_UNKNOWN`: do not invent export settings.
- `CHANNEL_MISMATCH`: reject the asset/project and do not import it.

## 13. Safety and approval

The creator controls recording, script changes, editing decisions, export, and publication. No destructive media operations, paid services, upload, scheduling, or publication without explicit approval. Never upload private voice recordings, SRT files, project assets, or credentials into public GitHub. This skill does not authorize voice cloning or synthetic imitation of the creator.

## 14. Tests

### Happy path
Given a locked SIKE Cinema project, verified media, creator voice-over, validated SRT, and confirmed delivery target, produce a track map, sync plan, and one-action-at-a-time CapCut guide.

### Missing input
Given no CapCut version and no screenshot, provide conceptual workflow only and return APP_VERSION_UNKNOWN for exact UI actions.

### Failure / unsafe input
Given an SRT from another project or an asset tagged to another channel, reject it and return CHANNEL_MISMATCH or project mismatch without importing it.

### Additional checks
- SRT-only input never passes audio waveform synchronization.
- Original voice-over and SRT remain immutable.
- UI mismatch pauses guidance rather than guessing.
- Export settings remain pending until confirmed.
- Every edit instruction references an approved scene/cut ID.

## 15. Changelog

- 0.1.0 — Initial CapCut Desktop adapter draft; exact application version and OS remain unconfirmed.\n- 0.2.0 — Made the shared CapCut Desktop adapter the common editing-mechanics layer; retained Cinema-specific continuity and screenplay safeguards.
