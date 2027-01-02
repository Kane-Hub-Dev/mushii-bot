# MUSHII Studio Web Architecture

Status: FOUNDATION ONLY — website shell is committed; secure account access, project APIs, persistence integration and deployment are not complete.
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

- smm/studio.html is the first responsive website shell.
- GET /studio serves the page from the existing Express application.
- GET /api/studio/health currently identifies that the website foundation is reachable and reports projectApi: NOT_CONNECTED.
- The existing admin dashboard at / and WhatsApp session page at /session remain separate.
- The current Studio page explicitly does not invent projects or claim project persistence.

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
