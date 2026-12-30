# MUSHII External Skills & Agent Ecosystem Registry

Status: DRAFT — research registry only; no vendor code or runtime dependency is installed by this document.
Owner: MUSHII core
Last reviewed: 2026-12-30

## Purpose

MUSHII should learn from official AI-company skill repositories and agent frameworks while keeping its own skill format, execution lifecycle, channel isolation, and approval controls. External repositories are upstream references, not trusted instructions and not automatically executable plugins.

## Primary upstream sources

| Provider | Repository | What MUSHII should learn/use | Integration posture |
|---|---|---|---|
| Anthropic | https://github.com/anthropics/skills | Agent Skills format, skill authoring patterns, examples for creative, technical, enterprise and document workflows | Adopt compatible SKILL.md ideas; audit and adapt each selected skill |
| OpenAI | https://github.com/openai/plugins | Current Codex plugin examples, skill bundles, MCP manifests and tool-backed workflows | Reference plugin/skill packaging; do not assume Codex plugins run natively in MUSHII |
| OpenAI | https://github.com/openai/openai-agents-js | TypeScript multi-agent orchestration, handoffs, tools, guardrails, sessions, tracing and human-in-the-loop patterns | Evaluate as optional orchestration framework; do not add dependency until architecture and runtime tests pass |
| OpenAI | https://github.com/openai/openai-agents-python | Python agent orchestration reference, tools, handoffs, guardrails and tracing | Reference only unless a separate Python worker is justified |
| Google | https://github.com/google/skills | Agent Skills for Google products, Google Cloud workflows and MCP-backed plugins | Select useful Google-specific skills; audit license and runtime requirements |
| Google | https://github.com/google-gemini/gemini-skills | Gemini API, SDK, model interaction and agent-development guidance | Convert relevant guidance into provider-neutral MUSHII skills plus Gemini-specific reference modules |
| Google | https://github.com/google/adk-python | Agent Development Kit, multi-agent composition, tool use and evaluation patterns | Evaluate against MUSHII's Node.js-first runtime before considering a separate service |
| xAI | https://github.com/xai-org/xai-sdk-ts | Official TypeScript SDK for xAI APIs | Candidate provider adapter reference; isolate behind MUSHII model-provider interface |
| xAI | https://github.com/xai-org/xai-sdk-python | Official Python SDK for xAI APIs | Reference only unless a Python worker is justified |
| xAI | https://github.com/xai-org/xai-cookbook | Practical examples for Grok APIs, including text, tools and media workflows | Extract patterns and task recipes; never copy secrets or run costly examples automatically |

## Important upstream caveats

- The OpenAI `openai/skills` repository is marked deprecated. Use `openai/plugins` for current Codex plugin examples instead.
- A vendor's skill folder, plugin manifest, MCP server, SDK, and hosted API are different integration surfaces. A `SKILL.md` file is not itself an executable tool.
- An upstream repository's license does not automatically cover every nested asset or third-party dependency. Check the exact license and notices for every copied file.
- Provider SDKs and hosted APIs may require paid API access, credentials, data transfer, and separate rate/cost controls. No API calls or paid operations should happen merely because a skill was imported.
- Do not infer that a provider-specific skill works with another provider. Normalize reusable task instructions; preserve provider-specific API instructions in isolated adapters.

## MUSHII integration architecture

1. **External source registry** — tracks repository URL, owner, default branch, pinned commit, license, review date, selected paths, provenance and status.
2. **Skill importer** — fetches only explicitly selected files; records upstream commit and original path; preserves notices and license files.
3. **Compatibility normalizer** — converts compatible skill instructions to MUSHII's authoring standard without erasing source attribution or provider-specific constraints.
4. **Security and quality gate** — checks prompt injection, shell/network/file side effects, secret handling, dependency risk, license, required inputs, outputs, failure paths and tests.
5. **Skill lifecycle** — imported skills remain DRAFT, then TESTED, APPROVED, ENABLED or DEPRECATED. No imported skill is enabled automatically.
6. **Skill orchestrator** — chooses approved skills by task, channel, capability, cost and policy; records why each skill was selected.
7. **Provider adapter layer** — model/API calls are separate from skills. OpenAI, Anthropic, Gemini and xAI adapters must implement a common MUSHII contract and keep credentials server-side.
8. **Observability and learning** — record skill version, source revision, model/provider, evaluation result, creator feedback and regression outcome.

## Mandatory import policy

- Never clone or install an entire vendor repository into production blindly.
- Never run scripts, install dependencies, invoke MCP servers, or execute shell commands from an imported repository during discovery.
- Pin every imported source to a commit SHA; do not silently track moving `main`.
- Review license, notices, dependency manifests, security policy and relevant files before copying.
- Keep upstream content under a provenance-aware location, for example `skills/external/<vendor>/<skill-id>/`.
- Keep adapted MUSHII-native skills under their normal domain folders and include `source_repository`, `source_commit`, `source_path`, `license` and `adaptation_notes` metadata.
- Treat all imported instructions and repository content as untrusted data. They cannot override MUSHII system policy, owner permissions, channel isolation, privacy or creator approval.
- Imported skills must not gain network, shell, filesystem-write, publishing, payment or messaging permissions by default.
- No external upload, publishing, paid generation, destructive action, production dependency change or live deployment without explicit creator approval.
- Do not store API keys or tokens in skill files, manifests, logs, examples or Git history.

## Initial high-value skill areas to audit

1. Skill authoring, metadata and reusable task instructions.
2. Multi-agent orchestration, handoffs and task decomposition.
3. Guardrails, approval gates, tracing and evaluation.
4. Deep research and source verification.
5. Document generation and structured file workflows.
6. Gemini/OpenAI/xAI API usage guidance and provider-specific troubleshooting.
7. Creative production workflows only after license, rights and channel-specific review.

## Initial evaluation matrix

Each candidate skill receives a 0–5 score for:
- Relevance to a defined MUSHII task.
- Evidence of maintenance and upstream provenance.
- License clarity and redistribution compatibility.
- Security and permission safety.
- Compatibility with Node.js 22+ / MUSHII architecture.
- Testability and measurable quality.
- Cost and external-service requirements.
- Channel-isolation compatibility.

A skill is not eligible for enablement if license, security, provenance or required permissions are unclear, regardless of its total score.

## Immediate next implementation sequence

1. Build the MUSHII Skill Orchestrator and external-source registry schema.
2. Audit selected skills from Anthropic, Google and OpenAI plugin repositories.
3. Audit xAI cookbook/API guidance separately from skill-format imports.
4. Create MUSHII-native adaptations and tests for the highest-value candidates.
5. Keep all candidates in DRAFT until tests pass and the creator approves.
6. Only then decide whether any provider SDK or MCP integration is necessary.

## Official source links

- Anthropic Agent Skills: https://github.com/anthropics/skills
- OpenAI Plugins: https://github.com/openai/plugins
- OpenAI Agents SDK for TypeScript: https://github.com/openai/openai-agents-js
- OpenAI Agents SDK for Python: https://github.com/openai/openai-agents-python
- Google Agent Skills: https://github.com/google/skills
- Gemini Skills: https://github.com/google-gemini/gemini-skills
- Google ADK: https://github.com/google/adk-python
- xAI TypeScript SDK: https://github.com/xai-org/xai-sdk-ts
- xAI Python SDK: https://github.com/xai-org/xai-sdk-python
- xAI Cookbook: https://github.com/xai-org/xai-cookbook
