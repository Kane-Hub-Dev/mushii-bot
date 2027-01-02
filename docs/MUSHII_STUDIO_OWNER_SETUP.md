# MUSHII Studio — Private Owner Setup

MUSHII Studio is a private single-owner workspace. There is no public registration, customer account system or team workspace.

## Current build status

The feature branch now contains:
- A responsive private Studio login and dashboard at /studio.
- Owner sign-in using a server-side scrypt password hash.
- Twelve-hour HttpOnly, SameSite=Strict session cookies.
- SHA-256 session-token storage (the raw session token is not stored in PostgreSQL).
- Same-origin checks and a per-session CSRF token for state-changing requests.
- A five-attempt / fifteen-minute in-process sign-in limiter.
- PostgreSQL-backed project creation, listing, pause/resume, update and event history.
- Channel validation for SIKE Systems, SIKE Cinema and KANE DECODING.
- A separate owner-protected Production Room at /production.
- Project-scoped Script Studio with immutable draft versions and explicit owner locking of the approved narration script.
- Bounded word-level comparison between the locked script and its linked SRT transcript; this is a text check only, not an audio or synchronization verification.
- SRT upload with a 2 MB limit, strict timestamp validation, and preserved cue timing.
- Versioned SRT source documents stored against the selected project.
- Deterministic SRT-to-scene grouping with channel-specific starting directions (documentary, cinematic, or flat 2D).
- Editable scene directions, owner approval, project event records, and a CapCut Desktop CSV edit-sheet export.

The website is not live yet. sike.systems is registered at Name.com but has no website host or DNS deployment configured. Do not point DNS until hosting, HTTPS and private storage have been verified.

## Required server-side environment

Configure these values in the chosen hosting provider's private environment settings:

- DATABASE_URL — PostgreSQL connection string available only to the server.
- STUDIO_OWNER_PASSWORD_HASH — generated scrypt password hash; never store the plain password here.
- NODE_ENV=production — enables the Secure cookie attribute and blocks owner sign-in unless Express recognizes the request as HTTPS.
- DATABASE_SSL — SSL verification is enabled by default; use DATABASE_SSL=disable only for a trusted local PostgreSQL instance without TLS.
- STUDIO_PORT (optional) — standalone web service port; otherwise the server uses PORT or 3000.
- STUDIO_STORAGE_DIR — required for narration audio uploads; configure this as a private persistent mounted volume outside the application repository and public website directory. The service refuses audio upload when this is unset or points inside the app tree.
- STUDIO_TRUST_PROXY=1 — set only when the hosting provider terminates TLS at a trusted reverse proxy that overwrites forwarded-protocol headers. This enables Express to recognize the HTTPS request. Never enable it behind an untrusted proxy.

Do not put any of these values in frontend code, GitHub commits, public build variables or client-side configuration.

### Generate the owner password hash

On a trusted local computer, run the repository setup helper in an interactive terminal:

~~~sh
node scripts/hash-studio-password.js
~~~

The helper asks for the password twice without echoing it and prints STUDIO_OWNER_PASSWORD_HASH=... . Copy only the generated hash into the host's private environment settings. Do not paste the plaintext password into chat, GitHub issues or source files.

Use a unique password of at least 12 characters. Keep the hash private as well.

## Run the standalone website service

The website uses a separate process entry point and does not load the WhatsApp/Baileys runtime:

~~~sh
npm run start:studio
~~~

Deploy this as a separate web service from the MUSHII WhatsApp bot. The Studio service requires DATABASE_URL and STUDIO_OWNER_PASSWORD_HASH at startup and checks the database before listening. It serves the dashboard at / and /studio. Keep it on a separate host/service or independent process configuration so web deployments and restarts do not interrupt the live bot.

## PostgreSQL tables created by the web API

On first Studio API use, the backend creates:
- mushii_studio_sessions
- mushii_studio_projects
- mushii_studio_project_events
- mushii_studio_scripts
- mushii_studio_srt_documents
- mushii_studio_transcript_audits
- mushii_studio_audio_assets
- mushii_studio_scene_plans

Session tokens are hashed before storage. Project rows are tied to the fixed primary-owner identity and all project endpoints require the private owner session. Use a dedicated, restricted database role for the Studio service; do not expose the connection string to the browser.

## Routes

- GET /studio — private Studio login/dashboard shell; no project data is embedded in the HTML.
- GET /production — private Production Room shell; all project data still requires the owner API session.
- GET /api/studio/health — reports whether owner auth and database configuration are present.
- POST /api/studio/login — owner sign-in.
- GET /api/studio/session — validates the cookie and rotates the CSRF token.
- POST /api/studio/logout — ends the session.
- GET /api/studio/projects — returns the owner's project records.
- POST /api/studio/projects — creates a channel-scoped project.
- PATCH /api/studio/projects/:projectId — updates supported project fields.
- GET /api/studio/projects/:projectId/events — reads project history.
- GET /api/studio/projects/:projectId/script — reads the latest script and version history.
- POST /api/studio/projects/:projectId/script — saves a new immutable draft version.
- POST /api/studio/scripts/:scriptId/lock — explicitly locks the latest script version.
- POST /api/studio/projects/:projectId/srt — validates and versions an SRT upload linked to the latest locked script.
- GET /api/studio/projects/:projectId/srt/audit — reads the latest text-comparison report.
- POST /api/studio/projects/:projectId/srt/audit — compares latest SRT text with its linked locked script and records the result.
- GET /api/studio/projects/:projectId/research — lists private source references for the selected project.
- POST /api/studio/projects/:projectId/research — records a source URL, publisher, date, evidence type and claim note.
- PATCH /api/studio/research/:sourceId — changes owner-set status and claim notes.
- POST /api/studio/projects/:projectId/audio — uploads an audio file attached to the current SRT and latest locked script.
- GET /api/studio/projects/:projectId/audio/latest — reads the current project's latest audio metadata.
- GET /api/studio/audio/:audioId/play — streams private owner-only audio with HTTP byte-range playback support.
- GET /api/studio/projects/:projectId/srt — reads the latest uploaded SRT cues.
- POST /api/studio/projects/:projectId/scene-plans — creates a timing-preserving scene draft from an SRT.
- GET /api/studio/projects/:projectId/scene-plans/latest — reads the latest scene plan.
- PATCH /api/studio/scene-plans/:planId/scenes/:sceneIndex — saves editable visual and editing directions.
- POST /api/studio/scene-plans/:planId/approve — records explicit owner approval.
- GET /api/studio/scene-plans/:planId/capcut.csv — exports a CapCut edit sheet.

## Known first-phase limits

- No AI provider is connected to this website yet.
- Narration audio upload and private in-browser playback are implemented when STUDIO_STORAGE_DIR is configured on a persistent private volume. Supported formats are MP3, WAV, M4A, OGG and FLAC, up to 100 MB.
- The audio is linked to the exact SRT and latest locked script. Audio playback enables manual listening; no automated waveform analysis, speech recognition, audio/SRT synchronization verification, or audio editing is implemented. The transcript check compares normalized text only; it does not verify audio, pronunciation, voice quality, timings, or synchronization.
- Script drafting is a manual editor in this phase; no AI provider is connected to generate or research the script.
- The scene draft is deterministic grouping logic, not an AI-generated creative treatment. AI provider integration is not connected. Each uploaded SRT is linked to the latest locked script version; a newer draft must be locked before another SRT can be imported.
- The CapCut handoff is a CSV edit sheet, not a native CapCut project and does not control CapCut Desktop.
- Research references are stored per project. Source status is owner-controlled; saving a link does not fetch the page or automatically verify its claims.
- General asset library, calendar and website automation controls are not connected yet.
- The durable background queue exists separately, but its worker has no registered production handlers and is not started by this web API.
- The web API currently uses a five-attempt in-process login limiter. Run one web instance for this phase and add a shared edge/database rate limiter before horizontal scaling.
- This first phase protects access through the server-side owner API and private database connection. It does not create a public Supabase client or expose service-role credentials.
- The website is a standalone process started with npm run start:studio. It is designed to deploy separately from the WhatsApp runtime; do not attach it to the existing bot process. The SRT/scene endpoints are mounted as a second owner-authenticated router and share the private Studio session and CSRF token.

## Deployment boundary

The branch is code-only. No environment variables have been created, no PostgreSQL instance has been provisioned, no worker has been started, no domain records have been changed and no production deployment has been performed. Complete security review and testing before hosting or DNS work.


## Focused Studio verification

- `npm run studio:syntax` checks the standalone Studio server and production API entry files.
- `npm run test:studio:focused` runs the Studio owner-auth, browser-shell, SRT, transcript-audit, private audio-storage, research validation and production API tests.
- The `Sync feature branch npm lockfile` workflow regenerates and commits package-lock.json when package.json or package-lock.json changes on this feature branch. It does not deploy the application.


## Private Idea Discovery

- `GET /ideas` and `POST /ideas` provide the owner-only channel-separated idea board.
- `PATCH /ideas/:ideaId` lets the owner update an idea's details or status.
- `POST /ideas/:ideaId/create-project` converts an idea only after its status is explicitly set to `SELECTED`; the created project remains linked to the source idea.
- Formats are channel-validated: SIKE Systems documentaries/systems explainers/investigations; SIKE Cinema original short films/cinematic fiction/serial stories; KANE DECODING flat 2D explainers/financial literacy/financial diagrams.
- The idea board does not claim ideas are AI-researched or verified. AI-based discovery is a later integration that requires a configured provider.
