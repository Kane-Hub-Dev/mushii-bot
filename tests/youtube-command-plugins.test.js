'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const ytmp3 = require('../plugins/ytmp3');
const ytmp4 = require('../plugins/ytmp4');

function createSock() {
    const sent = [];
    const sock = {
        sendMessage: async (jid, content, options) => {
            sent.push({ jid, content, options });
            return { key: { id: 'test-' + sent.length } };
        }
    };
    return { sock, sent };
}

test('legacy YouTube MP3 aliases use the local file downloader and clean temporary files', async () => {
    const { sock, sent } = createSock();
    const calls = [];
    let cleaned = false;
    const plugin = ytmp3.__test.createYtmp3Plugin({
        downloadYoutubeMedia: async (url, type, options) => {
            calls.push({ url, type, options });
            return {
                path: '/tmp/mushii-song.mp3',
                filename: 'mushii-song.mp3',
                mimetype: 'audio/mpeg',
                cleanup: async () => { cleaned = true; }
            };
        }
    });

    await plugin.run(sock, { key: { id: 'm1' } }, ['https://youtu.be/dQw4w9WgXcQ'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.deepEqual(calls, [{
        url: 'https://youtu.be/dQw4w9WgXcQ',
        type: 'audio',
        options: { title: 'YouTube-audio' }
    }]);
    assert.equal(sent[1].content.audio.url, '/tmp/mushii-song.mp3');
    assert.equal(sent[1].content.mimetype, 'audio/mpeg');
    assert.equal(cleaned, true);
});

test('legacy YouTube MP4 aliases use the local file downloader and clean temporary files', async () => {
    const { sock, sent } = createSock();
    const calls = [];
    let cleaned = false;
    const plugin = ytmp4.__test.createYtmp4Plugin({
        downloadYoutubeMedia: async (url, type, options) => {
            calls.push({ url, type, options });
            return {
                path: '/tmp/mushii-video.mp4',
                filename: 'mushii-video.mp4',
                mimetype: 'video/mp4',
                cleanup: async () => { cleaned = true; }
            };
        }
    });

    await plugin.run(sock, { key: { id: 'm2' } }, ['https://youtu.be/dQw4w9WgXcQ'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.deepEqual(calls, [{
        url: 'https://youtu.be/dQw4w9WgXcQ',
        type: 'video',
        options: { title: 'YouTube-video' }
    }]);
    assert.equal(sent[1].content.video.url, '/tmp/mushii-video.mp4');
    assert.equal(sent[1].content.mimetype, 'video/mp4');
    assert.equal(sent[1].content.fileName, 'mushii-video.mp4');
    assert.equal(cleaned, true);
});

test('YouTube download aliases reject non-YouTube links before calling yt-dlp', async () => {
    const { sock, sent } = createSock();
    let calls = 0;
    const plugin = ytmp3.__test.createYtmp3Plugin({
        downloadYoutubeMedia: async () => { calls += 1; }
    });

    await plugin.run(sock, { key: { id: 'm3' } }, ['https://example.com/video.mp4'], {
        sender: 'user@s.whatsapp.net',
        contextInfo: {}
    });

    assert.equal(calls, 0);
    assert.match(sent[0].content.text, /valid YouTube URL/);
});
