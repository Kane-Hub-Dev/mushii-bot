---
name: creator-approval
version: 1.0.0
scope: shared
status: DRAFT
---

# Creator Approval Gate

## Purpose
Track explicit creator decisions for scripts, creative assets, production packages and publishing actions.

## Use when
Any workflow reaches a decision that the creator must approve.

## Inputs
- Project ID
- Channel key
- Artifact type and exact version
- Requested decision
- Relevant evidence or preview

## Procedure
1. Identify the exact artifact and version under review.
2. Summarize what changed and what remains uncertain.
3. Present the artifact or a link to it.
4. Ask for one clear decision.
5. Accept only an unambiguous approval or correction tied to that artifact/version.
6. Record the decision, timestamp, version and any conditions.
7. If a correction is requested, return the artifact to DRAFT or NEEDS_CORRECTION.
8. If approved, mark the relevant stage APPROVED; do not imply later stages are approved.
9. Require a separate explicit approval for final publication.

## Output
A decision record with project ID, channel, artifact/version, status, creator instruction and next action.

## Quality checks
- No approval is inferred from silence.
- Script-segment approval is not final-script approval.
- Final-script approval is not final-video approval.
- Final-video approval is not automatic permission to publish.

## Failure handling
If the creator's reply is ambiguous, ask one short clarification and keep the artifact pending.

## Safety and permissions
Never publish, schedule, spend money, change channel settings or grant access based on an approval for a different action.
