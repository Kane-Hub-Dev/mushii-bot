'use strict';

const yts = require('yt-search');
const { isYoutubeUrl, downloadYoutubeMedia } = require('../lib/youtube-downloader');

const FALLBACK_THUMBNAIL = 'https://files.catbox.moe/5uli5p.jpeg';
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function extractVideoId(url) {
    if (typeof url !== 'string') return null;

    let parsed;
    try {
        parsed = new URL(url.trim());
    } catch {
        return null;
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let id = null;

    if (host === 'youtu.be') {
        id = parsed.pathname.split('/').filter(Boolean)[0] || null;
    } else if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
        if (parsed.searchParams.has('v')) {
            id = parsed.searchParams.get('v');
        } else {
            const [prefix, value] = parsed.pathname.split('/').filter(Boolean);
            if (['shorts', 'embed', 'live', 'v'].includes(prefix)) id = value || null;
        }
    }

    return typeof id === 'string' && VIDEO_ID_PATTERN.test(id) ? id : null;
}

function formatDuration(totalSeconds) {
    const seconds = Math.round(Number(totalSeconds));
    if (!Number.isFinite(seconds) || seconds <= 0) return '';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remaining = seconds % 60;
    const pad = value => String(value).padStart(2, '0');

    return hours > 0
        ? `${hours}:${pad(minutes)}:${pad(remaining)}`
        : `${minutes}:${pad(remaining)}`;
}

function normalizeDuration(video) {
    if (!video || typeof video !== 'object') return '';

    const candidates = [
        video.timestamp,
        video.duration?.timestamp,
        video.durationRaw,
        video.duration
    ];

    for (const candidate of candidates) {
        if (typeof candidate !== 'string') continue;
        const timestamp = candidate.trim();
        if (timestamp && timestamp !== '0:00') return timestamp;
    }

    const seconds = Number(video.seconds ?? video.duration?.seconds);
    return formatDuration(seconds);
}

function normalizeTitle(video) {
    const title = typeof video?.title === 'string' ? video.title.trim() : '';
    return title || 'Unknown';
}

function normalizeArtist(video) {
    const author = video?.author;
    const channel = video?.channel;
    const name = typeof author === 'string' ? author
        : typeof author?.name === 'string' ? author.name
        : typeof channel === 'string' ? channel
        : typeof channel?.name === 'string' ? channel.name
        : '';
    return name.trim() || 'Unknown';
}

function normalizeThumbnail(video, videoId) {
    const candidates = [video?.thumbnail, video?.image];
    if (Array.isArray(video?.thumbnails) && video.thumbnails.length) {
        candidates.push(video.thumbnails[video.thumbnails.length - 1]?.url);
    }

    for (const candidate of candidates) {
        if (typeof candidate === 'string' && /^https?:\/\//i.test(candidate.trim())) {
            return candidate.trim();
        }
    }

    return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : '';
}

function normalizeVideo(video, options = {}) {
    if (!video || typeof video !== 'object') return null;

    const preferredUrl = typeof options.url === 'string' && isYoutubeUrl(options.url.trim())
        ? options.url.trim()
        : '';
    const resultVideoId = typeof video.videoId === 'string' && VIDEO_ID_PATTERN.test(video.videoId)
        ? video.videoId
        : '';
    const videoId = resultVideoId || extractVideoId(preferredUrl) || extractVideoId(video.url);
    const videoUrl = typeof video.url === 'string' && isYoutubeUrl(video.url.trim())
        ? video.url.trim()
        : '';
    const url = preferredUrl || (resultVideoId ? `https://www.youtube.com/watch?v=${resultVideoId}` : '') || videoUrl;

    if (!url) return null;

    return {
        url,
        title: normalizeTitle(video),
        artist: normalizeArtist(video),
        thumbnail: normalizeThumbnail(video, videoId),
        duration: normalizeDuration(video)
    };
}

function createNoResultsError(query) {
    const error = new Error(`No results found for: ${query}`);
    error.code = 'NO_RESULTS';
    return error;
}

function createSearchError(error) {
    const detail = (error?.message || String(error ?? '')).trim() || 'unknown error';
    const wrapped = new Error(detail, { cause: error });
    wrapped.code = 'SEARCH_FAILED';
    return wrapped;
}

async function searchYoutube(query, options = {}) {
    const search = typeof options.search === 'function' ? options.search : yts;
    const text = typeof query === 'string' ? query.trim() : '';
    if (!text) throw new Error('A search query is required');

    if (isYoutubeUrl(text)) {
        const videoId = extractVideoId(text);
        if (videoId) {
            try {
                const video = await search({ videoId });
                const track = normalizeVideo(video, { url: text });
                if (track) return track;
            } catch { /* Fall back to the URL-only details below. */ }
        }
        return {
            url: text,
            title: 'Unknown',
            artist: 'Unknown',
            thumbnail: videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : '',
            duration: ''
        };
    }

    let results;
    try {
        results = await search(text);
    } catch (error) {
        throw createSearchError(error);
    }

    const videos = Array.isArray(results?.videos) ? results.videos : [];
    for (const video of videos) {
        const track = normalizeVideo(video);
        if (track) return track;
    }

    throw createNoResultsError(text);
}

function createMusicPlugin(deps = {}) {
    const searchTrack = typeof deps.searchYoutube === 'function' ? deps.searchYoutube : searchYoutube;
    const downloadMedia = typeof deps.downloadYoutubeMedia === 'function'
        ? deps.downloadYoutubeMedia
        : downloadYoutubeMedia;

    return {
        commands:    ['play', 'music', 'song', 'ytmp3', 'ytsong', 'ytaudio'],
        description: 'Search and download a song from YouTube',
        permission:  'public',
        group:       true,
        private:     true,

        run: async (sock, message, args, { sender, contextInfo }) => {
            const query = args.join(' ').trim();
            if (!query) {
                return sock.sendMessage(sender, {
                    text: '🎵 Usage: `.play <song name or YouTube link>`\nExample: `.play Blinding Lights`',
                    contextInfo
                }, { quoted: message });
            }

            await sock.sendMessage(sender, {
                text: `🔍 Searching: *${query}*...`,
                contextInfo
            }, { quoted: message });

            let track;
            try {
                track = await searchTrack(query);
            } catch (err) {
                const text = err?.code === 'NO_RESULTS'
                    ? `❌ No results found for: *${query}*`
                    : `❌ *Search failed:* ${err?.message || 'Unknown error'}`;
                return sock.sendMessage(sender, {
                    text,
                    contextInfo
                }, { quoted: message });
            }

            let media;
            try {
                await sock.sendMessage(sender, {
                    image:   { url: track.thumbnail || FALLBACK_THUMBNAIL },
                    caption: `🎵 *${track.title}*\n🎤 *Artist:* ${track.artist}\n⏱ *Duration:* ${track.duration}\n\n_Downloading..._`,
                    contextInfo
                }, { quoted: message });

                const safeName = String(track.title || 'Audio').replace(/[^\w\s-]/g, '').trim().slice(0, 50) || 'audio';
                media = await downloadMedia(track.url, 'audio', { title: track.title });
                const filename = media.filename || `${safeName}.mp3`;
                await sock.sendMessage(sender, {
                    audio:    { url: media.path },
                    mimetype: 'audio/mpeg',
                    ptt:      false,
                    contextInfo
                }, { quoted: message });

                await sock.sendMessage(sender, {
                    document: { url: media.path },
                    mimetype: 'audio/mpeg',
                    fileName: filename,
                    contextInfo
                }, { quoted: message });

            } catch (err) {
                await sock.sendMessage(sender, {
                    text: `❌ *Download failed:* ${err.message}`,
                    contextInfo
                }, { quoted: message });
            } finally {
                // The media is stored only in a temporary directory on the Enzonic server.
                // Remove it after Baileys finishes uploading both message copies.
                if (typeof media?.cleanup === 'function') {
                    await media.cleanup().catch(() => {});
                }
            }
        }
    };
}

const plugin = createMusicPlugin();
plugin.__test = {
    createMusicPlugin,
    searchYoutube,
    normalizeVideo,
    normalizeDuration,
    extractVideoId,
    formatDuration
};

module.exports = plugin;
