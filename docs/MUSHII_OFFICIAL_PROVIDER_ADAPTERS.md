# MUSHII Official AI Provider Adapters — Setup and Security

Status: DRAFT / feature branch only
Runtime entry point: `lib/ai/scene-intelligence-runtime.js`

## What this integrates

The first supported Scene Intelligence provider adapters use the official JavaScript SDKs:

| Provider | Package | Pinned version | API used |
|---|---|---:|---|
| OpenAI | `openai` | `7.82.1` | Responses API |
| Anthropic | `@anthropic-ai/sdk` | `1.25.0` | Messages API |
| Google Gemini | `@google/genai` | `3.12.0` | Interactions API |

These versions are recorded as exact package pins in `package.json`. They have not yet been installed on the Enzonic runtime in this branch. No live API request has been performed.

The xAI provider slot remains reserved in the generic router, but an official xAI adapter is not part of this stable first set. Do not route to xAI until its SDK/runtime compatibility and API adapter have been independently verified.

## Scene Intelligence environment variables

Choose one primary provider:

```dotenv
MUSHII_SCENE_PROVIDER=openai
OPENAI_API_KEY=<store privately in the host secret manager>
OPENAI_SCENE_MODEL=<exact model ID approved for this task>
```

Anthropic alternative:

```dotenv
MUSHII_SCENE_PROVIDER=anthropic
ANTHROPIC_API_KEY=<store privately in the host secret manager>
ANTHROPIC_SCENE_MODEL=<exact model ID approved for this task>
```

Google Gemini alternative:

```dotenv
MUSHII_SCENE_PROVIDER=google
GEMINI_API_KEY=<store privately in the host secret manager>
GEMINI_SCENE_MODEL=<exact model ID approved for this task>
```

Do not configure a key for a provider that is not selected and approved. Model IDs are intentionally not hard-coded in source code because model availability, access and compatibility can change. Verify the selected model and its structured-JSON capability before production use.

## Important distinction: Gemini Flash TTS

`GEMINI_API_KEY` and `GEMINI_SCENE_MODEL` here are for MUSHII's separate visual Scene Intelligence call. They are **not** an integration of the creator's Gemini Flash TTS workflow.

The creator still:
1. takes the approved script into Gemini Flash TTS independently;
2. generates the narration;
3. returns the resulting SRT to MUSHII.

MUSHII does not generate or request narration audio through these adapters. The adapters are for text-based scene/shot planning only.

## Optional fallback — disabled by default

Fallback sends the same project prompt and content to a second provider. Because this changes which company receives the project material, fallback must be a deliberate creator/operator decision.

Only after explicit approval, an operator may configure:

```dotenv
MUSHII_SCENE_FALLBACK_PROVIDER=google
MUSHII_SCENE_ALLOW_FALLBACK=true
```

Use a different provider from the primary and ensure the fallback key and model are available. If the flag is absent or not exactly `true`, no fallback request is made. A primary failure is not permission to send the project to another provider.

## Where secrets belong

- Add keys only through the hosting platform's private environment/secret manager.
- Never put API keys in `package.json`, source files, GitHub commits, issue comments, WhatsApp messages, project metadata, or screenshots.
- Never paste API keys into ChatGPT.
- Keep development and production provider keys separate.
- Rotate a key immediately if it appears in a log or commit.
- The runtime does not print API keys or raw provider error messages.

Expected host environment variables:
- `MUSHII_SCENE_PROVIDER`
- `OPENAI_API_KEY`, `OPENAI_SCENE_MODEL`
- `ANTHROPIC_API_KEY`, `ANTHROPIC_SCENE_MODEL`
- `GEMINI_API_KEY`, `GEMINI_SCENE_MODEL`
- optionally `MUSHII_SCENE_FALLBACK_PROVIDER`, `MUSHII_SCENE_ALLOW_FALLBACK`

## Data and retention notes

- The OpenAI Responses and Google Interactions adapter requests set `store: false`.
- The Anthropic Messages adapter does not have an equivalent request-level `store: false` parameter in this integration.
- A request-level storage flag is not a substitute for reviewing the selected provider's current data-use, abuse-monitoring, retention, regional-processing, and account settings.
- Only send the minimum content required for the selected scene task.
- Private SRT and scene-plan storage remains in the server's Git-ignored project workspace.
- Do not send private Cinema references or another channel's project data to a provider unless the creator has approved that project workflow.

## Cost and request controls

- No provider is called until the selected adapter reports ready.
- Each task uses one selected provider.
- Fallback is opt-in and is disabled by default.
- Adapter-level SDK retries are disabled for OpenAI and Anthropic in this implementation; Google retry behavior is configured in the SDK client.
- Scene Intelligence has a per-task output-token limit and request timeout.
- Provider usage returned by the SDK is retained as token counts, when available.
- This task is not a video-generation or TTS request.

Before enabling paid usage, check each provider's current model pricing, rate limits, regional requirements, structured-output support and applicable account quota.

## Enablement checklist — not yet completed

- [ ] Creator approves which provider should receive the project material.
- [ ] Operator verifies exact model ID and output format support.
- [ ] Operator adds the pinned packages to the server using the project's reviewed dependency-install procedure.
- [ ] Operator adds key/model values in the host secret manager.
- [ ] Runtime status confirms only the intended adapter is ready.
- [ ] A small non-sensitive test project returns valid JSON.
- [ ] Scene validator accepts the result and rejects intentionally malformed output.
- [ ] Draft is stored privately as DRAFT / PENDING_CREATOR_REVIEW.
- [ ] Creator reviews scene grouping, visual method, prompts and references.
- [ ] Only after separate approval may the WhatsApp SRT command be connected to this service.

## Current implementation boundary

Implemented on the feature branch:
- pinned dependency declarations;
- lazy official SDK adapter wrappers;
- deterministic provider router;
- explicitly gated fallback;
- Scene Intelligence runtime factory;
- mock-provider tests.

Not yet completed:
- SDK installation or lockfile generation on a real runtime;
- server secrets and model configuration;
- live provider request;
- WhatsApp `.srt` command integration with Scene Intelligence;
- creator-facing approve/revise/lock commands for scene plans;
- CapCut Desktop automation.

Do not deploy or advertise live AI scene generation until these steps are separately completed and verified.
