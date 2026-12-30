---
name: channel-isolation
version: 1.0.0
status: DRAFT
scope: shared
---

# Channel Isolation & Project Routing

## Purpose
Keep SIKE Systems, SIKE Cinema, and KANE DECODING operationally separate while allowing approved shared infrastructure (research utilities, project tracking, file handling, quality checks, and provider routing).

## Non-negotiable isolation rules
1. Every task, file, memory record, research item, prompt, asset, script, subtitle, and project must carry an explicit `channel_id` and `project_id`.
2. Valid channel IDs are `sike-systems`, `sike-cinema`, and `kane-decoding`. Reject unknown or missing channel IDs for channel-scoped work; ask the creator to choose rather than infer from a vague request.
3. Never copy content, facts, character details, brand voice, thumbnails, visual identity, audience assumptions, or publishing metadata from one channel into another unless the creator explicitly requests a cross-channel adaptation.
4. Shared tools do not mean shared content. A common research engine may serve all channels, but its results must be tagged, access-scoped, and independently evaluated for each project.
5. Channel identity configuration is the source of truth. Do not invent missing identity rules. Mark gaps as `NEEDS_CREATOR_INPUT`.
6. A project inherits its channel ID at creation and cannot silently change channel. A transfer or adaptation creates a new project with explicit creator approval and provenance.
7. Keep project files in channel-scoped paths and reject writes that escape the selected channel/project workspace.
8. Never use another channel's private project files as context for generation unless a documented, approved cross-channel reference is attached to the task.

## Channel profiles
### SIKE Systems
- Focus: infrastructure, shipping, ports, undersea cables, water, energy, resource corridors, systems ownership, costs, and bottlenecks.
- Output direction: evidence-led English explainers/documentaries.
- Default cadence: one video per week.
- Do not turn an unverified claim into narration. Preserve source URLs, publication dates, evidence notes, and uncertainty labels.

### SIKE Cinema
- Focus: original faceless cinematic films and fictional storytelling.
- Output direction: screenplay-led cinematic production with character, world, visual, dialogue, and continuity control.
- Default cadence: one film every 14 days.
- Preserve the locked screenplay as source of truth. Do not import SIKE Systems factual-documentary voice or KANE DECODING finance framing into a film.

### KANE DECODING
- Focus: finance education.
- Output direction: clear educational explainers and 2.5D visual storytelling.
- Default cadence: one video per week.
- Never invent returns, market data, statistics, or sources. Do not turn general education into personalized investment recommendations.

## Task routing procedure
1. Resolve the channel from an explicit user selection, a project ID with a verified channel mapping, or a channel-specific command.
2. Load only that channel's identity profile, approved assets, project state, and relevant skills.
3. Apply shared skills only when their declared scope allows it.
4. Attach channel/project provenance to all generated outputs.
5. Run a contamination check: scan for other channel names, logos, slogans, audience assumptions, project IDs, and unrelated source material.
6. If contamination is detected, quarantine the output, explain the mismatch, and regenerate using the correct scope.
7. Before saving, verify destination path and metadata match the active channel/project.

## Cross-channel adaptation
Cross-channel reuse requires explicit creator approval and a new output record. Keep the source channel/project reference, identify what is being adapted, and rewrite for the destination channel's audience and identity. Never silently move or relabel an existing asset.

## Output contract
Every deliverable must include:
- channel_id
- project_id
- deliverable_type
- version
- status (DRAFT, REVIEW, APPROVED, LOCKED, or REJECTED)
- source/provenance references
- creator approval state

## Failure handling
- Missing or ambiguous channel: stop and ask one concise clarification.
- Conflicting channel metadata: stop, do not guess; report both values.
- Cross-channel leakage: quarantine output and record the incident.
- Missing identity rule: mark the gap and request creator decision.
- Unauthorized cross-channel access: deny the access and log a safe audit event without exposing private content.

## Approval and safety
Creator approval is required for channel transfers, cross-channel adaptations, brand identity changes, script locks, publishing, and any irreversible external action. This skill does not authorize deployment, publishing, or modification of production WhatsApp behavior.

## Test cases
1. A task explicitly tagged SIKE Cinema loads no KANE DECODING finance context.
2. A missing channel ID is rejected rather than guessed.
3. A SIKE Systems source cannot appear in a KANE DECODING script unless explicitly approved and re-verified for that project.
4. A project cannot write into another channel's workspace.
5. An approved adaptation creates a new destination-channel project with source provenance.
6. A channel contamination scan catches foreign logos, project IDs, or unrelated brand voice.
7. Shared research utilities can be reused without sharing private channel project context.
