'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const musicPlugin = require('../plugins/music');
const {
    createMusicPlugin,
    extractVideoId,
    formatDuration,
    normalizeDuration,
    normalizeVideo,
    searchYoutube
} = musicPlugin.__test;

function youtubeResults(videos) {
    return { videos, live: [], playlists: [], channels: [], all: videos };
}

test('searchYoutube extracts safe metadata from yt-search results', async () => {
    const calls = [];
    const search = async query => {
        calls.push(query);
        return youtubeResults([
            {
                type: 'video',
                videoId: 'dQw4w9WgXcQ',
                url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
                title: '  Rick Astley - Never Gonna Give You Up  ',
                author: { name: 'Rick Astley' },
                image: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
                thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
                seconds: 213,
                timestamp: '3:33',
                duration: { seconds: 213, timestamp: '3:33' }
            }
        ]);
    };

    const track = await searchYoutube('never gonna give you up', { search });

    assert.deepEqual(calls, ['never gonna give you up']);
    assert.deepEqual(track, {
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        title: 'Rick Astley - Never Gonna Give You Up',
        artist: 'Rick Astley',
        thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        duration: '3:33'
    });
});

test('searchYoutube falls back to safe defaults for missing or invalid fields', async () => {
    const search = async () => youtubeResults([
        { type: 'video', videoId: 'abc12345678', title: null, author: null, thumbnail: null, seconds: 0 }
    ]);

    const track = await searchYoutube('mystery song', { search });

    assert.equal(track.url, 'https://www.youtube.com/watch?v=abc12345678');
    assert.equal(track.title, 'Unknown');
    assert.equal(track.artist, 'Unknown');
    assert.equal(track.thumbnail, 'https://img.youtube.com/vi/abc12345678/hqdefault.jpg');
    assert.equal(track.duration, '');
});

test('searchYoutube skips unusable results and picks the first valid video', async () => {
    const search = async () => youtubeResults([
        { type: 'video' },
        null,
        { type: 'video', videoId: 'zyxwvutsrq1', title: 'Valid Track', author: { name: 'Channel' }, timestamp: '4:05' }
    ]);

    const track = await searchYoutube('valid track', { search });

    assert.equal(track.url, 'https://www.youtube.com/watch?v=zyxwvutsrq1');
    assert.equal(track.title, 'Valid Track');
    assert.equal(track.artist, 'Channel');
    assert.equal(track.duration, '4:05');
});

test('searchYoutube rejects empty results with a clear NO_RESULTS error', async () => {
    const search = async () => youtubeResults([]);

    await assert.rejects(
        searchYoutube('nothing here', { search }),
        error => error.code === 'NO_RESULTS' && /No results found for: nothing here/.test(error.message)
    );
});

test('searchYoutube rejects a missing results collection with NO_RESULTS', async () => {
    const search = async () => ({});

    await assert.rejects(
        searchYoutube('no collection', { search }),
        error => error.code === 'NO_RESULTS' && /No results found for: no collection/.test(error.message)
    );
});

test('searchYoutube wraps search failures with a SEARCH_FAILED error', async () => {
    const search = async () => {
        throw new Error('network unavailable');
    };

    await assert.rejects(
        searchYoutube('offline query', { search }),
        error => error.code === 'SEARCH_FAILED' && error.message === 'network unavailable'
    );
});

test('searchYoutube handles a non-Error search rejection gracefully', async () => {
    const search = async () => {
        throw 'captcha page';
    };

    await assert.rejects(
        searchYoutube('blocked query', { search }),
        error => error.code === 'SEARCH_FAILED' && error.message === 'captcha page'
    );
});

test('searchYoutube requires a non-empty query', async () => {
    await assert.rejects(searchYoutube('   ', { search: async () => youtubeResults([]) }), /search query is required/);
});

test('searchYoutube preserves direct YouTube URL support using video metadata', async () => {
    const calls = [];
    const search = async options => {
        calls.push(options);
        return {
            videoId: 'dQw4w9WgXcQ',
            title: 'Direct Video Title',
            author: { name: 'Direct Channel' },
            image: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
            timestamp: '3:33'
        };
    };

    for (const input of [
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        'https://youtu.be/dQw4w9WgXcQ',
        'https://m.youtube.com/shorts/dQw4w9WgXcQ'
    ]) {
        const track = await searchYoutube(input, { search });
        assert.equal(track.url, input);
        assert.equal(track.title, 'Direct Video Title');
        assert.equal(track.artist, 'Direct Channel');
        assert.equal(track.duration, '3:33');
        assert.equal(track.thumbnail, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    }
    assert.deepEqual(calls.map(call => call.videoId), ['dQw4w9WgXcQ', 'dQw4w9WgXcQ', 'dQw4w9WgXcQ']);
});

test('searchYoutube returns a usable link when direct URL metadata lookup fails', async () => {
    const search = async () => {
        throw new Error('metadata unavailable');
    };

    const track = await searchYoutube('https://youtu.be/dQw4w9WgXcQ', { search });

    assert.deepEqual(track, {
        url: 'https://youtu.be/dQw4w9WgXcQ',
        title: 'Unknown',
        artist: 'Unknown',
        thumbnail: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        duration: ''
    });
});

test('normalizes durations from seconds, timestamps and duration objects', () => {
    assert.equal(formatDuration(0), '');
    assert.equal(formatDuration(213), '3:33');
    assert.equal(formatDuration(3661), '1:01:01');
    assert.equal(normalizeDuration({ timestamp: '12:34' }), '12:34');
    assert.equal(normalizeDuration({ duration: { timestamp: '9:59' } }), '9:59');
    assert.equal(normalizeDuration({ seconds: 75 }), '1:15');
    assert.equal(normalizeDuration({ durationRaw: '4:05' }), '4:05');
    assert.equal(normalizeDuration({ timestamp: '0:00', seconds: 0 }), '');
    assert.equal(normalizeDuration(null), '');
});

test('extractVideoId supports common YouTube URL shapes and rejects unsafe input', () => {
    assert.equal(extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10'), 'dQw4w9WgXcQ');
    assert.equal(extractVideoId('https://youtu.be/dQw4w9WgXcQ?si=abc'), 'dQw4w9WgXcQ');
    assert.equal(extractVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractVideoId('https://www.youtube.com/live/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractVideoId('https://example.com/watch?v=dQw4w9WgXcQ'), null);
    assert.equal(extractVideoId('https://youtu.be/short'), null);
    assert.equal(extractVideoId('not a url'), null);
    assert.equal(extractVideoId(undefined), null);
});

test('normalizeVideo rejects data without a usable URL', () => {
    assert.equal(normalizeVideo(null), null);
    assert.equal(normalizeVideo({ title: 'No URL' }), null);
    assert.equal(normalizeVideo({ url: 'https://example.com/not-youtube' }), null);
});

function createSock() {
    const sent = [];
    const sock = {
        sendMessage: async (jid, content, options) => {
            sent.push({ jid, content, options });
            return { key: { id: `msg-${sent.length}` } };
        }
    };
    return { sock, sent };
}

test('play reports search failures gracefully without attempting a download', async () => {
    const { sock, sent } = createSock();
    let downloaded = false;
    const plugin = createMusicPlugin({
        searchYoutube: async () => {
            throw Object.assign(new Error('network unavailable'), { code: 'SEARCH_FAILED' });
        },
        createTunelioDownload: async () => { downloaded = true; }
    });

    await plugin.run(sock, { key: { id: 'm1' } }, ['test', 'song'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: { quotedMessage: {} }
    });

    assert.equal(downloaded, false);
    assert.equal(sent.length, 2);
    assert.match(sent[0].content.text, /Searching: \*test song\*/);
    assert.equal(sent[1].content.text, '❌ *Search failed:* network unavailable');
});

test('play reports empty search results separately from failures', async () => {
    const { sock, sent } = createSock();
    const plugin = createMusicPlugin({
        searchYoutube: async () => {
            throw Object.assign(new Error('No results found for: unknown song'), { code: 'NO_RESULTS' });
        },
        createTunelioDownload: async () => {
            throw new Error('download should not start');
        }
    });

    await plugin.run(sock, { key: { id: 'm2' } }, ['unknown', 'song'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.equal(sent.length, 2);
    assert.equal(sent[1].content.text, '❌ No results found for: *unknown song*');
});

test('play keeps the existing download and send workflow for successful searches', async () => {
    const { sock, sent } = createSock();
    const downloadCalls = [];
    const plugin = createMusicPlugin({
        searchYoutube: async () => ({
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            title: 'Test/Song: Name?',
            artist: 'Test Artist',
            thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
            duration: '3:33'
        }),
        createTunelioDownload: async (url, type) => {
            downloadCalls.push({ url, type });
            return { url: 'https://download.tunelio.dev/audio.mp3', filename: 'TestSong Name.mp3' };
        }
    });

    await plugin.run(sock, { key: { id: 'm3' } }, ['test', 'song'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.deepEqual(downloadCalls, [{ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', type: 'audio' }]);
    assert.equal(sent.length, 4);
    assert.equal(sent[0].content.text, '🔍 Searching: *test song*...');
    assert.equal(sent[1].content.image.url, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    assert.match(sent[1].content.caption, /Test\/Song: Name\?/);
    assert.match(sent[1].content.caption, /Duration:\* 3:33/);
    assert.equal(sent[2].content.audio.url, 'https://download.tunelio.dev/audio.mp3');
    assert.equal(sent[2].content.mimetype, 'audio/mpeg');
    assert.equal(sent[3].content.document.url, 'https://download.tunelio.dev/audio.mp3');
    assert.equal(sent[3].content.fileName, 'TestSong Name.mp3');
});

test('play sends usage text when no query is provided', async () => {
    const { sock, sent } = createSock();
    const plugin = createMusicPlugin({
        searchYoutube: async () => {
            throw new Error('search should not run');
        }
    });

    await plugin.run(sock, { key: { id: 'm4' } }, ['   '], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.equal(sent.length, 1);
    assert.match(sent[0].content.text, /Usage: `\.play <song name or YouTube link>`/);
});

test('play reports download failures after a successful search', async () => {
    const { sock, sent } = createSock();
    const plugin = createMusicPlugin({
        searchYoutube: async () => ({
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            title: 'Track',
            artist: 'Artist',
            thumbnail: '',
            duration: '1:00'
        }),
        createTunelioDownload: async () => {
            throw new Error('Tunelio API is unavailable');
        }
    });

    await plugin.run(sock, { key: { id: 'm5' } }, ['track'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.equal(sent.length, 3);
    assert.equal(sent[1].content.image.url, 'https://files.catbox.moe/5uli5p.jpeg');
    assert.equal(sent[2].content.text, '❌ *Download failed:* Tunelio API is unavailable');
});

test('music plugin keeps its command registration and metadata', () => {
    assert.deepEqual(musicPlugin.commands, ['play', 'music', 'song', 'ytmp3', 'ytsong', 'ytaudio']);
    assert.equal(musicPlugin.permission, 'public');
    assert.equal(musicPlugin.group, true);
    assert.equal(musicPlugin.private, true);
    assert.equal(typeof musicPlugin.run, 'function');
});
