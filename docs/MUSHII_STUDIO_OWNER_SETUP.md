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

The website is not live yet. sike.systems is registered at Name.com but has no website host or DNS deployment configured. Do not point DNS until hosting, HTTPS and private storage have been verified.

## Required server-side environment

Configure these values in the chosen hosting provider's private environment settings:

- DATABASE_URL — PostgreSQL connection string available only to the server.
- STUDIO_OWNER_PASSWORD_HASH — generated scrypt password hash; never store the plain password here.
- NODE_ENV=production — enables the Secure cookie attribute and blocks owner sign-in unless Express recognizes the request as HTTPS.
- DATABASE_SSL — SSL verification is enabled by default; use DATABASE_SSL=disable only for a trusted local PostgreSQL instance without TLS.
- STUDIO_PORT (optional) — standalone web service port; otherwise the server uses PORT or 3000.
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

Session tokens are hashed before storage. Project rows are tied to the fixed primary-owner identity and all project endpoints require the private owner session. Use a dedicated, restricted database role for the Studio service; do not expose the connection string to the browser.

## Routes

- GET /studio — private Studio login/dashboard shell; no project data is embedded in the HTML.
- GET /api/studio/health — reports whether owner auth and database configuration are present.
- POST /api/studio/login — owner sign-in.
- GET /api/studio/session — validates the cookie and rotates the CSRF token.
- POST /api/studio/logout — ends the session.
- GET /api/studio/projects — returns the owner's project records.
- POST /api/studio/projects — creates a channel-scoped project.
- PATCH /api/studio/projects/:projectId — updates supported project fields.
- GET /api/studio/projects/:projectId/events — reads project history.

## Known first-phase limits

- No AI provider is connected to this website yet.
- No SRT, audio or asset uploads are connected yet.
- No scene director, CapCut handoff, calendar or website automation controls are connected yet.
- The durable background queue exists separately, but its worker has no registered production handlers and is not started by this web API.
- The web API currently uses a five-attempt in-process login limiter. Run one web instance for this phase and add a shared edge/database rate limiter before horizontal scaling.
- This first phase protects access through the server-side owner API and private database connection. It does not create a public Supabase client or expose service-role credentials.
- The website is a standalone process started with npm run start:studio. It is designed to deploy separately from the WhatsApp runtime; do not attach it to the existing bot process.

## Deployment boundary

The branch is code-only. No environment variables have been created, no PostgreSQL instance has been provisioned, no worker has been started, no domain records have been changed and no production deployment has been performed. Complete security review and testing before hosting or DNS work.
