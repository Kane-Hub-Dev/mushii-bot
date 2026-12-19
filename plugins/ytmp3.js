'use strict';

const path = require('node:path');
const { isYoutubeUrl, withCobaltMedia } = require('../lib/cobalt-downloader');

module.exports = {
    commands:    ['ytvid-audio', 'ytaudio2'],
    description: 'Download YouTube audio as MP3 through the configured Cobalt API',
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

        await sock.sendMessage(sender, { text: '⏳ Fetching audio from the media API...', contextInfo }, { quoted: message });

        try {
            await withCobaltMedia(url, 'audio', async ({ filePath, filename, metadata }) => {
                const title = metadata.title || path.parse(filename || 'Audio').name || 'Audio';
                await sock.sendMessage(sender, {
                    audio:    { url: filePath },
                    mimetype: 'audio/mpeg',
                    ptt:      false,
                    contextInfo
                }, { quoted: message });
                await sock.sendMessage(sender, {
                    text: `🎵 *${title}*\\n${metadata.artist || 'YouTube audio'}`,
                    contextInfo
                }, { quoted: message });
            });
        } catch (err) {
            await sock.sendMessage(sender, {
                text: `❌ Audio download failed: ${err.message}`,
                contextInfo
            }, { quoted: message });
        }
    }
};
