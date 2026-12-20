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

## Automatic WhatsApp Status Publishing

MUSHII can publish a fixed MP4 status every day at 06:00 Africa/Kigali. Add your video to `assets/auto-status/daily-video.mp4`; the publisher detects the file and enables daily posting automatically, without requiring `.autopost video`. The video file is included in deployments when committed to the repository. The evening text rotation remains configurable with `.autopost text add <message>` and defaults to 19:00 Africa/Kigali. Use `.autopost` to view status and controls.

## SIKE Discovery Radar

The optional SIKE Discovery Radar sends a daily creator-intelligence email in **English and Kinyarwanda**. It monitors:
- Infrastructure news across ports/shipping, subsea cables/internet, power grids, water systems and resource corridors.
- Editing and visual-storytelling discoveries, including animated maps, motion graphics and data visualisation.
- GitHub repositories that may help with maps, charts, animation and editing.
- New developments connected to the 30 working ideas in the SIKE Production Playbook.

Each selected item includes an English explanation, a Kinyarwanda explanation, a practical SIKE application and a direct source/repository link. Publication dates are distinguished from event dates; uncertain details and missing repository licences are flagged. The report is a research lead, not approval to publish. Keep SIKE's fact sheet, claim audit and red-team review.

### Enable on Enzonic

1. Keep the credentials below in Enzonic's private environment/secrets settings, never in GitHub:
   - `GEMINI_API_KEY` (or the existing `GOOGLE_API_KEY`) for bilingual research summaries.
   - `SIKE_RADAR_GMAIL_CLIENT_ID`, `SIKE_RADAR_GMAIL_CLIENT_SECRET`, and `SIKE_RADAR_GMAIL_REFRESH_TOKEN` for Gmail sending.
   - `SIKE_RADAR_EMAIL_TO` for the destination inbox.
2. Create a Google OAuth client, enable the Gmail API, and authorize the sender with the narrow `https://www.googleapis.com/auth/gmail.send` scope. Store the resulting refresh token privately on Enzonic. The ChatGPT Gmail connection is separate and is not automatically available to MUSHII.
3. Set `SIKE_RADAR_ENABLED=true`. The default schedule is 06:30 Africa/Kigali.
4. Restart MUSHII. The scheduler is independent of WhatsApp Status processing and stores its deduplication state under the ignored `data/sike-discovery/` directory.

Owner-only WhatsApp controls:
- `.sikeradar status` — check schedule and credential readiness.
- `.sikeradar run` — collect new discoveries and send a report immediately.

Research uses public Google News RSS results and the GitHub repository search API. Coverage and availability are not guaranteed; source links must be checked before scripting. The feature is disabled by default and makes no AI or email requests until enabled or manually run after configuration.
