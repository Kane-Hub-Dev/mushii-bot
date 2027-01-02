# MUSHII Studio — Local First Preview

This guide starts the **standalone Studio website** on your own computer so you can try the current features before choosing a public host.

It does not start, restart, modify or connect to the live MUSHII WhatsApp bot. It does not publish the website, change DNS, or expose the Studio to the public internet.

## What you need

- Git.
- Node.js 22.x on your computer (for the password-hash helper).
- Docker Desktop with Docker Compose v2 running.
- A terminal such as PowerShell, Windows Terminal, macOS Terminal or Linux shell.

## 1. Get the feature branch

Clone the repository and switch to the active Studio feature branch:

~~~sh
git clone --branch feature/sike-cinema-editing-director https://github.com/Kane-Hub-Dev/mushii-bot.git
cd mushii-bot
~~~

If you already cloned the repository, run:

~~~sh
git switch feature/sike-cinema-editing-director
git pull
~~~

## 2. Generate your private owner password hash

Run this from an interactive terminal:

~~~sh
node scripts/hash-studio-password.js
~~~

Enter a unique password of at least 12 characters twice. The script does not echo the password. Copy the generated \`STUDIO_OWNER_PASSWORD_HASH=...\` line somewhere private for the next step.

Do not paste the plain password or hash into a GitHub issue, chat, or source file.

## 3. Create the local environment file

Copy the example:

PowerShell:

~~~powershell
Copy-Item .env.studio.example .env.studio
~~~

macOS/Linux:

~~~sh
cp .env.studio.example .env.studio
~~~

Generate a database password using Node.js:

~~~sh
node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
~~~

Open \`.env.studio\` and replace both placeholders:

- \`STUDIO_DB_PASSWORD\`: the random hexadecimal password you just generated.
- \`STUDIO_OWNER_PASSWORD_HASH\`: the hash from step 2. Keep the hash wrapped in single quotes exactly as shown in the example.

The real \`.env.studio\` file is ignored by Git. Never commit it.

## 4. Build and start the local Studio

Run:

~~~sh
docker compose --env-file .env.studio -f docker-compose.studio.yml up --build -d
~~~

Check the service status:

~~~sh
docker compose --env-file .env.studio -f docker-compose.studio.yml ps
~~~

Open this address in your browser:

**http://localhost:3000**

Sign in with the owner password you created in step 2.

The web port is bound to \`127.0.0.1\` only. The PostgreSQL port is not published to your network.

## 5. Try the first workflows

1. **Studio dashboard** — create a project and choose SIKE Systems, SIKE Cinema or KANE DECODING.
2. **Idea Discovery** — save an idea, move it through your review statuses, and promote an idea only after you mark it SELECTED.
3. **Production Room / Script Studio** — write and save a draft script, then explicitly lock the version you approve.
4. **SRT workflow** — upload the SRT returned by your separate TTS/recording workflow, linked to the locked script. Run the transcript text comparison.
5. **Scene Director** — create the timing-based scene draft, edit directions, review and approve it, then export the CapCut Desktop CSV edit sheet.
6. **Narration audio** — upload an MP3, WAV, M4A, OGG or FLAC file to the private volume and play it in the browser.

The transcript audit compares script text with subtitle text. It does not prove that the recording is synchronized to the SRT, and the CSV is an editing handoff rather than a native CapCut project.

## Current first-phase limits

- AI script generation, automated web research and automatic idea discovery are not connected yet. The current script editor is manual.
- MUSHII does not generate your Gemini Flash TTS audio. You continue to create or record the narration separately and bring the resulting SRT/audio back.
- Scene plans are drafts until you approve them.
- CapCut Desktop is not controlled automatically; the CSV is an edit sheet for your workflow.
- Audio files are stored in a local Docker volume for this preview. They are not published.

## Useful commands

View logs:

~~~sh
docker compose --env-file .env.studio -f docker-compose.studio.yml logs -f studio
~~~

Stop the services but keep your project database and audio volume:

~~~sh
docker compose --env-file .env.studio -f docker-compose.studio.yml down
~~~

Start them again:

~~~sh
docker compose --env-file .env.studio -f docker-compose.studio.yml up -d
~~~

**Warning:** this removes the database and private audio volume permanently:

~~~sh
docker compose --env-file .env.studio -f docker-compose.studio.yml down -v
~~~

## Troubleshooting

- If port 3000 is already occupied, change the left side of the Studio port mapping from \`127.0.0.1:3000:3000\` to \`127.0.0.1:3001:3000\`, then open \`http://localhost:3001\`.
- If the Studio is unhealthy, inspect the logs. PostgreSQL must become healthy before the web service starts.
- If password login fails, generate a fresh hash and update \`STUDIO_OWNER_PASSWORD_HASH\` in \`.env.studio\`, then recreate the Studio service.
- If Docker is not installed or running, start Docker Desktop before running Compose.

## Before any public deployment

This preview is intentionally local-only. Public hosting still requires a separately selected host, HTTPS, private persistent storage, production environment variables, backups, rate limiting and a security review. Do not point \`sike.systems\` DNS at this local preview.
