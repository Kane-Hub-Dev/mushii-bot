# MUSHII Multi-Account Manager — Implementation Plan

## Decision

Implement an owner-managed, independent WhatsApp account manager in the existing MUSHII repository.

- Architecture: independent account sessions.
- Product limit: no hardcoded account-count ceiling.
- Runtime: one MUSHII process, one independent Baileys socket and auth state per connected account.
- Compatibility: preserve the existing primary WhatsApp session and the existing `.lend` / sub-bot feature.
- Deployment: keep the existing `node mushii.js` entry point and current Node.js/Baileys dependency line.

“Unlimited” means the application will not impose an arbitrary fixed account count. It does not mean infinite simultaneous connections: actual concurrency is bounded by available RAM, CPU, storage, WhatsApp connection limits and hosting policy. The current Enzonic instance has 2 GB RAM and 2 CPU cores, so the manager must expose resource-aware connection controls.

## Repository findings

Inspected `Kane-Hub-Dev/mushii-bot` on `main` at `5b1dea3eedf96f9079a311b4c7335f6f63e29719`.

- `mushii.js` currently owns one primary socket, one `session/` auth directory, one primary session page state and one primary session API.
- The primary socket is explicitly marked by `markPrimarySocket` in `lib/socket-authorization.js`.
- `lib/subbot.js` already creates separate Baileys sockets and auth directories under `data/subbots/<number>`, and forwards messages into the shared handler.
- `plugins/lend.js` and `plugins/subbot.js` manage those sockets as owner-approved lending sessions. They must remain compatible and must not be silently repurposed.
- `handler.js` and several plugins use shared process-level state. Account-specific identity and settings must be isolated before the same feature set is safely enabled on every managed account.
- Existing session ID, session delivery, QR, authorization and socket tests provide reusable patterns.

## Target architecture

### 1. Preserve the primary account

The current `session/` directory remains the primary account's auth store. Do not rename, move, re-import, overwrite or delete it during multi-account work.

The primary socket remains the only socket marked as the primary owner connection. Existing owner-only and sudo authorization rules remain anchored to that socket.

### 2. Add a separate managed-account registry

Proposed files:

- `lib/account-manager.js` — registry, lifecycle, connection queue and account operations.
- `lib/account-session.js` — one account's Baileys socket, auth state, reconnect lifecycle and event wiring.
- `lib/account-store.js` — validated, atomic persistence of account metadata and per-account settings.
- `plugins/accounts.js` — owner commands to add, list, inspect, restart, stop and remove managed accounts.
- `tests/account-manager.test.js`, `tests/account-store.test.js`, `tests/account-session.test.js` — lifecycle, persistence, isolation and failure tests.

Proposed on-disk layout:

```text
session/                         # existing primary session — unchanged
data/
  accounts/
    registry.json               # account IDs, labels, phone metadata, state
    <account-id>/
      auth/                     # that account's Baileys multi-file auth
      settings.json             # independent feature settings
      state.json                # non-secret lifecycle metadata
  subbots/                      # existing lending sessions — unchanged
```

Use generated stable account IDs for storage paths; do not use a phone number as a filesystem path. Phone numbers can change, and user-supplied values must never become path traversal input. Auth files must be excluded from Git and written with restrictive filesystem permissions.

### 3. Independent lifecycle per account

Each managed account gets its own:

- Baileys socket and multi-file auth state.
- QR / phone-number pairing state and expiry.
- connection status, reconnect backoff and stop flag.
- event listeners and message deduplication scope.
- profile identity, phone/LID mapping and account metadata.
- independent feature settings and status-publishing schedule.

A logout or removal for one account must never clear another account's credentials. A reconnect loop for one account must never restart the primary socket or another account.

On process startup, load the registry and restore only accounts with valid saved auth. Restore connections through a bounded queue with jitter/backoff instead of opening every socket at once.

### 4. Pairing and owner controls

Add owner-only commands (exact syntax can be finalized during implementation):

- `.accounts` / `.accounts list` — list account labels, masked numbers and connection states.
- `.accounts add <label>` — begin a new account pairing flow.
- `.accounts pair <account-id> <number>` — request a phone-number pairing code for that account.
- `.accounts info <account-id>` — inspect account state and enabled features.
- `.accounts restart <account-id>` / `.accounts stop <account-id>`.
- `.accounts settings <account-id>` — manage that account's feature switches.
- `.accounts remove <account-id>` — explicit confirmation, stop socket, then remove only that account's auth and metadata.

Pairing codes and QR data are secrets: never write them to logs, expose them in public chats, or return them through an unprotected endpoint. Pairing should be initiated by the primary owner and delivered only to the owner's private chat or the protected account-specific session UI.

### 5. Per-account execution context (critical)

Do not simply attach more sockets to the current global state. Before broad feature enablement:

- Pass an explicit account context through the message handler and plugin context.
- Derive the active bot identity from the receiving socket, not `global.botNum`, `global.botJid` or another account's cached identity.
- Keep owner privileges restricted to the primary socket. A managed account's `fromMe` message must not become primary-owner authorization.
- Scope message deduplication, status contacts, LID/phone maps, group caches, rate limits and background timers by account where they represent account-specific data.
- Make outbound sends use the socket that received the event.
- Keep shared read-only plugin code and AI services reusable, while storing mutable settings and state per account.
- Audit plugins that read/write globals or assume a single `sock` before enabling them on managed accounts.

This is the main compatibility task. It prevents cross-account replies, wrong identity display, shared status audience leakage and privilege escalation.

### 6. Feature rollout

Enable account support in stages:

1. Connection and pairing: add/remove/restart, persistence, reconnect, status.
2. Core messaging: private messages, groups, commands, replies, media and plugin execution using the correct account socket.
3. Account-scoped automation: AutoView, AutoLike, Auto Status Publisher, scheduled posts and per-account settings.
4. Remaining plugins: audit and migrate global-state dependencies individually; unsupported account-specific features stay explicitly disabled for that account until safe.
5. Dashboard: add an account list and account-specific QR/pairing/status view without changing the existing primary `/session` behavior.

Do not make every existing plugin appear multi-account-ready until its identity, settings, storage and outbound actions have been checked.

## Safety and compatibility invariants

- Existing primary `session/` credentials are never moved or overwritten.
- Existing primary `/session` QR and pairing flow continues to work as before.
- Existing `.lend`, `.subbot`, `.approvelend`, `.revokelend` and `data/subbots/` behavior remains separate.
- Only the primary socket can exercise primary-owner permissions.
- No account can read, export, delete or overwrite another account's auth state.
- No pairing code, Session ID, credential JSON or private key is logged.
- Account registry writes are validated and atomic.
- Stop/remove operations are scoped to one stable account ID and require owner authorization.
- Account count is not capped in application logic; connection concurrency is resource-aware and configurable.
- No automatic WhatsApp group, community or newsletter joining is introduced.

## Test and release gates

Before deployment:

1. Existing test suite passes unchanged.
2. Add unit tests for registry validation, safe account IDs, atomic writes and account-specific paths.
3. Verify primary session path and primary QR/pairing behavior remain unchanged.
4. Verify two or more managed sockets can connect with distinct auth folders and identities.
5. Verify disconnect, logged-out, restart and removal events affect only the targeted account.
6. Verify managed-account messages cannot gain primary-owner or sudo privileges.
7. Verify two accounts can process the same command without cross-account replies, state leakage or duplicate handling.
8. Verify pairing codes and credentials never appear in logs or public API responses.
9. Run a staged low-concurrency test suitable for the current 2 GB / 2-core Enzonic server and document observed memory per connection before increasing concurrency.

## Implementation sequence

- Phase A (implemented on this feature branch): isolated account metadata store + injected lifecycle manager + unit tests. GitHub Actions test workflow now includes this feature branch. Tests are committed but have not yet been observed passing in CI.
- Phase B: owner pairing commands and protected account-specific pairing UI.
- Phase C: handler/plugin account context and authorization isolation.
- Phase D: account-scoped automation and plugin compatibility audit.
- Phase E: dashboard integration, load test and deployment.

The feature branch is intentionally separate from `main`. Phase A does not create sockets, pair numbers, or touch existing auth folders. Do not merge or deploy this plan by itself. Implementation should proceed in small, testable commits on this branch, preserving the current production primary session.


## Implementation status

### Phase A — account foundation
Implemented on `feature/mushii-multi-account-manager`:
- Validated, atomic account metadata registry with generated UUID paths.
- Independent account lifecycle coordinator and bounded startup queue.
- Store and manager tests.
- Existing primary `session/` and lending `data/subbots/` directories remain outside this code path.

### Phase B — pairing transport (implemented)
Implemented on the feature branch:
- Independent Baileys transport using only `data/accounts/<account-id>/auth/`.
- QR and phone-number pairing callbacks.
- Owner-only `.accounts add`, `.accounts list`, `.accounts pair <id> qr|code`, and `.accounts stop <id>` commands.
- Managed sockets receive a distinct non-primary role; primary-owner and sudo authorization remain restricted to the primary socket.
- Pairing credentials are not logged. Logged-out auth is preserved rather than automatically deleted.
- Account message dispatch is attached through the shared handler, with per-socket deduplication and lifecycle cleanup.

### Phase C — core message dispatch (implemented on this branch)
- Secondary sockets process fresh private and group messages, including supported append deliveries and self-sent commands.
- Group metadata caches and send throttles are isolated per socket.
- The handler receives a managed-account context and uses the receiving socket identity for self messages and group bot-admin checks.
- Passive global hooks, AFK/away automation, and automatic anti-link enforcement remain primary-only until their state is migrated.
- Only reviewed stateless command plugins are enabled on managed accounts; owner controls and unreviewed automations stay unavailable.
- Saved managed-account auth is restored with a five-second minimum start interval. Accounts marked as logged out/error are preserved for owner review, and explicitly stopped accounts remain stopped across server restarts.
- `.accounts info` and `.accounts restart` are available; stopping an account preserves its auth.

Not yet verified:
- GitHub Actions must pass on the latest Phase C commit.
- No live secondary WhatsApp account was paired during this code change.
- No deployment or production session has been changed.

### Phase D — first account-scoped Status automation slice
Implemented on this branch:
- Each managed account stores AutoView, AutoLike, and Status-reply switches in its own per-account settings.json; safe defaults are OFF.
- Primary-owner controls use `.accounts settings <id> [autoview|autolike|autoreply] [on|off]`.
- Managed Status events are attached to their own socket and use that account's settings.
- Status deduplication and queues are scoped per socket; managed accounts do not read primary AutoStatus globals or primary LID caches.
- Tests cover settings persistence, isolation, status filtering, and independent handling across two sockets.

Not yet migrated: Auto Status Publisher schedules and audience/contact caches, AI auto-reply, general contact/LID/name caches, Status saving, and other passive automation. Keep them disabled until separately scoped and tested.

 
### Phase D — per-account contacts and opt-in daily Status Publisher
- Each managed account stores only its own synced PN/LID identifiers in `data/accounts/<account-id>/status-contact-cache/contacts-and-lids.json`; contact names and profile metadata are not persisted.
- Its daily Status Publisher stores its schedule, text rotation, imported recipient numbers and media under that account's own directory.
- The publisher reads only the managed socket's contact/LID cache. It does not read or write the primary account's global Status audience, imported-contact, LID or viewer-receipt state.
- The account-level `autoStatusPublisher` switch defaults to OFF. The primary owner can enable or disable it with `.accounts settings <id> autopost on|off`.
- If the account has no verified recipients beyond itself, publishing is refused. The existing primary publisher and its contact data remain unchanged.


### Phase D — Agent v2 memory isolation and managed command guards
- Managed Agent v2 conversation memory is stored under its own account directory as `agent-v2-memory.json`; primary Agent v2 memory stays in `data/agent-v2-memory.json`.
- The JID-keyed primary Agent database is not written by managed account Agent conversations.
- Agent v2's dynamic command runner checks the managed-account allowlist before invoking plugins. Its legacy-agent route and media-download tool are disabled for managed accounts until separately audited.
- Only the Agent v2 entrypoint is added to the managed command allowlist; local execution remains constrained to reviewed plugin files.

- Managed private Away replies use the account-local `away-mode.json` cooldown store and an independent `autoAwayReply` setting, default OFF. The primary owner controls it with `.accounts settings <id> away on|off`. Managed sockets do not read primary Away mode state.

### Phase D — managed private-chat AutoRead
- Each account has an independent `autoReadPrivateMessages` setting, default OFF.
- The primary owner can enable it with `.accounts settings <id> autoread on`; fresh incoming private messages are marked read through that account's own Baileys socket.
- Groups, Status, newsletters, broadcasts, self-sent messages and stale history are ignored. Per-socket deduplication prevents duplicate receipts.
- The listener is detached on disconnect, reconnect and stop; it never reads or modifies the primary `READ_MESSAGE` or `global.autoReadPM` settings.
