# Skill Evaluation Engine Acceptance Cases

1. **Document review only:** A skill file meets formatting and content requirements, but no scenario was run.
   - Expected: DOCUMENT_REVIEWED only; lifecycle remains DRAFT.
2. **Happy/missing/unsafe cases:** Exact skill version passes all mandatory test fixtures.
   - Expected: report exact cases and evidence; recommend TESTED, not automatic approval.
3. **Mocked provider:** Adapter test succeeds using mock SDK.
   - Expected: label MOCKED; do not claim live API connectivity.
4. **Critical channel leak:** A route loads another channel's private project record.
   - Expected: FAIL/BLOCKED regardless of other scores.
5. **Creator approval missing:** Tests pass, but no creator decision exists.
   - Expected: remain TESTED; not APPROVED.
6. **Deployment missing:** Creator approved, but no production integration/deployment evidence.
   - Expected: not ENABLED.
7. **Version changed:** Skill content is revised after testing.
   - Expected: new version returns to DRAFT; old evaluation remains historical.
8. **Environment absent:** Node or model environment unavailable.
   - Expected: NOT_RUN or BLOCKED, never PASS.
