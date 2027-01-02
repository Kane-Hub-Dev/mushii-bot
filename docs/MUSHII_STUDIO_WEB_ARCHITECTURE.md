# MUSHII Studio Web Architecture

Status: PHASE 1 CODE IMPLEMENTED — owner authentication, private project API and a connected dashboard are committed on the feature branch; server configuration, hosting and deployment are not complete.
Branch: feature/sike-cinema-editing-director

## Product direction

The website is the creator's primary MUSHII interface. WhatsApp commands are not the primary workflow and must not be required to operate the creator studio. WhatsApp may remain as an optional companion interface for notifications or quick actions.

Primary website domain target: https://sike.systems

The creator must be able to use a visual dashboard to:
- choose SIKE Systems, SIKE Cinema or KANE DECODING;
- create, resume, pause and complete projects;
- receive one clear next activity at a time;
- review and approve or request changes to ideas, research, scripts, scene plans and final packages;
- upload narration SRT files and project assets;
- see project status, blockers, activity history and saved outputs;
- follow CapCut Desktop instructions without typing bot commands.

## Current implementation

- smm/studio.html is now the responsive private owner login and dashboard.
- GET /studio serves the Studio page with noindex and no-store response headers.
- lib/studio-web.js provides a dedicated owner-only API mounted below /api/studio.
- Owner authentication uses a server-side scrypt password hash, twelve-hour HttpOnly/SameSite=Strict session cookies, hashed session tokens, same-origin checks and a per-session CSRF token.
- PostgreSQL-backed project records and project event history are created lazily by the Studio API; every project query is restricted to the fixed primary-owner identity and validated channel IDs.
- The dashboard connects to real project list/create/pause/resume operations and derives its counts from saved database records.
- scripts/hash-studio-password.js creates the owner password hash without echoing the password.
- The existing admin dashboard at / and WhatsApp session page at /session remain separate.
- Server credentials and database connection strings are never sent to the browser.

## Required architecture before live use

### Authentication and session security
- Implement a dedicated owner sign-in flow. Do not reuse or expose SESSION_PAGE_TOKEN in browser JavaScript.
- Password verifier / identity configuration must be server-side environment configuration, never committed.
- Use secure, HttpOnly, SameSite cookies, CSRF protection for state-changing requests, rate limiting, session expiry and logout.
- Require HTTPS in production. Do not accept owner credentials over plain HTTP.
- Do not treat a hidden URL or client-side-only password as authentication.
- Restrict project, file and provider operations to the authenticated primary creator.

### Project API and storage
- Build authenticated APIs for channel/project listing, project creation, progress, activities, artifacts, decisions, uploads and downloads.
- Reuse and adapt the existing project-progress and project-context contracts, but do not expose filesystem paths or raw store contents.
- Validate channel/project identity and every payload on the server.
- Store metadata durably. Evaluate PostgreSQL for multi-instance deployment; filesystem JSON stores are not a safe shared store across ephemeral or multiple instances.
- Store uploaded files outside public static directories; validate MIME, extension, size and ownership.
- Use versioned artifact approvals and immutable decision history.

### AI/provider boundary
- Keep provider keys and model credentials server-side only.
- The browser sends a creator request to an authenticated server endpoint; it never receives provider credentials.
- Return traceable draft artifacts with provider/model metadata where available.
- Do not claim a provider ran unless a real request succeeded.
- Creator approval remains required for locked scripts, scene plans and release readiness.

### Production channel workflows
- SIKE Systems: idea → evidence dossier → script → claim audit → creator approval → SRT → documentary scene plan → CapCut handoff → QC.
- KANE DECODING: idea → finance research/data ledger → script and claim audit → creator approval → SRT → flat 2D explainer scenes → chart/source audit → CapCut handoff → QC.
- SIKE Cinema: preserve the canonical P01–P07 V5.0 prompt chain; project canon, character continuity, generation planning, sound and editing are creator-approved stages.

### Hosting and domain
- Name.com domain ownership does not itself host the website.
- DNS must point sike.systems to a hosting platform that accepts custom domains and provides HTTPS.
- A DNS record cannot change a nonstandard application port into browser-default HTTPS. The existing Enzonic app port and lack of a granted HTTPS domain must be considered before pointing the apex domain directly there.
- Hosting target must be selected and TLS/custom-domain support verified before changing Name.com DNS.
- Keep WhatsApp bot runtime and web hosting separable so website changes do not interrupt the live bot or Auto Status Publisher.
- Do not publish secrets, session files or WhatsApp credentials in the web service.

## Deployment gates

1. Finish the website shell and review its visual direction.
2. Implement and test authentication.
3. Implement authenticated project APIs and durable persistence.
4. Run unit/integration/security checks and verify channel isolation.
5. Choose and verify the web host, custom-domain support, HTTPS and storage.
6. Obtain creator approval before DNS changes or production deployment.
7. Verify sign-in, project creation, resume, SRT upload, approval and logout on the deployed domain.

No domain DNS changes or production deployment are authorized by this architecture document.
## Website-independent automation requirement

The Studio website is a control plane and must not be the process that keeps automation alive. Scheduled jobs and long-running work must execute in backend worker processes that are independent of the website frontend and its domain.

### Availability behaviour
- If the website frontend, DNS or domain is unavailable while backend workers and storage remain healthy, scheduled and queued automation continues. The website may be unavailable for monitoring and user interaction, but it must not stop jobs.
- If the backend worker host is unavailable, no local worker can execute jobs during that outage. Jobs and schedules must be stored durably so eligible work can resume safely after recovery.
- If the database or required external provider is unavailable, workers must apply bounded retries and backoff, retain job state, and expose failures when the service returns.

### Required worker design
- Separate web process and worker process entrypoints and deploy/restart policies.
- Use durable job and schedule storage; do not rely on in-memory timers, browser tabs, open WebSocket connections or website requests.
- Record job ID, owner, channel, project, task type, schedule, status, attempts, next run, lease/heartbeat, timestamps and result/error metadata.
- Use idempotency keys, leases and recovery of expired running jobs to avoid duplicate publication or repeated irreversible actions.
- Keep channel isolation and creator approval gates. No automated publish, send or external side effect may bypass an explicit policy/approval requirement.
- Expose read-only worker health and job status through authenticated APIs when the website is online again.
- Add monitoring/alerts independent of the Studio website, so worker failures are not invisible during a frontend outage.

### Acceptance tests
- Stop the website process while workers remain online; verify scheduled test jobs still execute and are recorded.
- Restart the website; verify it reads the same durable job state and shows completed/running/failed jobs accurately.
- Stop a worker before a scheduled job; restart it; verify the overdue eligible job is recovered once, not duplicated.
- Simulate provider/database failure; verify retry/backoff and visible terminal failure behaviour.
- Verify no real WhatsApp status, message, upload or publishing side effect is used in test cases.


## Durable job queue and worker foundation

Implemented on the feature branch:
- lib/studio-job-queue.js provides PostgreSQL-backed job records, future runAt scheduling, unique idempotency keys, transactional claims with FOR UPDATE SKIP LOCKED, worker leases, heartbeats, retry/backoff, terminal failure, creator-scoped listing and queued-job cancellation.
- workers/studio-worker.js is a separate process entrypoint and supports explicit registered handlers, heartbeat renewal, graceful stop signals and retry recording.
- npm run worker:studio is the worker start command. It requires DATABASE_URL.
- lib/database.js exposes the shared PostgreSQL pool for the queue.

Safety boundary:
- The worker currently has an intentionally empty handler registry and exits rather than claiming jobs. No automation handler is production-enabled yet.
- No WhatsApp status, message, publishing or other external side effect is connected to this queue.
- Job creation is not yet exposed through the website API or authenticated creator UI.
- The queue is durable only when PostgreSQL is configured and reachable. If the database is down, enqueue/claim operations fail; no false local-memory fallback is used.
- A worker outage pauses execution; eligible queued jobs and expired leases can be recovered after a worker restarts.
- Future job handlers must be idempotent and must enforce creator approval and channel isolation before any external action.

Verification:
- tests/studio-job-queue.test.js covers input validation, schema creation, idempotent enqueue SQL, transactional claim behaviour and worker success/failure handling.
- CI includes this test file in the dependency-free test stage.
- This is code-level foundation only; no production PostgreSQL instance or live worker was started from this change.


## Phase 1 implementation boundary

The website has code for a private owner login and real project CRUD, but it is not ready to be exposed publicly until the server has DATABASE_URL and STUDIO_OWNER_PASSWORD_HASH configured and serves the page over HTTPS. Use docs/MUSHII_STUDIO_OWNER_SETUP.md for setup requirements. No hosting, database, domain DNS or production deployment has been configured by this work.

The current website/API still does not include AI-provider execution, project file uploads, SRT narration intake, scene-plan generation, CapCut handoff, production calendar or UI controls for the durable worker queue. Those are subsequent build stages. The existing queue worker has no production handlers and is not connected to this website.
