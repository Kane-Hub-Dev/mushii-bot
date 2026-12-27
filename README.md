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
| `.create ideas <topic>` | Generate original content ideas |
| `.create script <topic>` | Create faceless, scene-based video scripts |
| `.create shorts <topic>` | Write Shorts/Reels scripts |
| `.create film <story idea>` | Build an AI-film scene and visual prompt pack |
| `.create thumbnail <topic>` | Create thumbnail concepts and image prompts |
| `.create calendar <niche>` | Build a content calendar |

Use `.help <command>` for command details. For content production, use `.create help` or see [MUSHII Creator Studio](docs/CONTENT_CREATION_STUDIO.md).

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
