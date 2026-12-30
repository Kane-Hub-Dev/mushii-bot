# MUSHII Multi-Model AI Architecture

Status: DESIGN / NOT ENABLED
Branch: feature/sike-studio-foundation
Runtime target: existing Node.js 22.x application (deployed host currently reported as Node.js 24.x)
Scope: MUSHII Creator Studio and future research/document workflows only. This design must not alter WhatsApp session handling, existing bot commands, contact data, or Auto Status Publisher.

## 1. Architecture decision

Use a provider-neutral MUSHII orchestration layer with four isolated official provider adapters. Keep the existing CommonJS application entrypoint and load provider clients behind lazy adapters. Do not introduce a second Python service or install four competing agent runtimes.

The provider SDKs perform model/API communication. MUSHII owns routing, project state, channel isolation, approval gates, retries, usage records, and WhatsApp/Gmail/Drive integrations.

## 2. Official upstream components reviewed

| Provider | Official source | Candidate component | Decision |
| --- | --- | --- | --- |
| OpenAI | https://github.com/openai/openai-node | `openai` official JS/TS SDK | ADOPT as OpenAI provider adapter. Node 22+ and CommonJS exports are compatible with the current app. |
| OpenAI | https://github.com/openai/openai-agents-js | `@openai/agents` | USE AS DESIGN REFERENCE first (agent loop, tools, handoffs, guardrails, sessions, human approval, tracing). Do not install in phase 1: current app is CommonJS, uses a Zod 3 override, while current Agents SDK declares Zod 4 peer dependency. Re-evaluate after an isolated compatibility spike. |
| Anthropic | https://github.com/anthropics/anthropic-sdk-typescript | `@anthropic-ai/sdk` | ADOPT as Claude provider adapter. Official SDK supports Node 20+ and CommonJS require exports, despite package type module. |
| Anthropic | https://github.com/anthropics/skills | Agent Skills `SKILL.md` format and selected references | ADOPT the folder + YAML-frontmatter + instructions/resources pattern. Review each skill's own license and dependencies before copying. Treat document skills as reference material; the PDF guide is Python-oriented and must not be copied wholesale into this Node runtime. |
| Google | https://github.com/googleapis/js-genai | `@google/genai` | ADOPT as Gemini provider adapter. Official SDK supports Node 22+ and has CommonJS exports. Replace/plan migration from the legacy `@google/generative-ai` dependency only after provider tests pass. |
| Google | https://github.com/google/adk-js | `@google/adk` | USE AS DESIGN REFERENCE for deterministic sequential/parallel/routed workflows, typed tools, evaluation and approval flows. Do not add the full runtime in phase 1; its full orchestration surface is unnecessary for the first provider router. |
| Google | https://github.com/google/adk-python | Python ADK | REFERENCE ONLY. Avoid a Python sidecar while the Node ADK and official GenAI SDK cover the immediate requirements. |
| xAI | https://github.com/xai-org/xai-sdk-ts | `@grok/sdk` | OPTIONAL EXPERIMENTAL adapter. Pin an exact version, feature-gate it, and add contract tests before enabling. Upstream README labels the SDK experimental and specifies Node >=22.13. |
| xAI | https://github.com/xai-org/xai-cookbook | API examples | REFERENCE ONLY; verify examples against current SDK/API before use. |

Official public SDKs are not evidence that a provider's internal production assistant is built from the same code. Hosted model inference requires separate provider credentials and may incur usage charges.

## 3. MUSHII components

### Provider interface

All adapters expose the same small internal contract:

- `id`: openai | anthropic | google | xai
- `isConfigured()`: report configuration presence without exposing secret values
- `generate({ model, system, prompt, maxOutputTokens, temperature, timeoutMs })`
- normalized result: `{ text, provider, model, usage, requestId }`
- normalized errors: `AUTH_ERROR`, `RATE_LIMITED`, `TIMEOUT`, `UNAVAILABLE`, `INVALID_RESPONSE`

Provider modules are lazy-loaded only when configured. No key is logged, returned to WhatsApp, stored in Git, or sent to the browser.

### Router

A deterministic router selects one configured provider using task policy, availability, configured model, and optional cost/quality preferences. It must not silently send the same prompt to every provider. Fallback is permitted only when explicitly configured and logged. If no provider is configured, return a clear setup message; do not silently use anonymous third-party endpoints.

### Workflow engine

Use small, resumable MUSHII workflows for research, script creation, review, translation, production planning and PDF packaging. Persist project ID, channel key, step, input references, output version, provider/model, usage, evidence and approval state. Long workflows resume from the last completed step.

### Skill loader

Keep the existing MUSHII skill authoring standard. Load only the relevant skill and its referenced resources for a task. Every skill must declare channel scope, inputs, output contract, evidence requirements, failure behavior, approval gates, license and tests. Keep SIKE Systems, SIKE Cinema and KANE DECODING workspaces isolated.

### Approval and safety gates

- Research findings and drafts remain DRAFT until reviewed.
- Script segments require creator approval before the next segment is generated.
- Publishing, external messages, file sharing, paid API calls beyond configured limits, and production data mutations require explicit authorization.
- Provider failure must not cause an unreviewed fallback model to publish or overwrite approved work.
- Store provider/model and skill version with each artifact for reproducibility.

## 4. Existing MUSHII findings

The current `package.json` declares Node 22.x, CommonJS (no `type: module`), `@google/generative-ai` 0.1.3, Axios, and a Zod 3 override. The Creator Studio currently sends requests through a generic OpenAI-compatible HTTP endpoint and then falls back to `ch.at` and Pollinations. Those anonymous fallbacks do not meet the intended provider accountability and reproducibility standard; the new router should use only configured, identified providers.

The current Creator Studio is draft-only and does not yet implement persistent project state, provider selection, channel-specific workflows, or segment approvals. Preserve its existing commands while introducing the new router behind the current `generateContent` interface.

## 5. Proposed environment variables

- `OPENAI_API_KEY`, optional `OPENAI_MODEL`
- `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`
- `GEMINI_API_KEY`, optional `GEMINI_MODEL`
- `XAI_API_KEY`, optional `XAI_MODEL`
- `MUSHII_AI_DEFAULT_PROVIDER`
- `MUSHII_AI_FALLBACK_PROVIDER` (unset by default)
- `MUSHII_AI_MAX_REQUESTS` / `MUSHII_AI_MAX_DAILY_SPEND` (policy limits; do not assume provider pricing)

Only variable names belong in documentation or examples. Secret values must be entered through the private hosting secret manager, never committed.

## 6. Implementation sequence

1. Add provider contract, configuration validation, and tests without changing current generation behavior.
2. Add OpenAI, Anthropic and Google adapters; verify each with mocked SDK responses and optional live smoke tests when the owner supplies credentials.
3. Add xAI behind an experimental feature flag and exact-version pin.
4. Add deterministic task routing, per-provider timeouts, bounded retries, usage metadata and explicit fallback policy.
5. Connect Creator Studio through its existing `generateContent` seam; retain existing WhatsApp command interface.
6. Add persistent studio project state, channel-specific skill loading and creator approval workflow.
7. Add document/Drive/Gmail workflows only after separate connector/OAuth design and explicit owner authorization.

## 7. Acceptance checks

- Existing `node mushii.js` startup and WhatsApp session behavior remain unchanged.
- Existing Creator Studio parsing/splitting tests continue to pass.
- No provider secret appears in logs, WhatsApp output, Git history or generated artifacts.
- Each adapter passes success, missing-key, timeout, rate-limit and malformed-response tests.
- Router uses exactly one provider per task unless a configured fallback is invoked.
- Unconfigured providers are skipped; no anonymous fallback endpoints are called.
- Channel isolation and creator approval gates are tested.
- Auto Status Publisher files, schedule, media path and behavior are untouched.

## 8. Change boundary

This document records component selection only. No provider package installation, live API calls, key setup, production deployment, WhatsApp session change, or Auto Status Publisher modification is authorized by this design step.
