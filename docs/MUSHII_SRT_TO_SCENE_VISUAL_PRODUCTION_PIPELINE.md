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
