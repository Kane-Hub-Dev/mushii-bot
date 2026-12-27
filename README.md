# 🌱 MUSHII

**WhatsApp Entertainment Bot**

MUSHII brings games, music search, and public-media downloads to WhatsApp chats. It is built with Node.js and Baileys.

## Features

| Command | Description |
|---|---|
| `.menu` | MUSHII Entertainment menu |
| `.joke` | Random joke |
| `.truth` / `.dare` | Truth or dare prompt |
| `.riddle` / `.answer` | Riddle and answer |
| `.8ball <question>` | Random 8-ball answer |
| `.ship <name> and <name>` | Playful compatibility score |
| `.rps <rock\|paper\|scissors>` | Rock, paper, scissors |
| `.dice [sides]` | Roll dice |
| `.trivia` | Trivia question |
| `.compliment` | Random compliment |
| `.play <song or YouTube link>` | Search and send a track as audio |
| `.ytmp3 <YouTube link>` | Download YouTube audio |
| `.ytmp4 <YouTube link>` | Download YouTube video (subject to provider limits) |
| `.download <public link> [mp3\|mp4]` | Download supported public media |

Use `.help <command>` for command details.

YouTube commands `.play`, `.ytmp3`, and `.ytmp4` use a self-hosted downloader on the same Enzonic server. MUSHII installs or reuses yt-dlp, FFmpeg, and FFprobe on the Enzonic server. When host binaries are unavailable, the managed tools are stored under the ignored `data/youtube-tools/` directory (not the potentially space-limited `/tmp` filesystem). A local BgUtils PO-token provider runs on loopback to support YouTube's current verification flow. No third-party downloader API, API key, per-download credits, or personal YouTube cookies are used. Download files are written under `data/youtube-downloads/`, uploaded through WhatsApp, and deleted after sending. On startup, MUSHII removes leftover download files from older runs and clears the downloader's legacy `/tmp` cache. The first installation may take longer.

The social-media `.download` connector remains optional and is disabled until `DOWNLOADER_API_URL` is configured. It is separate from the self-hosted YouTube downloader. YouTube may still restrict requests from a hosting-provider IP; PO tokens do not guarantee that every video will be accessible.

## Setup

1. Use Node.js 24.x.
2. Install the exact locked dependencies with `npm ci`.
3. Copy `config.env.example` to the ignored local `config.env` and set your private WhatsApp credentials there.
4. Start with `npm start`.

Never commit `config.env`, session data, authentication files, passwords, or tokens. The repository ignore rules exclude the local environment and WhatsApp auth directories.

## Privacy

MUSHII does not open, forward, or otherwise bypass WhatsApp View Once messages. When a contact deletes a message in a one-to-one chat, MUSHII privately alerts the owner with the sender and deletion time, then forwards the original message when it is available. The in-memory cache is limited to 500 private incoming messages and expires after 24 hours; group messages are not cached or monitored. Messages sent by the owner, disappearing messages, and View Once messages are never forwarded. Automatic greetings are private-chat only and limited to three successful replies to a contact in any rolling 24-hour period. No automatic greeting, welcome, goodbye, or other passive bot response is sent into groups; group commands remain available.

## Configuration

`config.env.example` contains non-secret defaults. Set `BOT_NAME=MUSHII` to customize the display name. The owner number is intentionally blank and must be configured by the operator. Set `APP_URL` to the public HTTPS deployment URL so `.sessionpage` can show the correct page link; `PORT` is normally assigned by the hosting platform. Keep `SESSION_PAGE_TOKEN`, provider keys, and database credentials in the host's private secret settings. Newsletter reactions are disabled by default; set `AUTO_REACT_NEWSLETTER=true` only when explicitly desired. `AUTO_JOIN_GROUPS` is used only after the owner explicitly runs `.autojoin`; the bot does not join groups on startup.

### Native WhatsApp pairing and Session ID

MUSHII provides its own protected session page at `/session`. Configure `SESSION_PAGE_TOKEN` with a private random value of at least 32 characters in the host's secret settings before opening the page. The page supports QR scanning and phone-number pairing. After WhatsApp connects, MUSHII exports the complete multi-file authentication state as a `MUSHII~` Session ID and sends it privately to the exact WhatsApp account connected by that socket. The authenticated page also provides a copy fallback. Pairing controls require the bearer token; failed access attempts and pairing requests are rate limited. MUSHII does not join groups or follow newsletters automatically.

A Session ID is a secret credential, not an ordinary code. Keep it private and store it only in the host's secret settings. Never paste it into GitHub, source files, screenshots, or public chats.

To generate an access key locally, use Node.js: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Project

Repository: https://github.com/Kane-Hub-Dev/mushii-bot

See [LICENSE](LICENSE) for the existing license and attribution.


## Hosting sponsor

MUSHII's hosting is supported by Enzonic's Community Grants program.

**Powered by Enzonic**: https://enzonic.com/grants

## Independent WhatsApp Accounts

The primary owner can manage additional WhatsApp numbers without replacing the primary `session/` or the existing lending `data/subbots/` sessions. Run these commands from the primary MUSHII owner account, preferably in a private chat:

- `.accounts add <number> <label>` — register a WhatsApp number with its country code.
- `.accounts pair <id> qr` — start QR pairing; the QR image is delivered privately to the primary owner.
- `.accounts pair <id> code` — request a phone-number pairing code for the registered number.
- `.accounts list` — list managed accounts and connection states.
- `.accounts info <id>` — inspect one managed account.
- `.accounts stop <id>` — stop only that account and preserve its auth files. An explicitly stopped account stays offline after a server restart.
- `.accounts settings <id>` — view that account's independent Status settings.
- `.accounts settings <id> autoview on|off` — control AutoView for that account only.
- `.accounts settings <id> autolike on|off` — control AutoLike for that account only.
- `.accounts settings <id> autoreply on|off` — explicitly control Status replies for that account.
- `.accounts settings <id> autopost on|off` — enable or pause that account's daily Status Publisher (OFF by default).
- `.accounts settings <id> away on|off` — enable or pause that account's private away reply (OFF by default).
- `.accounts settings <id> autoread on|off` — mark incoming private chats as read for that number only (OFF by default).
- `.accounts restart <id>` — restart only the selected account.

Each managed account has a generated UUID and a separate multi-file auth directory under `data/accounts/<account-id>/auth/`. Pairing codes and QR images are sent only to the primary owner's private WhatsApp chat and must not be shared. Saved accounts that were not explicitly stopped or logged out are restored serially after the primary connection starts.

Managed accounts can process private and group messages through their own WhatsApp socket. AutoView, AutoLike and Status replies have independent per-account switches stored in `data/accounts/<account-id>/settings.json`. The daily Status Publisher has its own schedule and settings file, but remains OFF until the primary owner enables it with `.accounts settings <id> autopost on`. Private away replies also have a separate per-account cooldown file and remain OFF until `.accounts settings <id> away on`. Private-chat AutoRead uses that account's own socket, is OFF by default, and never marks group or Status messages read. Each managed account builds its own contact and LID cache from that socket's sync events; its publisher and away replies do not read the primary account's global audience, imported-contact, LID or away-mode state. It refuses to publish when it has no verified contacts beyond itself. Other automations remain disabled until they are separately audited and migrated. Additional numbers keep a conservative allowlist of commands; use `.menu` on each additional number to see supported commands. The primary account, `session/` and lending `data/subbots/` sessions are not changed. The app has no arbitrary account-count ceiling, but actual concurrent use is limited by server resources and WhatsApp limits.

## Automatic WhatsApp Status Publishing

MUSHII can publish a fixed MP4 status every day at 06:00 Africa/Kigali. Add your video to `assets/auto-status/daily-video.mp4`; the publisher detects the file and enables daily posting automatically, without requiring `.autopost video`. The video file is included in deployments when committed to the repository. The evening text rotation remains configurable with `.autopost text add <message>` and defaults to 19:00 Africa/Kigali. Use `.autopost` to view status and controls.
