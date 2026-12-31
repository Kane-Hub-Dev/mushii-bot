# MUSHII Skill Discovery Catalogue

Status: DRAFT — discovery roadmap, not a claim that all listed skills are installed.
Reviewed: 2026-12-30

## Why the catalogue can grow into the thousands

The ecosystem contains official vendor libraries, large curated skill directories, and community collections. For example, GitHub's Awesome Copilot repository currently exposes 487 skill directories, Anthropic's official skills repository exposes 19, and Google's official skills repository has 6 top-level skill categories at the pinned revisions recorded in `skills/external/IMPORT-REGISTRY.md`.

A third-party discovery index advertises more than 1,000 skills from vendors and community maintainers. It is a discovery map, not a licence grant or trusted package source. MUSHII must import from the original owner repository after checking the exact skill's licence and dependencies.

## Discovery map

### Official vendor sources
- Anthropic: https://github.com/anthropics/skills
- OpenAI: https://github.com/openai/plugins
- Google: https://github.com/google/skills
- Gemini: https://github.com/google-gemini/gemini-skills
- GitHub: https://github.com/github/awesome-copilot
- xAI SDK and examples: https://github.com/xai-org/xai-sdk-ts, https://github.com/xai-org/xai-sdk-python, https://github.com/xai-org/xai-cookbook

### Large discovery indexes
- https://github.com/sollexia/agent-skills
- https://github.com/Breklin/awesome-claude-skills
- https://github.com/jqueryscript/awesome-agent-skills

Treat these as indexes only. Follow each entry to the original maintainer before import.

## MUSHII domain map

1. Core reasoning, task planning and orchestration
2. Research, source verification and fact checking
3. Writing, scripts, translation and localization
4. Cinema, story development, directing and continuity
5. Visual design, illustration and image workflows
6. Video editing, audio, sound design and subtitles
7. Software engineering, architecture and debugging
8. Security, privacy and permission governance
9. Documents, PDFs, spreadsheets and presentations
10. Marketing, SEO, audience growth and distribution
11. Business operations, finance education and analytics
12. Learning, tutoring, knowledge management and evaluation
13. Automation, integrations, APIs and observability
14. Project management, scheduling and quality assurance

## Import policy

- Discover broadly; import narrowly.
- Keep upstream originals in `skills/external/` with provenance and licence.
- Convert suitable material into MUSHII-native skills only after review.
- Mark external imports QUARANTINED until they pass MUSHII tests.
- Keep provider-specific API and MCP integrations separate from instruction-only skills.
- Do not add dependencies, spend API credits, or activate cloud resources during skill discovery.
- Keep each channel's knowledge, brand, files, and project context isolated.


## Newly added native SRT-to-Scene workflow (DRAFT)

Shared:
- `skills/shared/srt-to-scene-director/SKILL.md` — SRT intake, structural validation, script comparison, cue-to-scene mapping, scene blueprint, CapCut handoff and quality gates.
- `skills/shared/srt-to-scene-director/templates/srt-intake-report-template.md`
- `skills/shared/srt-to-scene-director/templates/scene-blueprint-template.md`

Channel adapters:
- `skills/sike-systems/srt-scene-adapter/SKILL.md` — evidence-led infrastructure documentary visuals; SIKE Systems is the first-priority workflow.
- `skills/sike-cinema/editing-director/SKILL.md` — P08 now invokes the shared SRT-to-Scene workflow while preserving P03/P05 continuity and locked screenplay rules.
- `skills/kane-decoding/srt-scene-adapter/SKILL.md` — finance education and 2.5D visual storytelling with strict source-backed numeric claims.

All of these are DRAFT instruction files. They are not runtime integrations and do not enable automated TTS, CapCut control, media generation, upload, publishing, or production changes.


## Scene Intelligence and Visual Production Engine (DRAFT)

Shared:
- `skills/shared/scene-intelligence-engine/SKILL.md` — narration-beat analysis, visual-purpose selection, visual representation and production-method decisions, shot breakdown, prompt/specification contracts, continuity controls, and approval gates.
- `skills/shared/scene-intelligence-engine/templates/scene-intelligence-matrix-template.md`
- `skills/shared/scene-intelligence-engine/templates/shot-prompt-card-template.md`
- `skills/shared/scene-intelligence-engine/templates/continuity-reference-ledger-template.md`
- `skills/shared/scene-intelligence-engine/templates/section-progress-ledger-template.md`
- `skills/shared/scene-intelligence-engine/tests/acceptance-cases.md` — channel-aware examples for factual proof, continuity, data labels, SRT timing, asset rights, and CapCut version uncertainty.
- `skills/shared/visual-production-director/SKILL.md` — consumes the matching Scene Intelligence package and owns section-by-section production orchestration.
- `docs/MUSHII_SRT_TO_SCENE_VISUAL_PRODUCTION_PIPELINE.md` — documents the creator-controlled Gemini Flash TTS handoff and the responsibilities of each workflow layer.

The SRT-to-Scene Director owns cue/timing traceability; Scene Intelligence owns visual reasoning and shot design; Visual Production Director owns section-level production planning and review. The creator remains responsible for running Gemini Flash TTS and returning the SRT. These files remain DRAFT instructions and templates, not runtime integrations.


## Shared CapCut Desktop editing layer (DRAFT)

- `skills/shared/capcut-desktop-adapter/SKILL.md` — common channel-isolated preflight, timeline planning, narration/SRT synchronization rules, caption workflow, one-action-at-a-time guidance, and export QC for the creator's CapCut Desktop setup.
- `skills/shared/capcut-desktop-adapter/templates/capcut-timeline-template.md`
- `skills/sike-cinema/capcut-desktop-adapter/SKILL.md` — inherits shared editing mechanics and adds SIKE Cinema screenplay/continuity safeguards.

SIKE Systems and KANE DECODING scene adapters use the shared CapCut Desktop adapter. The exact installed CapCut version and OS remain UNKNOWN; version-sensitive UI instructions must be verified against the creator's current screen or official version-specific documentation.

## SRT intake runtime utilities (DRAFT / feature branch)

- `lib/srt-scene-engine.js` — dependency-free SRT parser, conservative script comparison and cue-group validator.
- `lib/srt-project-store.js` — private, versioned, integrity-checked SRT storage per channel/project, excluded from Git.
- `plugins/srt-scene.js` — owner-only private-chat upload and status command.
- `tests/srt-scene-engine.test.js`
- `tests/srt-project-store.test.js`
- `tests/srt-scene-plugin.test.js`

Focused SRT parser/store/plugin test status: 31 tests passed in a local Node 22 run. The additional 15 Scene Intelligence contract tests are committed but not yet executed. The media downloader is dependency-injected in the plugin tests; live WhatsApp/Baileys download and deployed runtime behavior are not verified. The plugin is on the feature branch only.

## Structured Scene Intelligence runtime contract (feature branch)

- `lib/scene-intelligence-contract.js` — provider-neutral prompt builder and JSON output validator. It binds each request to one channel/project, preserves cue IDs, validates cue/shot coverage and reference allowlists, enforces evidence/data/continuity gates, and derives scene timings from SRT. It makes no model API call.
- `tests/scene-intelligence-contract.test.js` — contract tests for prompt construction, scene grouping, timing integrity, channel-specific evidence, data, and continuity safeguards.

The contract is infrastructure for a later configured provider integration; it does not yet perform automatic semantic scene grouping or save approved scene blueprints.

## Scene Intelligence orchestration (feature branch)

- `lib/scene-intelligence-service.js` — provider-injected orchestration wrapper. No provider is configured by default; it blocks invalid model output, avoids silent fallback, and leaves valid scene plans in DRAFT pending creator approval. `createPrivateSceneIntelligenceService()` explicitly connects it to `lib/scene-plan-store.js`.
- `tests/scene-intelligence-service.test.js` — eight tests for no-provider mode, mock-provider success, invalid output, provider failure, no fallback, private store wiring, persistence and approval state.
- `lib/scene-plan-store.js` — private, versioned and integrity-checked scene-plan draft storage. Stores only validated DRAFT plans that are pending creator review.
- `tests/scene-plan-store.test.js` — eight tests for versioning, validation/approval state, channel isolation, integrity and symlink protection.

Verification update:
- SRT parser/private store/plugin: 31/31 focused local Node 22 tests passed.
- Scene Intelligence contract: 15/15 tests passed against the exact branch source.
- Scene Intelligence service: 8/8 tests passed against the exact branch source with a mock provider.
- Scene-plan store: 8/8 focused local Node 22 tests passed.
- Official provider adapters: 10/10 isolated tests passed using mock SDK clients.
- Provider router: 12/12 isolated tests passed.
- Scene Intelligence runtime: 5/5 isolated tests passed.
- Combined focused verification: 39 local Node 22 tests plus 50 isolated branch-source tests = 89 passing tests.
- No live Gemini/OpenAI/Anthropic/xAI provider call or live WhatsApp media-download test was performed. The WhatsApp plugin remains SRT intake/storage only; the provider runtime and private scene-plan store are implemented but are not yet invoked from the SRT command.

## Multi-model provider routing contract (feature branch)

- `lib/ai/provider-router.js` — deterministic adapter registry/router for OpenAI, Anthropic, Google and xAI slots. Requires an explicitly configured default provider and a registered adapter. It normalizes outputs and safe error codes; fallback is opt-in only.
- `createSceneIntelligenceGenerate()` adapts provider-router requests to the provider-injected Scene Intelligence service.
- `tests/ai-provider-router.test.js` — 12 tests for provider selection, no-provider behavior, adapter availability, error handling, privacy, explicit fallback and request-sent telemetry.
- `tests/scene-intelligence-pipeline.integration.test.js` — mock end-to-end test from provider adapter through scene validation into a pending private draft.

No official SDK adapter or API credential has been added. The provider router contains no network or API-key handling; official adapters must be added and configured separately. The current WhatsApp SRT command is not yet wired to the provider route.


## Native SIKE Systems scripting skills (DRAFT, 2026-12-31)

The first channel-specific scripting layer has been added on the feature branch:

- `skills/sike-systems/topic-scout/SKILL.md`
- `skills/sike-systems/evidence-dossier/SKILL.md`
- `skills/sike-systems/documentary-structure/SKILL.md`
- `skills/sike-systems/truthful-hook-craft/SKILL.md`
- `skills/sike-systems/documentary-script-writer/SKILL.md`
- `skills/sike-systems/claim-audit/SKILL.md`
- `skills/sike-systems/script-evaluator/SKILL.md`

These complement the existing shared voice-over/SRT, SRT-to-scene, Scene Intelligence, Visual Production Director and CapCut Desktop skills. They remain instruction-only DRAFT files; no skill registry/runtime loader, automated evaluation, model routing or production deployment is implied by their presence.


## SIKE Systems channel intelligence batch (DRAFT, 2026-12-31)

New native skills:
- `skills/sike-systems/channel-intelligence/SKILL.md`
- `skills/sike-systems/creator-voice/SKILL.md`
- `skills/sike-systems/catalogue-audit/SKILL.md`

New templates:
- `skills/sike-systems/channel-intelligence/templates/channel-profile-template.md`
- `skills/sike-systems/creator-voice/templates/creator-voice-profile-template.md`
- `skills/sike-systems/catalogue-audit/templates/catalogue-entry-template.md`

These instruction files form the channel-context layer ahead of SIKE Systems topic discovery and scripting. They do not contain a completed creator-approved channel profile, private analytics, or an approved creator voice; those must be built from verified source material and creator decisions. The skills remain DRAFT, not runtime-enabled.


## KANE DECODING native finance-education skill batch (DRAFT, 2026-12-31)

Native skills:
- `skills/kane-decoding/topic-scout/SKILL.md`
- `skills/kane-decoding/financial-research-dossier/SKILL.md`
- `skills/kane-decoding/concept-explainer-architect/SKILL.md`
- `skills/kane-decoding/truthful-finance-hook-craft/SKILL.md`
- `skills/kane-decoding/finance-script-writer/SKILL.md`
- `skills/kane-decoding/financial-claim-audit/SKILL.md`
- `skills/kane-decoding/2-5d-visual-director/SKILL.md`
- `skills/kane-decoding/script-evaluator/SKILL.md`

Templates:
- `skills/kane-decoding/financial-research-dossier/templates/research-brief-template.md`
- `skills/kane-decoding/financial-research-dossier/templates/financial-data-ledger-template.md`
- `skills/kane-decoding/financial-claim-audit/templates/financial-claim-ledger-template.md`
- `skills/kane-decoding/2-5d-visual-director/templates/2-5d-shot-card-template.md`

The KANE DECODING SRT adapter is version 0.3.0 and now calls the channel-specific 2.5D Visual Director between shared Scene Intelligence and shared Visual Production orchestration. This is a documented workflow contract, not proof that the WhatsApp runtime automatically loads these skills. All new files remain DRAFT pending evaluation and creator approval.

 
## SIKE Cinema V5.0 adapter and specialist batch (DRAFT, 2026-12-31)

See `docs/MUSHII_SIKE_CINEMA_V5_SKILL_ADAPTER_MAP.md` for the complete canonical P01–P07 and MUSHII P08 editing handoff.

Core adapters: `p01-screenplay-architect`, `p02-forensic-script-audit`, `p03-final-master-lock`, `p04-reference-sheet-architect`, `p05-film-director-continuity`, `p06-google-flow-prompt-engineer`, and `p07-packaging-release-master` under `skills/sike-cinema/`.

Specialists: `project-canon-manager`, `character-continuity-intelligence`, `cinematography-director`, `cinematic-motion-director`, and `cinematic-sound-designer`.

Templates include film canon, character state/prop continuity, cinematography shot cards, sound cue sheets and child-generation-unit manifests. These skills preserve the original V5.0 prompt library; they are not replacements. All remain DRAFT instruction files pending testing and creator approval.


## MUSHII Skill Orchestration layer — 2026-12-31 (DRAFT)

The native registry currently indexes 48 MUSHII skill instruction files. The registry is a catalogue, not a runtime loader.

Machine-readable index and schema:
- `skills/registry/native-skills.json` — native skill paths and declared scope.
- `skills/registry/manifest.schema.json` — JSON Schema for the registry manifest.

Five orchestration skills:
- `skills/shared/skill-registry/SKILL.md` — index validation, lifecycle state and provenance.
- `skills/shared/skill-router/SKILL.md` — minimal, channel-safe skill route proposal and dependency checks.
- `skills/shared/creator-activity-director/SKILL.md` — one creator-facing activity at a time, explicit action and pause/resume.
- `skills/shared/skill-evaluation-engine/SKILL.md` — document, scenario, runtime and integration evaluation; mock/live distinction.
- `skills/shared/project-progress-manager/SKILL.md` — milestones, dependency states, blockers, approval records and resume checkpoints.

Templates and acceptance cases are located beneath each skill directory.

## Lifecycle and execution truth

- DRAFT skills are not production-enabled.
- TESTED requires actual recorded test execution against the exact version.
- APPROVED requires explicit creator approval of that tested version.
- ENABLED requires verified runtime wiring and separately authorized deployment.
- The current manifest declares `runtime_loader_status: NOT_IMPLEMENTED`; it does not execute skill files or infer LLM capabilities.
- `skills/external/` remains excluded and quarantined.

The intended flow is Creator outcome → Channel/project resolution → registry validation → route proposal → next activity card → skill output and review → progress update → evaluation/approval gate. A DRAFT route may guide supervised drafting, but cannot claim automated production execution.

These additions are instruction and data-contract work. They do not connect the registry to the WhatsApp command handler or enable automatic skill selection in the live bot.
