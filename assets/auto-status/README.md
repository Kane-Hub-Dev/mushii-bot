# Fixed daily WhatsApp status video

Place the single fixed MP4 file at `assets/auto-status/daily-video.mp4`.

When MUSHII connects to WhatsApp, the Auto Status Publisher detects this file, enables the daily video post automatically, and posts it at 18:00 Africa/Kigali. No `.autopost video` setup command is required.

Keep the MP4 reasonably sized (the publisher's runtime-saved video limit is 64 MB). Do not put credentials or session files in this folder.
