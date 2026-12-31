# MUSHII Skill Catalogue and Simple Activity System

Status: DESIGN / NOT ENABLED
Branch: feature/sike-studio-foundation
Purpose: turn a large specialist skill library into simple, guided activities for the creator.

## Product principle

MUSHII should have many specialist skills internally, but the creator should not need to learn or remember their names. The creator chooses an outcome (for example, "make this week's SIKE Systems video"), and MUSHII runs the relevant skills as a guided workflow.

- Skill = one reusable capability with a clear input and output.
- Workflow = an ordered or conditional sequence of skills.
- Activity = one small creator-facing task with a clear next action.
- Project = persistent workspace containing decisions, files, approvals, versions and progress.
- Review gate = a point where the creator must approve, correct or reject work.

Do not create hundreds of empty skill folders. Add skills in tested, useful batches. Each skill must have a purpose, owner/workspace, input schema, output contract, evidence rules, failure behavior, approval requirements and tests.

## 1. Shared skill packs

### Research and intelligence
- topic discovery and opportunity scoring
- source discovery and source credibility checks
- claim extraction and evidence ledger
- fact checking and contradiction detection
- date and number verification
- competitor and market monitoring
- trend deduplication and freshness checks
- research synthesis and executive briefs
- citation and link auditing
- research-to-story conversion

### Project and business operations
- project intake and brief clarification
- task decomposition and estimation
- milestone and dependency planning
- progress tracking and blocker detection
- decision log and change requests
- risk and cost assessment
- business hypothesis design
- experiment and KPI planning
- retrospective and outcome learning
- daily/weekly reporting

### Writing and language
- audience and angle definition
- outline and narrative structure
- script drafting and segment splitting
- bilingual English/Kinyarwanda translation
- glossary and terminology consistency
- pronunciation guide
- tone and clarity review
- originality and similarity review
- factual-claim review
- creator feedback incorporation

### Media and production
- production brief and shot list
- scene breakdown
- storyboard and visual prompt creation
- asset inventory and naming
- visual continuity checks
- audio/voice-over preparation
- subtitle and SRT preparation
- music and sound-effect cue sheet
- edit decision list (EDL) / timeline instructions
- pacing and retention review
- thumbnail and title packaging
- export settings and final QA

### Documents and delivery
- PDF assembly and validation
- DOCX/XLSX/PPTX generation
- document extraction and structured summaries
- report templates and versioning
- approved file organization
- delivery checklist and notification
- source appendix and evidence pack

### Technical and AI operations
- provider selection and routing
- prompt and skill version management
- model output validation
- API failure and retry handling
- usage and cost accounting
- scheduled task execution
- knowledge indexing and retrieval
- skill evaluation and regression tests
- security and permission checks
- audit logging

## 2. SIKE Systems specialist pack

- physical-system explainer research
- infrastructure map and route analysis
- ownership and control mapping
- supply-chain and dependency mapping
- cost and unit-economics breakdown
- capacity and bottleneck analysis
- historical decision timeline
- primary-source and public-record research
- chart and data visualization brief
- map/diagram storyboard
- 10–14 minute explainer structure
- weekly production plan
- evidence-led thumbnail and title review

Keep the existing SIKE Systems identity and one-video-per-week cadence. Do not turn the channel into generic AI/software tutorials.

## 3. SIKE Cinema specialist pack

- premise and logline development
- original story architecture
- character bible creation
- character reference-sheet specification
- world and location bible
- scene-by-scene screenplay
- emotional arc and dialogue review
- scene continuity ledger
- costume/prop/location/light/time continuity
- shot and camera-language planning
- image/video generation prompt design
- voice and sound direction
- scene assembly and pacing review
- cinematic quality-control pass
- trailer, title and thumbnail packaging

Character identity and continuity must be preserved across scenes unless the creator approves a change. Keep one film every 14 days as the planning cadence.

## 4. KANE DECODING specialist pack

- finance topic discovery
- financial concept explanation
- macroeconomic data research
- company filing and report analysis
- financial statement reading
- chart and metric verification
- fact/estimate/opinion separation
- scenario and hypothetical example design
- 2.5D visual explanation planning
- risk and disclaimer review
- finance script and glossary
- weekly production and packaging

Do not invent financial statistics, returns or guarantees. Keep educational material distinct from personalized investment advice.

## 5. Creator-facing activity cards

Every activity shown to the creator must contain:

- **Goal:** what this activity accomplishes.
- **Why it matters:** one short explanation.
- **What MUSHII prepared:** links/files/decisions already completed.
- **Your action:** one small, concrete instruction.
- **How to do it:** numbered steps for the editing app or website.
- **Expected result:** what the screen/output should look like.
- **Completion check:** how MUSHII knows the task is finished.
- **Controls:** Approve, Request change, Skip (only if safe), or Ask for help.

Avoid dumping all project work at once. Show one activity or a small related group at a time. Preserve progress if the creator pauses.

## 6. Editing guidance contract

For every video project, MUSHII should create an editor handoff containing:

1. Project format: aspect ratio, resolution, frame rate and target duration.
2. Media inventory: filename, role, duration, resolution, audio status and scene/segment mapping.
3. Voice-over: final approved narration and corresponding audio file, if available.
4. Timeline plan: ordered clips, in/out points, durations and track placement.
5. Visual direction: crop, scale, movement, overlays, diagrams and transitions.
6. Captions: approved SRT, timing and style guidance.
7. Audio: voice/music/SFX tracks, levels and cue points.
8. Graphics: maps, charts, labels, lower thirds and thumbnail.
9. Export: codec/container, resolution, frame rate, audio settings and filename.
10. Quality check: missing media, spelling, sync, continuity, factual visuals, loudness and playback.

Never invent exact source timecodes when MUSHII has not inspected the media. If it cannot inspect a clip or the editing software, it must say so and ask for the relevant screenshot, media file or user confirmation.

## 7. App-specific guidance

Build editing guides as separate, tested skill modules for the editor the creator actually uses. Do not assume an editing app. First identify the creator's editor and platform, then provide precise steps with current interface labels. If a UI version is unknown, label steps as version-dependent.

Each guide should teach:
- import and organize media;
- create the project and set format;
- place and trim clips;
- sync voice-over;
- add captions;
- add graphics, transitions and sound;
- color and audio finishing;
- export and inspect the result.

MUSHII should guide one operation at a time when the creator is learning or asks for step-by-step help.

## 8. Project workflow examples

### SIKE Systems weekly episode
Brief → topic research → evidence ledger → angle approval → outline → script segments → creator approvals → narration/visual plan → asset pack → timeline handoff → creator edit → QA → final PDF/production pack → publish approval.

### SIKE Cinema 14-day film
Premise → story approval → character/world bible → scene breakdown → continuity ledger → scene prompts/assets → voice and sound → scene assembly handoff → creator edit → continuity/quality review → packaging → publish approval.

### KANE DECODING weekly video
Topic → source research → data verification → educational angle → script segments → creator approvals → 2.5D storyboard → charts/graphics → edit handoff → QA → packaging → publish approval.

## 9. First implementation order

1. Create skill manifest and registry conventions; no runtime changes.
2. Create shared activity-card schema and workflow state model.
3. Add the first vertical slice: project intake → brief → activity card → creator response → saved progress.
4. Add editing handoff and one editor-specific guide after confirming the editing app.
5. Add specialist skills in tested batches, beginning with research, script segmentation, bilingual review, continuity and PDF packaging.
6. Add daily learning and skill evaluation only after knowledge records and approval gates exist.

## 10. Acceptance criteria

- Creator can request a project in natural language without knowing skill names.
- MUSHII selects skills based on the project's channel and task.
- Every activity has one clear next action and a completion condition.
- Creator can pause and resume without losing progress.
- Approved assets/scripts cannot be silently overwritten.
- Editing instructions are specific, honest about uncertainty and matched to the creator's editor.
- Skills remain channel-isolated and versioned.
- No production deployment or automatic publishing without creator approval.


## 11. First orchestration contracts added — 2026-12-31

The proposed orchestration components now have native skill instructions, templates and acceptance cases:
- `skills/shared/skill-registry/SKILL.md`
- `skills/shared/skill-router/SKILL.md`
- `skills/shared/creator-activity-director/SKILL.md`
- `skills/shared/skill-evaluation-engine/SKILL.md`
- `skills/shared/project-progress-manager/SKILL.md`

The machine-readable registry is `skills/registry/native-skills.json`, with `skills/registry/manifest.schema.json`. It indexes 48 native SKILL.md paths. Individual versions and lifecycle statuses remain in each SKILL.md frontmatter.

This is a first documentation/manifest slice, not a connected runtime. The manifest currently declares `runtime_loader_status: NOT_IMPLEMENTED`. WhatsApp routing, persistent activity/progress storage, automated skill execution and evaluation runner remain later implementation steps. See `docs/MUSHII_SKILL_ORCHESTRATION_ARCHITECTURE.md` for the end-to-end contract and implementation sequence.
