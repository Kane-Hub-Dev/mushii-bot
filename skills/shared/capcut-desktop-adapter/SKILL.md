---
name: capcut-desktop-adapter
version: 0.1.0
status: DRAFT
scope: shared
application: CapCut Desktop
application_version: UNKNOWN
channels:
  - sike-systems
  - sike-cinema
  - kane-decoding
---

# MUSHII Shared CapCut Desktop Adapter

## 1. Purpose

Convert an approved Scene Intelligence and Visual Production package into an actionable CapCut Desktop assembly plan. This adapter provides the common editing workflow for SIKE Systems, SIKE Cinema, and KANE DECODING while keeping their creative identities and project data isolated.

It is an instruction and timeline-planning skill. It does not control CapCut, import media, edit the user's project, render, export, upload, or publish by itself.

## 2. Application facts and limits

- Creator's selected editor: CapCut Desktop.
- Exact installed version: UNKNOWN.
- Operating system: UNKNOWN until the creator confirms or supplies a screenshot.
- Therefore, do not assume current menu names, keyboard shortcuts, SRT import path, track behavior, codec support, caption features, export settings, or UI layout.
- Use stable editing concepts and verify any version-sensitive step against the creator's current screen or official documentation for that version.
- When exact UI actions are required, guide one action at a time and wait for the creator to confirm the visible result.

## 3. Required project inputs

- channel_id: one of the approved channel IDs;
- project_id and deliverable_id;
- approved script version and creator approval state;
- validated SRT and current scene/shot blueprint;
- Scene Intelligence matrix and approved shot cards;
- verified media inventory with actual filenames and asset status;
- actual narration audio if supplied;
- creator's CapCut Desktop version/OS or current screenshot for exact UI instructions;
- target delivery requirements, when known.

Missing optional information must be marked UNKNOWN or PENDING. Do not infer file paths, names, asset presence, frame rate, aspect ratio, resolution, delivery codec, or the creator's CapCut version.

## 4. Channel isolation

This shared adapter handles editing mechanics only. It must load exactly one channel's project record and pass through the approved visual plan:
- SIKE Systems: evidence-first documentary visuals and approved labels/maps/diagrams.
- SIKE Cinema: locked screenplay, P04/P05 continuity and P06 asset rules.
- KANE DECODING: source-backed finance education and approved 2.5D visual direction.

Never copy style, source material, private project assets, brand rules, or audience assumptions between channels. If channel_id or project_id is absent or inconsistent, return CHANNEL_MISMATCH or MISSING_PROJECT_ID.

## 5. Preflight and non-destructive project setup

Before assembly:
1. Confirm channel_id, project_id, deliverable_id, approved script version, SRT version, and Scene Intelligence package version.
2. Confirm all source media exists using the supplied manifest; distinguish VERIFIED, SUPPLIED, GENERATED, APPROVED, PENDING, MISSING, and UNKNOWN.
3. Check file ownership, permission/licence status, media properties, and project association.
4. Recommend a folder structure without moving or renaming the creator's files automatically:
   - 01_Project
   - 02_Main_Video
   - 03_Overlays_Graphics
   - 04_Images_Maps
   - 05_Voiceover
   - 06_Dialogue
   - 07_Music
   - 08_SFX_Ambience
   - 09_Subtitles
   - 10_Exports
   - 11_Reports_Approvals
5. Use versioned copies and stable scene/shot IDs.
6. Record unresolved dependencies before opening the editing workflow.

Do not overwrite original assets, delete media, or reorganize the creator's filesystem without explicit approval.

## 6. Timing and narration synchronization

Distinguish three artifacts:
- approved script = intended wording;
- actual audio = performed narration;
- returned SRT = subtitle text and timestamp reference.

Rules:
- Use the validated SRT as the available timing reference when the audio file is not supplied.
- If actual audio is supplied and can be inspected, use the recording's audible phrase boundaries and pauses as the final narration timing anchor.
- Do not assume SRT timing proves waveform sync.
- Do not stretch, time-remap, cut, or rewrite narration to conceal a script/SRT/audio mismatch without creator approval.
- Preserve original SRT and audio. Use versioned working copies for any approved correction.
- Do not force every visual cut to a subtitle boundary; cut based on narration meaning and shot purpose.
- Keep deliberate pauses and visual-only intervals explicit in the timeline plan.

Return VOICEOVER_NOT_SUPPLIED, SRT_NOT_VALIDATED, VOICEOVER_SRT_MISMATCH, or AUDIO_SYNC_NOT_VERIFIED when applicable.

## 7. Timeline and track plan

Build an edit decision list in chronological order. Each row includes:
- scene_id and shot_id;
- SRT cue IDs;
- source asset filename(s) and status;
- intended timeline start/end and duration;
- visual purpose and framing;
- main video / overlay / graphic / caption layer;
- narration and dialogue reference;
- music, ambience, and SFX notes;
- transition and reason;
- continuity and evidence references;
- approval and QC status.

Recommended logical tracks/layers:
- primary scene video;
- secondary video/cutaways;
- images, maps, graphics and labels;
- captions/subtitles;
- creator narration;
- dialogue;
- sound effects;
- ambience;
- music.

Actual layer behavior and naming may vary by CapCut version. Keep audio elements separate when practical. Do not bake music into the original narration source.

## 8. SRT and caption workflow

- Validate SRT before importing or recreating captions.
- Preserve original numbering, text, timestamps and language.
- Confirm that the installed CapCut version supports the required subtitle workflow before giving import steps.
- If the current version's SRT import support or route is unknown, request a screenshot/version confirmation or provide a software-neutral caption plan; do not invent a manual workaround.
- After captions are placed, review first, middle, last and all flagged cues.
- Check line breaks, spelling, language, reading speed, safe margins, visual overlap and timing.
- Use the approved channel style guide for caption treatment; do not invent channel branding.

## 9. Assembly procedure

Prepare the edit in this order:
1. Create/open the creator's project using verified CapCut controls.
2. Confirm project canvas/aspect ratio only after the delivery requirement is known.
3. Import verified assets using the workflow verified for the installed version.
4. Place actual narration audio when supplied; otherwise use SRT-derived scene windows as provisional timing references.
5. Place the primary visual clips and stills in approved shot order.
6. Add maps, labels, diagrams, graphics and captions as controlled overlays.
7. Add dialogue, ambience, SFX and music on separate layers where practical.
8. Add transitions only when justified by the approved visual plan.
9. Inspect scene boundaries, cue coverage, continuity and audio masking.
10. Save a versioned project copy before major revisions.

For interactive guidance, issue a single action card at a time:
- ACTION ID and objective;
- starting screen/state;
- one clearly described user action;
- expected visible result;
- verification check;
- safe recovery or Undo route, only if verified;
- STOP condition if the screen differs.

## 10. Export and final QC

Do not assume export settings. Confirm the platform and delivery specification, then inspect the available CapCut export controls or official documentation for the installed version.

Record:
- resolution and aspect ratio;
- frame rate;
- format/container and codec;
- audio settings;
- subtitle burn-in/sidecar choice;
- filename and destination;
- any platform-specific requirements.

After the creator supplies the exported file, perform supported checks and mark each PASS, FAIL, or NOT VERIFIED:
- duration and start/end integrity;
- missing/offline media;
- black/frozen frames and visual gaps;
- voice intelligibility, clipping, abrupt cuts and masking music;
- subtitle timing and readability;
- resolution, aspect ratio and frame rate;
- final scene, end card and credits;
- agreement with approved script, scene blueprint and channel visual rules.

Do not mark export complete merely because the creator selected an Export command. Do not claim MUSHII performed the export.

## 11. Output contract

Return:
1. CapCut preflight report.
2. Project folder/asset organization plan.
3. Timeline decision list and track map.
4. SRT/voice-over timing and discrepancy report.
5. Scene and shot placement instructions.
6. Caption and overlay plan.
7. Audio-layer and sound-design plan.
8. One-action-at-a-time beginner cards when requested.
9. Export requirements and version-verification notes.
10. QC checklist with PASS / FAIL / NOT VERIFIED.
11. Creator approvals, unresolved items, provenance and change log.

Each artifact must carry channel_id, project_id, deliverable_id, script version, SRT version, adapter version and creator approval state.

## 12. Failure states

- MISSING_PROJECT_ID
- CHANNEL_MISMATCH
- SCRIPT_NOT_APPROVED
- SRT_NOT_VALIDATED
- ASSET_MISSING
- ASSET_RIGHTS_UNKNOWN
- VOICEOVER_NOT_SUPPLIED
- VOICEOVER_SRT_MISMATCH
- AUDIO_SYNC_NOT_VERIFIED
- APP_VERSION_UNKNOWN
- UI_MISMATCH
- DELIVERY_SPEC_UNKNOWN
- EXPORT_NOT_VERIFIED
- NEEDS_CREATOR_DECISION

## 13. Approval and safety

- Creator controls editing, project changes, export, uploads, scheduling and publishing.
- No destructive operation, paid action, external upload, or publication without specific creator approval.
- Do not upload unpublished scripts, personal voice recordings, SRT files, project assets or credentials to public repositories.
- Do not share project content across channel workspaces.
- Do not claim work was performed unless there is execution evidence.

## 14. Acceptance tests

1. All three approved channel IDs can use the shared editing mechanics without cross-channel asset or style leakage.
2. A missing CapCut version does not produce invented menu names or keyboard shortcuts.
3. SRT-only input does not pass audio waveform synchronization.
4. Actual supplied audio may be inspected only when a supported capability is available; otherwise disclose the limitation.
5. Every scene/shot has asset provenance and a timeline reference.
6. An SRT import route is not claimed until verified for the installed version.
7. Unapproved script/audio corrections are never applied.
8. Export checks without the exported file are NOT VERIFIED.
9. The creator's original assets remain unchanged.
10. No upload, publication or destructive project operation occurs without explicit permission.

## 15. Changelog

- 0.1.0 — Initial shared CapCut Desktop adapter for channel-isolated editing mechanics.
