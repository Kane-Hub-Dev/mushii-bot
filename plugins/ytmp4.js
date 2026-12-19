'use strict';

const path = require('node:path');
const { isYoutubeUrl, createTunelioDownload } = require('../lib/tunelio-downloader');

module.exports = {
    commands:    ['ytmp4', 'ytvideo', 'ytv', 'yt', 'youtube'],
    description: 'Download YouTube video through the Tunelio API',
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

        await sock.sendMessage(sender, { text: '⏳ Fetching video from Tunelio...', contextInfo }, { quoted: message });

        try {
            const media = await createTunelioDownload(url, 'video');
            const title = path.parse(media.filename || 'Video.mp4').name || 'Video';
            await sock.sendMessage(sender, {
                video:   { url: media.url },
                fileName: media.filename,
                caption: `▶️ *${title}*\\nQuality: ${media.quality || '720p'}`,
                contextInfo
            }, { quoted: message });
        } catch (err) {
            await sock.sendMessage(sender, {
                text: `❌ Video download failed: ${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};
