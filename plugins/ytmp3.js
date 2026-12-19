'use strict';

const path = require('node:path');
const { isYoutubeUrl, createTunelioDownload } = require('../lib/tunelio-downloader');

module.exports = {
    commands:    ['ytvid-audio', 'ytaudio2'],
    description: 'Download YouTube audio as MP3 through the Tunelio API',
    permission:  'public',
    group:       true,
    private:     true,

    run: async (sock, message, args, { sender, contextInfo }) => {
        const url = args[0];
        if (!isYoutubeUrl(url)) {
            return sock.sendMessage(sender, {
                text: '🎵 Please provide a valid YouTube URL.\\nExample: `.ytmp3 https://youtu.be/dQw4w9WgXcQ`',
                contextInfo
            }, { quoted: message });
        }

        await sock.sendMessage(sender, { text: '⏳ Fetching audio from Tunelio...', contextInfo }, { quoted: message });

        try {
            const media = await createTunelioDownload(url, 'audio');
            const title = path.parse(media.filename || 'Audio.mp3').name || 'Audio';
            await sock.sendMessage(sender, {
                audio:    { url: media.url },
                mimetype: 'audio/mpeg',
                ptt:      false,
                contextInfo
            }, { quoted: message });
            await sock.sendMessage(sender, {
                text: `🎵 *${title}*\\nQuality: ${media.quality || 'MP3'}`,
                contextInfo
            }, { quoted: message });
        } catch (err) {
            await sock.sendMessage(sender, {
                text: `❌ Audio download failed: ${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};
