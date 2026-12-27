# MUSHII Creator Studio

Adds a content-production workflow to the existing WhatsApp bot without replacing `.ai`, music, downloads or Auto Status Publisher.

## Commands

- `.create help` — command guide.
- `.create ideas <topic>` — 10 ideas with hooks and format recommendations.
- `.create script <topic> --duration 5m` — faceless scene-by-scene script with voice-over, on-screen text and visual prompts.
- `.create shorts <topic>` — three Shorts/Reels scripts.
- `.create titles <topic>` — 15 title options.
- `.create description <topic>` — YouTube description, keywords and hashtags.
- `.create caption <topic>` — five social captions.
- `.create thumbnail <topic>` — three thumbnail concepts and AI image prompts.
- `.create film <story idea>` — AI-film pack with character bible, visual bible, scene and motion prompts.
- `.create calendar <niche> --days 7` — 1–30 day content calendar.
- `.create repurpose <topic>` — YouTube, Shorts and social formats from one topic.
- `.create hooks <topic>` — 20 opening hooks.

## Options

- `--lang rw|en|fr` — audience language; automatic mode follows the brief's language.
- `--platform youtube|tiktok|instagram|facebook` — YouTube is the default.
- `--duration short|long|30s|60s|5m` — script length.
- `--days 1..30` — calendar length.
- `--style cinematic|educational|documentary` — creative direction.

## Access control

Creator Studio commands are restricted to the configured primary MUSHII owner. This prevents other chat participants from consuming an AI provider key configured in the bot's private environment.

## AI providers and privacy

Uses the configured OpenAI-compatible provider when `AGENT_API_KEY` / `AGENT_API_URL` is set. Otherwise, or when that provider fails, it tries the same public no-key text providers referenced by the existing MUSHII AI plugin (ch.at and Pollinations). Public services may be unavailable or change limits, so fallback is best-effort. No new API key is mandatory.

The topic is sent to the selected AI provider. Do not submit confidential information. Commands are rate-limited per chat, and outputs are split into WhatsApp-sized messages. This release generates drafts only; it does not publish to social accounts automatically. Review accuracy, rights, music and platform rules before publishing.
