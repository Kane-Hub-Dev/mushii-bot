'use strict';

const path = require('node:path');
const { isYoutubeUrl, downloadYoutubeMedia } = require('../lib/youtube-downloader');

function createYtmp3Plugin(deps = {}) {
    const downloadMedia = typeof deps.downloadYoutubeMedia === 'function'
        ? deps.downloadYoutubeMedia
        : downloadYoutubeMedia;

    return {
        commands:    ['ytvid-audio', 'ytaudio2'],
        description: 'Download YouTube audio locally as MP3 without API credits',
        permission:  'public',
        group:       true,
        private:     true,

        run: async (sock, message, args, { sender, contextInfo }) => {
            const url = args[0];
            if (!isYoutubeUrl(url)) {
                return sock.sendMessage(sender, {
                    text: '🎵 Please provide a valid YouTube URL.\nExample: .ytvid-audio https://youtu.be/dQw4w9WgXcQ',
                    contextInfo
                }, { quoted: message });
            }

            await sock.sendMessage(sender, {
                text: '⏳ Downloading audio with MUSHII local yt-dlp...',
                contextInfo
            }, { quoted: message });

            let media;
            try {
                media = await downloadMedia(url, 'audio', { title: 'YouTube-audio' });
                const title = path.parse(media.filename || 'Audio.mp3').name || 'Audio';

                await sock.sendMessage(sender, {
                    audio:    { url: media.path },
                    mimetype: media.mimetype || 'audio/mpeg',
                    ptt:      false,
                    contextInfo
                }, { quoted: message });

                await sock.sendMessage(sender, {
                    text: '🎵 *' + title + '*\nFormat: MP3',
                    contextInfo
                }, { quoted: message });
            } catch (error) {
                await sock.sendMessage(sender, {
                    text: '❌ Audio download failed: ' + error.message,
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

const plugin = createYtmp3Plugin();
plugin.__test = { createYtmp3Plugin };
module.exports = plugin;
