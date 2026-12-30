# MUSHII Skill Authoring Standard

A skill is a small, reusable operating procedure with a defined scope, inputs, outputs, checks and failure behavior. Keep channel-specific skills isolated and use shared skills only for genuinely shared tasks.

## Required layout

    skills/
      shared/
        skill-name/
          SKILL.md
          references/
          templates/
          tests/
      sike-systems/
      kane-decoding/
      sike-cinema/

## Required SKILL.md sections

1. Name and version
2. Channel scope
3. Purpose and trigger conditions
4. Inputs and required context
5. Preconditions and permissions
6. Step-by-step procedure
7. Output contract and file naming
8. Quality checks / acceptance criteria
9. Failure handling and escalation
10. Safety, privacy and approval boundaries
11. References, licences and attribution
12. Test cases and changelog

## Skill execution contract

- One skill performs one coherent job.
- Never invent missing inputs; return a clear MISSING_INPUT or NEEDS_CREATOR_DECISION.
- Every factual output links claims to evidence.
- Every generated artifact carries project ID, channel key, version and status.
- Stop at the stated approval gate.
- Do not call external services, incur costs, publish, or mutate production data unless explicitly authorized.
- Keep secrets in runtime secret storage only.
- Do not let one channel skill read or write another channel's private project files unless a shared workflow explicitly requires a minimal, approved handoff.
- Include at least one happy-path test, one missing-input test and one failure/unsafe-input test.
- Record exact skill version in project logs so results can be reproduced.

## Skill status

DRAFT → TESTED → APPROVED → ENABLED → DEPRECATED.

A new skill is not enabled in production until its tests pass and the creator approves it.
