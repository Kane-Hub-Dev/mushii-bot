# MUSHII SRT-to-Scene and Visual Production Pipeline

Status: DRAFT architecture documentation. No runtime activation implied.
Branch: `feature/sike-cinema-editing-director`

## Creator-controlled narration handoff

The creator owns the narration-generation step:
1. MUSHII prepares and versions the script.
2. The creator reviews and approves the script.
3. The creator independently takes the approved script into Gemini Flash TTS (or another creator-selected voice workflow).
4. The creator returns the resulting SRT to MUSHII. Actual audio may be supplied separately.
5. MUSHII validates the SRT and builds the scene and editing plan from the returned timings.

MUSHII does not call Gemini Flash TTS, generate narration audio, assume the audio matches the script, or claim waveform synchronization from an SRT file alone.

## Pipeline

```mermaid
flowchart TD
    A["Channel + project routing"] --> B["Approved script / screenplay"]
    B --> C["Creator uses Gemini Flash TTS independently"]
    C --> D["Creator returns SRT (audio optional)"]
    D --> E["SRT-to-Scene Director"]
    E --> F["Validate cues + compare approved script"]
    F --> G["Map cues to meaningful scenes"]
    G --> H["Scene Intelligence Engine"]
    H --> I["Visual job + representation + shot breakdown"]
    I --> J["Shot prompts / Blender specifications / asset plan"]
    J --> K["Visual Production Director"]
    K --> L["Section-by-section asset production + review"]
    L --> M["CapCut Desktop editing handoff"]
    M --> N["Creator assembles and reviews video"]
    N --> O["Final QC: PASS / FAIL / NOT VERIFIED"]
```

## Skill ownership: no competing sources of truth

| Layer | Main responsibility | Source of truth |
|---|---|---|
| Channel Isolation | Resolve the channel and prevent cross-channel context leakage | Approved channel/project identity |
| Approved Script / Cinema P03 | Lock intended wording and story content | Creator-approved script version |
| Creator narration handoff | Run Gemini Flash TTS or personal recording and return subtitle/audio assets | Creator-supplied output |
| SRT-to-Scene Director | Validate SRT, compare script text, preserve cue IDs/timecodes, group cues into scenes | Original SRT plus approved script reference |
| Scene Intelligence Engine | Decide the visual purpose, representation, shot design, method, prompts and continuity dependencies | Validated scene blueprint and channel-specific evidence/canon |
| Visual Production Director | Organize approved shot plans into sections, manage production/review/progress and hand off to editing | Scene Intelligence package and verified asset inventory |
| CapCut Desktop adapter | Provide version-aware timeline guidance and editing actions | Approved section plan and creator's visible CapCut version/screen |
| Creator | Approve creative choices, generate/record narration, assemble, export and publish | Creator decisions and actual supplied files |

## Channel routing

- **SIKE Systems:** first-priority monetized documentary workflow. Use evidence-led visuals. Real-world locations, facilities, routes, companies, dates, ownership and figures need source traceability. Label conceptual reconstructions.
- **SIKE Cinema:** use the locked screenplay, P04 reference sheet, P05 continuity blueprint and P06 generation package. Protect character, prop, location, lighting and story continuity.
- **KANE DECODING:** use finance-education and 2.5D storytelling. Every figure, date, rate, return, fee and market value needs a source or a clear hypothetical label.

Shared tools do not permit shared private content, project files, brand identities or audience assumptions.

## Timing and coverage rules

- Keep original SRT cue IDs and timestamps immutable.
- Every SRT cue must map to a scene/shot or have a documented disposition.
- Do not cut mechanically at every subtitle cue. Use meaning and visual purpose.
- Shot durations must reconcile to the scene's SRT-derived timing window, or explicitly identify a proposed editorial extension requiring creator approval.
- If only SRT is supplied, audio waveform, actual pauses, pronunciation and audio sync are NOT VERIFIED.
- If actual audio is supplied and a supported inspection is performed, record which checks were actually completed.

## Production and approval gates

- Script approval precedes narration.
- SRT validation precedes scene mapping.
- Scene Intelligence package precedes section production.
- Creator review precedes section approval.
- Paid generation, rendering on paid resources, external uploads, destructive file operations, export, scheduling and publishing require specific creator authorization.
- No skill may claim to have generated, rendered, edited, imported, exported, uploaded or published media without execution evidence.
- Production code, WhatsApp behavior and live deployment are outside this documentation-only change.

## Shared CapCut Desktop editing adapter

Common editing mechanics for all three channels now live in `skills/shared/capcut-desktop-adapter/SKILL.md`. SIKE Cinema keeps a channel-specific extension for screenplay and continuity checks; SIKE Systems and KANE DECODING use the shared adapter directly. The installed CapCut version and OS remain UNKNOWN, so exact UI actions are not assumed.

## Current application/tool assumptions

- Creator editor: CapCut Desktop.
- Exact CapCut version and OS: UNKNOWN.
- Blender version: UNKNOWN until verified.
- AI video generator: creator-selected; no specific model/provider assumed.
- Gemini Flash TTS: creator-operated external workflow; not an automated MUSHII integration.

## Definition of done

A project can be marked complete only when all required sections have approved visual plans/assets, the creator has assembled the edit, narration/subtitles have been reviewed to the extent supported by supplied media, and final QC evidence is recorded. Any unavailable check remains NOT VERIFIED.

## Runtime implementation status (feature branch only)

The first SRT intake slice now has deterministic Node.js code:
- `lib/srt-scene-engine.js` parses SRT, preserves cue IDs/order/timestamps, validates structure, warns about overlaps/gaps, compares script wording conservatively, and checks cue-to-scene group coverage.
- `lib/srt-project-store.js` stores original SRT bytes and version metadata under the Git-ignored private path `data/private/studio-projects/<channel_id>/<project_id>/narration/`. It uses versioned filenames, restrictive file permissions, SHA-256 integrity verification, a 2 MB per-file limit, and a maximum of 50 versions per project. Symlink escapes outside the channel/project workspace are rejected.
- `plugins/srt-scene.js` is owner-only and private-chat-only. It accepts a document caption or reply to an SRT, validates it, stores the original as a new immutable version, and reports errors/warnings. The `.srt status <channel_id> <project_id> [version]` subcommand checks a saved version and its integrity.
- The source SRT is never committed to GitHub. The store keeps raw bytes; UTF-8/UTF-16 decoding is performed for validation when reading.
- SRT intake does not require or call Gemini Flash TTS. The creator remains responsible for generating narration and returning the SRT.

### Tested boundary
The focused local Node 22 run passed 31 tests for the SRT parser, private project store, and owner-only plugin logic. The parser, plugin and current storage module were tested locally; the downloader is injected in plugin tests, so this is not a live Baileys/WhatsApp media-download test. The additional Scene Intelligence contract tests have been committed but were not part of that 31-test run and have not yet been executed. No live runtime activation has occurred.

### Not implemented in runtime yet
- Semantic AI grouping of cues into final scenes.
- Model/provider routing for Scene Intelligence.
- Automatic provider-backed scene/shot generation; the new contract module only prepares prompts and validates model-returned JSON, without making a provider call.
- Automatic provider-backed scene generation from the WhatsApp SRT command and creator approval/update workflow.
- CapCut Desktop project manipulation or automated editing/export.

Those capabilities remain design/skill specifications until the next implementation stages are built and tested. No claim is made that the WhatsApp command now constructs complete scenes automatically.

### Structured Scene Intelligence contract

The feature branch now includes:
- `lib/scene-intelligence-contract.js` — builds a provider-neutral, channel-scoped Scene Intelligence prompt from validated SRT cues and project reference IDs.
- It validates model-returned JSON for channel/project identity, cue mapping and order, unique scene/shot IDs, complete shot coverage, allowed visual purposes/methods, and valid evidence/data/continuity reference IDs.
- It derives scene and shot time ranges from the original validated SRT; model-supplied timestamps are ignored. Each cue belongs to exactly one scene and one shot, keeping the timing deterministic when only an SRT is available.
- SIKE Systems factual visuals require valid project evidence references. AI visuals must be marked illustrative and have a visible label.
- KANE DECODING data visualizations require valid project data references or an explicitly hypothetical flag and visible hypothetical/illustrative overlay.
- SIKE Cinema scenes require approved screenplay scene ID mapping; continuity-sensitive shots require approved continuity references.

The contract module itself does not call any model provider. The orchestration service can call an explicitly injected provider and the private factory can persist a validated draft. Automatic model-based grouping from WhatsApp is still not integrated because the SRT plugin has no configured provider/router connection, and creator approval is still pending.

### Scene Intelligence orchestration service

The feature branch now also contains:
- `lib/scene-intelligence-service.js` — invokes only an explicitly injected `generate` function with task `scene-intelligence`; no implicit provider, anonymous fallback, or TTS action. `createPrivateSceneIntelligenceService()` connects the validated draft flow to the private scene-plan store.
- The service prepares the provider-neutral prompt, validates the returned output with `lib/scene-intelligence-contract.js`, and blocks invalid scene plans.
- Valid output is labelled `DRAFT` with `PENDING_CREATOR_REVIEW`. The private factory explicitly injects `lib/scene-plan-store.js`; the base service can still be used with a custom `saveDraft` adapter. The WhatsApp SRT plugin is not yet wired to a configured provider/service.
- Provider errors do not trigger a second provider. Failure messages are redacted instead of returning raw credential/provider errors.
- This service does not inspect audio waveforms; audio sync remains NOT VERIFIED by this service.

Verification:
- SRT parser/private store/plugin focused suite: 31/31 tests passed locally on Node 22. The current parser, plugin and store modules were the source modules used in that run; the live WhatsApp media downloader was stubbed.
- Scene Intelligence contract: 15/15 committed test cases passed against the exact GitHub branch source.
- Scene Intelligence orchestration: 7/7 committed test cases passed against the exact GitHub branch source using an injected mock provider.
- No live provider credentials/model were used in these Scene Intelligence tests. They verify contract and orchestration behavior, not real model quality or provider connectivity.

The WhatsApp SRT plugin still performs intake, validation and private storage only. It is not yet wired to this service, no production provider adapter is configured, and there is no automatic scene generation from a real WhatsApp upload yet.

### Provider routing contract

The branch now includes `lib/ai/provider-router.js`:
- Supports registered adapter slots for `openai`, `anthropic`, `google`, and `xai`.
- Selects one explicitly configured default provider for a task; it never guesses a vendor or calls an unregistered adapter.
- The common adapter contract is `isConfigured()` plus `generate({ task, channelId, projectId, model, system, prompt, maxOutputTokens, temperature, timeoutMs })`.
- Normalizes text, provider/model/request metadata and token usage while redacting provider errors.
- Fallback is disabled by default. It requires a configured fallback provider and an explicit `allowFallback` setting.
- `createSceneIntelligenceGenerate()` adapts the router to the Scene Intelligence service interface.
- The router has no HTTP client, SDK or API-key reader. Provider adapters must be implemented using the relevant official SDK and explicitly registered by the runtime.

Current boundary:
- The official adapter wrappers and exact package pins are committed, but the SDK packages have not yet been installed on the Enzonic runtime and no provider secrets/model IDs have been configured.
- No OpenAI, Anthropic, Google or xAI API request has been sent.
- The provider-router tests use mock adapters. They prove deterministic selection and opt-in fallback, not live provider connectivity.
- The WhatsApp `.srt` command still saves and validates SRT only; the model router/service is not yet connected to the command.

Additional verification:
- Provider-router tests: 12/12 passed against exact branch source.
- Official SDK adapter tests: 10/10 passed with injected mock SDK clients.
- Scene Intelligence runtime tests: 5/5 passed with mock SDK clients and private store.

Focused test totals across the current feature work: 39/39 Node 22 tests for SRT intake/storage and private scene-plan storage; 35/35 isolated JavaScript tests for Scene Intelligence contract, service, provider router and their mock integration. These runs use injected or mock providers; no live AI provider was used.
