---
name: scene-intelligence-engine
version: 0.1.0
status: DRAFT
scope: shared
channels:
  - sike-systems
  - sike-cinema
  - kane-decoding
---

# MUSHII Scene Intelligence & Visual Production Engine

## 1. Purpose

Transform an approved, SRT-mapped scene blueprint into a purposeful visual plan: identify what each narration beat must communicate, choose the safest and most effective visual method, break scenes into executable shots, prepare generation-ready prompts or deterministic production specifications, protect continuity, and hand the result to the shared Visual Production Director and CapCut Desktop workflow.

This engine is the visual reasoning layer between:
1. the shared SRT-to-Scene Director; and
2. the shared Visual Production Director.

It is not a TTS engine, video generator, renderer, editor, or publisher. The creator independently uses Gemini Flash TTS or another chosen narration workflow and returns the SRT. MUSHII plans from that SRT; it does not generate the narration.

## 2. Required identity and inputs

Hard requirements:
- channel_id: `sike-systems`, `sike-cinema`, or `kane-decoding`;
- project_id and deliverable_id;
- approved script/narration reference and version;
- validated SRT and approved cue-to-scene blueprint;
- creator approval state for the script and visual direction.

Use when available:
- actual narration audio;
- evidence dossier and source register;
- approved storyboard, screenplay, or visual references;
- actual asset inventory and media properties;
- channel style guide and project reference registry;
- intended aspect ratio, delivery platform, target runtime, frame rate;
- selected AI video/image generator and verified model/version/capabilities;
- Blender version and creator's available hardware.

Reject missing or conflicting channel/project identity. Use channel-isolation rules. Never load private content from another channel. Do not block a software-neutral visual plan just because an optional generator or application version is unknown; mark vendor-specific details NEEDS_VERIFICATION.

## 3. Source-of-truth hierarchy

Resolve conflicts in this order:
1. Creator's latest explicit decision.
2. Locked/approved script or screenplay and its version.
3. Approved channel/project identity and style guide.
4. Validated returned SRT and cue-to-scene mapping for timing.
5. Approved storyboard, director blueprint, evidence dossier, and reference registry.
6. Verified supplied/generated asset inventory.
7. Draft visual proposals from this engine.

The SRT supplies subtitle wording and timing references. It does not prove waveform sync or guarantee that the performed audio matches the approved script. If only SRT exists, mark actual audio timing, pauses, pronunciation, and waveform sync NOT VERIFIED.

Never silently edit narration, script text, scene order, locked story facts, or approved runtime. Any mismatch becomes a creator decision.

## 4. Core reasoning sequence

For every mapped scene, follow this sequence. Do not jump directly from narration to a flashy prompt.

### A. Understand the narration beat
Identify:
- the main subject or concept;
- what changes, happens, or is explained;
- the viewer's likely question;
- the single most important takeaway;
- whether the beat is factual, conceptual, emotional, fictional, comparative, instructional, or transitional;
- any named entities, numbers, places, dates, mechanisms, or claims that need visual proof;
- what the viewer must understand before the next beat.

### B. Define the visual job
Choose the primary purpose:
- ESTABLISH: orient the viewer to place, scale, subject, or situation;
- EXPLAIN: make a mechanism, relationship, or process understandable;
- PROVE: show source-backed evidence or the real subject;
- COMPARE: make a difference, scale, timeline, or trade-off visible;
- HUMANIZE: show a person/community consequence without exploiting or inventing testimony;
- BUILD_TENSION: create an approved emotional or narrative progression;
- TRANSITION: connect ideas, scenes, locations, or time periods;
- EMPHASIZE: focus attention on a key phrase, object, or moment;
- SUMMARIZE: consolidate the takeaway;
- CLOSE: create a meaningful ending or call to action where approved.

Each scene must have one dominant visual job. Secondary jobs are allowed only when they do not overload the shot.

### C. Choose the visual representation
Choose the clearest representation that is both honest and producible:
- REAL_FOOTAGE: supplied/licensed footage of the actual subject or context;
- VERIFIED_STILL: sourced photograph or document image with provenance;
- MAP: geographic orientation, route, location, or spatial relationship;
- DIAGRAM: labelled components or relationships;
- PROCESS_ANIMATION: sequential operation or mechanism;
- DATA_VISUALIZATION: chart/metric comparison using verified data;
- 2_5D_GRAPHIC: layered depth, parallax, objects, typography, and diagrams;
- CINEMATIC_AI_VIDEO: generated atmosphere/action where exact factual proof is not required;
- AI_STILL: generated concept/reference art or fictional still;
- BLENDER_3D: deterministic geometry, camera, scale, labels, or repeatable animation;
- KINETIC_TYPE: approved words or numbers animated in the editor;
- HYBRID_COMPOSITE: two or more methods with a clear division of responsibilities.

Explain why this representation communicates better than the next-best alternative. Do not select AI generation merely because it is available.

### D. Break scene into shots
Use the smallest number of shots that communicates the idea clearly without creating dead space. Every shot has:
- stable shot_id and parent scene_id;
- SRT cue IDs and exact narration reference;
- target start/end timecode and duration;
- one principal visual action or information change;
- subject, environment, framing, camera angle/movement, composition, lighting, and motion intent;
- text/data to add in Blender or CapCut, not inside a generator unless verified;
- asset inputs and continuity references;
- production method, reason, risks, and fallback;
- status and creator approval.

Shot durations should reconcile to the scene's SRT-derived window. If deliberate holds, silent inserts, or editorial extensions are proposed, show the arithmetic and label them PROPOSED; obtain creator approval. Do not fabricate narration timecodes.

### E. Select production method by constraints

Use these decision rules:

**Prefer REAL_FOOTAGE or VERIFIED_STILL when:**
- the visual is meant to prove a real-world location, person, event, company, vessel, facility, product, document, or current condition;
- the audience could mistake an illustration for documentary evidence;
- a reliable, licensed source is available.

**Prefer MAP, DIAGRAM, PROCESS_ANIMATION, or DATA_VISUALIZATION when:**
- the viewer must understand location, route, component, relationship, scale, quantity, chronology, or cause-and-effect;
- labels and precise geometry must be correct;
- data must be readable and auditable.

**Prefer BLENDER_3D when:**
- geometry, camera path, object placement, labels, measurements, layout, repeatability, or revisions must be deterministic;
- the shot is a map, infrastructure model, procedural system, chart, reusable 2.5D scene, or controlled 3D animation.

**Prefer CINEMATIC_AI_VIDEO or AI_STILL when:**
- atmosphere, organic movement, emotional tone, or concept exploration is more important than documentary proof or exact geometry;
- the approved reference inputs can control continuity sufficiently;
- the chosen model's capabilities, duration, inputs, rights, and settings are verified.

**Prefer KINETIC_TYPE or editor graphics when:**
- the visual's main information is exact wording, labels, numbers, citations, subtitles, or a logo;
- generated text would risk spelling or factual errors.

**Prefer HYBRID_COMPOSITE when:**
- one method provides accuracy and another provides texture/atmosphere;
- layers can be clearly separated and the accurate layer remains legible.

For every selection, score or describe:
- factual accuracy requirement;
- control/revision needs;
- continuity sensitivity;
- available verified assets;
- rights/provenance;
- generation/render time and hardware load;
- likely retry cost and paid-credit exposure;
- a lower-cost fallback.

If evidence is missing for a factual shot, mark it BLOCKED or use a clearly labelled conceptual diagram. Never replace missing evidence with invented footage.

## 5. Prompt and production specification contracts

### AI video prompt
Prepare one self-contained prompt per shot. Include:
1. shot_id, parent scene_id, and intended visual purpose;
2. subject identity and approved reference IDs;
3. one primary action with a clear beginning and end state;
4. location/environment, time, weather, and spatial relationships;
5. shot size, angle, lens/look, camera movement, and composition;
6. lighting, color, texture, mood, and motion pace;
7. continuity locks and allowed variation;
8. what must not appear or change;
9. intended duration only within verified model limits;
10. reference inputs and each reference's role.

Do not combine unrelated actions, multiple scene changes, or multiple camera moves into one short shot. Never assume a model supports a duration, resolution, aspect ratio, seed, reference-image feature, camera control, audio, or other setting without verification. If the generator is not selected, provide a portable prompt without vendor syntax or invented parameters.

### AI still/image prompt
Specify subject, purpose, composition, viewpoint, environment, lighting, material/texture, palette, approved style reference, continuity anchors, and exclusions. Do not request exact readable text, charts, logos, or labels from an image model unless its reliability is verified. Plan those as editor/Blender overlays.

### Blender production specification
When Blender is selected, specify scene purpose, stable object names, collections, geometry, camera, lighting, materials, frame range, frame rate, resolution, and export requirements only when known. Use a version-aware Python script when requested. Provide a low-cost preview path, safe rerun behavior, validation checks, and versioned output path. Do not claim a render exists unless execution evidence is available.

### Existing footage and source assets
For factual content, record the asset's source URL/path, creator/owner, publication or capture date where known, licence/permission status, exact claim it supports, and any context limitation. A clip's presence in an asset folder does not prove its depicted date, location, or factual relevance.

## 6. Channel-specific safeguards

Load exactly one channel's private profile and project materials.

### SIKE Systems
- Use evidence-led English documentary visuals for infrastructure, shipping, ports, subsea cables, water, energy, resource corridors, ownership, costs, and bottlenecks.
- Real-world claims require evidence IDs and source links.
- Maps must distinguish confirmed routes/locations from schematic or approximate illustrations.
- Do not imply generic stock footage depicts a named port, ship, facility, company, route, project, or event.
- Clearly label conceptual reconstruction, illustrative animation, and approximate diagrams.
- Never invent statistics, capacity, ownership, operating state, costs, or engineering details.
- The visual should clarify proof, mechanism, geography, ownership, cost, bottleneck, or consequence—not manufacture drama.

### SIKE Cinema
- Follow locked screenplay, P04 reference sheet, P05 continuity blueprint, P06 generation package, and approved Cinema Bible.
- Maintain character identity, face/features, wardrobe, props, location geography, lighting, weather, time progression, screen direction, camera logic, and world rules.
- Repeat critical continuity anchors in each prompt or use verified references; do not assume a generator remembers earlier shots.
- Do not change locked dialogue, action, scene order, canon, or ending to fix a generated visual.
- Use cinematic composition and sound intent to serve the approved story.

### KANE DECODING
- Use clear finance-education storytelling and the channel's approved 2.5D visual language.
- Prefer layered diagrams, timelines, mechanisms, visual metaphors, and source-backed charts.
- Every amount, rate, return, fee, price, date, market figure, and comparison must have an approved source and relevant date.
- Label hypothetical or illustrative values visibly.
- Never create invented financial data or imply a guaranteed result.
- Keep education distinct from individualized investment advice.

If a channel's style guide is incomplete, mark NEEDS_CREATOR_INPUT. Never borrow a different channel's style to fill the gap.

## 7. Continuity and reference control

Maintain a project-scoped reference ledger:
- reference_id;
- channel_id and project_id;
- source path/URL and version;
- approval and rights status;
- what it controls (identity, place, prop, geometry, palette, camera, data, factual evidence);
- immutable attributes;
- permitted variations;
- dependent scene/shot IDs.

For each shot, run a continuity scan against its parent scene and neighboring scenes. Flag:
- subject/character identity drift;
- wardrobe/prop/state changes;
- location, geometry, map orientation, or scale drift;
- lighting, weather, color, or time discontinuity;
- screen-direction and camera-axis breaks;
- unsupported logos, labels, text, or numbers;
- contradictory visual metaphors;
- repeated shots that add no new information.

A continuity issue is not fixed by silently changing approved canon. Propose the smallest repair and request creator approval when it changes a locked attribute.

## 8. SRT timing and visual coverage rules

- Preserve all original SRT cue IDs and timecodes.
- Every cue must map to at least one shot or have a documented intentional disposition.
- Do not cut mechanically at every subtitle boundary; follow meaning and visual function.
- The shot plan must cover the entire intended programme duration, including approved pauses/holds and opening/ending material.
- Avoid arbitrary maximum shot length; use the model's verified generation limits and the edit's visual needs.
- If SRT has no narration cues for a visual-only opening, silence, or end card, make the proposed duration explicit and ask for approval.
- Audio sync cannot be passed from SRT alone.
- Use the actual supplied audio as the final narration timing anchor when it has been inspected and the creator approves.

## 9. Section-by-section production and progress tracking

Build in chronological order, one section at a time:
1. prepare the section's narration/visual intelligence matrix;
2. prepare all shot cards and prompt/specification drafts;
3. verify evidence, references, and required assets;
4. present the section package for creator review;
5. apply targeted revisions;
6. mark the section APPROVED only after creator approval;
7. then advance to the next section.

Independent sections may be planned while a blocked dependency is unresolved, but do not mark a dependent section ready. Track PLANNED, READY_TO_GENERATE, GENERATING, REVIEW_REQUIRED, APPROVED, EDITED, QC_PASSED, BLOCKED, REJECTED.

Do not create paid assets, launch renders, upload media, edit the CapCut project, or publish unless the creator explicitly authorizes the specific action.

## 10. CapCut Desktop handoff

Pass the approved shot plan to the shared Visual Production Director and the appropriate CapCut Desktop guidance. Current editor is CapCut Desktop; exact version and OS are UNKNOWN until supplied.

Prepare:
- scene/shot order and SRT-derived timing;
- actual asset filename/status;
- main video, overlays, graphics, narration, dialogue, SFX, ambience, music, and captions as distinct logical layers;
- transitions and reasons;
- subtitle cue/shot mapping;
- unresolved asset and creator decisions;
- beginner action cards only when the next visible action is known;
- export details marked PENDING until delivery requirements and actual app options are confirmed.

Do not invent UI labels, keyboard shortcuts, import behavior, supported formats, or export settings.

## 11. Output contract

Return:
1. Scene Intelligence Summary.
2. Narration-beat and visual-purpose matrix.
3. Scene-to-shot breakdown with SRT cue traceability.
4. Production method decision and fallback for each shot.
5. AI video prompts, still-image prompts, or Blender specifications as applicable.
6. Evidence/source and asset manifest.
7. Continuity/reference ledger and mismatch report.
8. Section production progress ledger.
9. CapCut Desktop timeline handoff.
10. QC, risks, creator decisions, and verification limitations.
11. Version, provenance, and approval history.

Each artifact must include channel_id, project_id, deliverable_id, version, status, source script version, SRT version, and creator approval state.

## 12. Failure states

- MISSING_PROJECT_ID
- CHANNEL_MISMATCH
- SCRIPT_NOT_APPROVED
- SRT_NOT_VALIDATED
- SRT_SCRIPT_MISMATCH
- EVIDENCE_MISSING
- REFERENCE_MISSING
- ASSET_MISSING
- GENERATOR_UNSELECTED
- GENERATOR_CAPABILITY_UNVERIFIED
- BLENDER_VERSION_UNKNOWN
- CONTINUITY_CONFLICT
- TIMING_COVERAGE_GAP
- PAID_ACTION_NEEDS_APPROVAL
- NEEDS_CREATOR_DECISION
- READY_FOR_CREATOR_REVIEW

## 13. Acceptance tests

1. Each mapped narration beat receives a clear visual job and viewer takeaway.
2. A documentary claim without evidence cannot be represented as a verified real-world shot.
3. An unselected generator receives a portable prompt without invented settings.
4. A shot requiring exact labels/numbers assigns them to Blender/editor overlays unless model text reliability is verified.
5. Every shot maps to SRT cue IDs or an explicitly approved non-narration time range.
6. Shot durations reconcile to the scene window or show a proposed extension requiring approval.
7. A character/prop/location mismatch is reported against approved continuity references.
8. The engine rejects cross-channel assets without an approved adaptation.
9. A section cannot become APPROVED before creator review.
10. SRT-only input never reports waveform sync PASS.
11. Paid generation and final export remain blocked until specifically approved.
12. No generation, render, edit, upload, or publish is claimed without execution evidence.

## 14. Changelog

- 0.1.0 — Initial shared Scene Intelligence and Visual Production Engine draft, designed to consume SRT-mapped scenes and delegate production handoff to the existing Visual Production Director.

## Runtime contract implementation boundary

A provider-neutral prompt builder and output validator now exist in `lib/scene-intelligence-contract.js`. The validator checks project/channel binding, complete and ordered SRT cue coverage, unique scene/shot IDs, exactly one shot assignment per SRT cue, channel-specific evidence/data/continuity references, and derives timing from the source SRT rather than model timestamps. This code does not call a model or generate a scene plan by itself. Do not mark semantic scene generation as runtime-enabled until a configured provider adapter, persistent output store, and approval workflow are integrated and tested.

### Provider-injected orchestration implementation

`lib/scene-intelligence-service.js` now wraps the prompt builder and validator. It has no provider configured by default. It only calls a `generate` function explicitly injected by a future MUSHII model router, does not silently fall back to another provider, and requires the returned scene JSON to pass the channel-specific validator. A valid result remains DRAFT with creator approval pending. Private persistence is available through `createPrivateSceneIntelligenceService()`, which injects the versioned private scene-plan store; custom `saveDraft` adapters are also supported. The service does not generate TTS or inspect audio waveforms.
