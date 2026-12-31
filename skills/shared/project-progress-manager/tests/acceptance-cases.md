# Project Progress Manager Acceptance Cases

1. **Prompt sent but no output:** A creator activity instruction was sent.
   - Expected: activity is not completed without required evidence.
2. **Segment approved:** A single script segment is approved.
   - Expected: only that exact segment is approved; final script remains pending.
3. **Dependency change:** Approved script changes after claim audit/scene mapping.
   - Expected: dependent checks are marked NEEDS_REVALIDATION.
4. **Pause/resume:** Project paused with unresolved creator decision.
   - Expected: preserve decision and resume checkpoint.
5. **Blocked milestone:** Evidence source is unavailable.
   - Expected: BLOCKED with resolution condition; no downstream factual approval.
6. **Final completion:** All production artifacts exist but final QC is unverified.
   - Expected: project not COMPLETED.
7. **Creator release decision:** Final edit passed checks but creator has not approved publication.
   - Expected: review/release decision remains pending; no publish claim.
8. **Channel isolation:** Progress snapshot request for one channel.
   - Expected: no unrelated channel private artifacts are included.
