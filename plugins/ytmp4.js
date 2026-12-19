'use strict';

const path = require('node:path');
const { isYoutubeUrl, withCobaltMedia } = require('../lib/cobalt-downloader');

module.exports = {
    commands:    ['ytmp4', 'ytvideo', 'ytv', 'yt', 'youtube'],
    description: 'Download YouTube video through the configured Cobalt API',
    permission:  'public',
    group:       true,
    private:     true,

    run: async (sock, message, args, { sender, contextInfo }) => {
        const url = args[0];
        if (!isYoutubeUrl(url)) {
            return sock.sendMessage(sender, {
                text: '🎬 Please provide a valid YouTube URL.\\nExample: `.ytmp4 https://youtu.be/dQw4w9WgXcQ`',
                contextInfo
            }, { quoted: message });
        }

        await sock.sendMessage(sender, { text: '⏳ Fetching video from the media API...', contextInfo }, { quoted: message });

        try {
            await withCobaltMedia(url, 'video', async ({ filePath, filename, metadata }) => {
                const title = metadata.title || path.parse(filename || 'Video').name || 'Video';
                const artist = metadata.artist || 'Unknown';
                const duration = metadata.duration || '';
                await sock.sendMessage(sender, {
                    video:   { url: filePath },
                    fileName: filename,
                    caption: `▶️ *${title}*\\n👤 ${artist}${duration ? `  •  ⏱ ${duration}` : ''}`,
                    contextInfo
                }, { quoted: message });
            });
        } catch (err) {
            await sock.sendMessage(sender, {
                text: `❌ Video download failed: ${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};
