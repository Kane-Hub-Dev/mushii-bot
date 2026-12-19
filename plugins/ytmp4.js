'use strict';

const path = require('node:path');
const { isYoutubeUrl, downloadYoutubeMedia } = require('../lib/youtube-downloader');

function createYtmp4Plugin(deps = {}) {
    const downloadMedia = typeof deps.downloadYoutubeMedia === 'function'
        ? deps.downloadYoutubeMedia
        : downloadYoutubeMedia;

    return {
        commands:    ['ytmp4', 'ytvideo', 'ytv', 'yt', 'youtube'],
        description: 'Download YouTube videos locally as MP4 without API credits',
        permission:  'public',
        group:       true,
        private:     true,

        run: async (sock, message, args, { sender, contextInfo }) => {
            const url = args[0];
            if (!isYoutubeUrl(url)) {
                return sock.sendMessage(sender, {
                    text: '🎬 Please provide a valid YouTube URL.\nExample: .ytmp4 https://youtu.be/dQw4w9WgXcQ',
                    contextInfo
                }, { quoted: message });
            }

            await sock.sendMessage(sender, {
                text: '⏳ Downloading video with MUSHII local yt-dlp (up to 720p)...',
                contextInfo
            }, { quoted: message });

            let media;
            try {
                media = await downloadMedia(url, 'video', { title: 'YouTube-video' });
                const title = path.parse(media.filename || 'Video.mp4').name || 'Video';

                await sock.sendMessage(sender, {
                    video:    { url: media.path },
                    mimetype: media.mimetype || 'video/mp4',
                    fileName: media.filename || 'Video.mp4',
                    caption: '▶️ *' + title + '*\nFormat: MP4',
                    contextInfo
                }, { quoted: message });
            } catch (error) {
                await sock.sendMessage(sender, {
                    text: '❌ Video download failed: ' + error.message,
                    contextInfo
                }, { quoted: message });
            } finally {
                if (typeof media?.cleanup === 'function') {
                    await media.cleanup().catch(() => {});
                }
            }
        }
    };
}

const plugin = createYtmp4Plugin();
plugin.__test = { createYtmp4Plugin };
module.exports = plugin;
