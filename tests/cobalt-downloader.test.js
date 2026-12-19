'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const test = require('node:test');

const {
    buildCobaltRequest,
    cobaltErrorMessage,
    isYoutubeUrl,
    resolveDownloadUrl,
    withCobaltMedia
} = require('../lib/cobalt-downloader');

async function createTempRoot(t) {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'mushii-cobalt-test-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    return root;
}

function fakeClient({ apiData, apiError, file = 'fake-media-content', fileSize } = {}) {
    const calls = [];
    const client = {
        post: async (url, data, config) => {
            calls.push({ method: 'POST', url, data, config });
            if (apiError) throw apiError;
            return { status: 200, data: apiData || { status: 'tunnel', url: '/tunnel?id=media123', filename: 'sample' } };
        },
        get: async (url, config) => {
            calls.push({ method: 'GET', url, config });
            const body = Buffer.from(file);
            return {
                status: 200,
                headers: { 'content-length': String(fileSize ?? body.length), 'content-type': 'application/octet-stream' },
                data: Readable.from([body])
            };
        }
    };
    return { client, calls };
}

test('builds the Cobalt audio request without any cookies', () => {
    const request = buildCobaltRequest('https://youtu.be/dQw4w9WgXcQ', 'audio');
    assert.deepEqual(request, {
        url: 'https://youtu.be/dQw4w9WgXcQ',
        downloadMode: 'audio',
        audioFormat: 'mp3',
        audioBitrate: '128',
        alwaysProxy: true,
        filenameStyle: 'classic'
    });
});

test('builds the Cobalt MP4 request with H.264 and 720p settings', () => {
    const request = buildCobaltRequest('https://youtu.be/dQw4w9WgXcQ', 'video');
    assert.equal(request.downloadMode, 'auto');
    assert.equal(request.videoQuality, '720');
    assert.equal(request.youtubeVideoCodec, 'h264');
    assert.equal(request.youtubeVideoContainer, 'mp4');
    assert.equal(request.alwaysProxy, true);
});

test('validates YouTube URLs and resolves relative Cobalt tunnel URLs', () => {
    assert.equal(isYoutubeUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), true);
    assert.equal(isYoutubeUrl('https://example.com/video'), false);
    assert.equal(resolveDownloadUrl('/tunnel?id=x', 'https://cobalt.example'), 'https://cobalt.example/tunnel?id=x');
    assert.equal(resolveDownloadUrl('https://cdn.example/file.mp4', 'https://cobalt.example'), 'https://cdn.example/file.mp4');
    assert.throws(() => resolveDownloadUrl('javascript:alert(1)', 'https://cobalt.example'), /unsupported download URL protocol/);
});

test('maps common Cobalt service errors to readable messages', () => {
    assert.match(cobaltErrorMessage('youtube.rate_limit'), /rate-limited/);
    assert.match(cobaltErrorMessage('youtube.login_required'), /could not access this video/);
    assert.match(cobaltErrorMessage('youtube.private_video'), /private, unavailable/);
});

test('requires a configured Cobalt API URL', async () => {
    await assert.rejects(
        withCobaltMedia('https://youtu.be/dQw4w9WgXcQ', 'audio', async () => {}, {
            apiUrl: '',
            httpClient: { post: async () => { throw new Error('must not request'); } }
        }),
        /Set COBALT_API_URL/
    );
});

test('posts an authenticated Cobalt audio request and sends the downloaded file before cleanup', async t => {
    const tempRoot = await createTempRoot(t);
    const { client, calls } = fakeClient({
        apiData: { status: 'tunnel', url: '/tunnel?id=audio123', filename: 'Example Track.mp3' }
    });
    let sentFile;
    let sentFilename;

    await withCobaltMedia('https://youtu.be/dQw4w9WgXcQ', 'audio', async media => {
        sentFile = media.filePath;
        sentFilename = media.filename;
        assert.equal(await fs.readFile(media.filePath, 'utf8'), 'fake-media-content');
    }, {
        apiUrl: 'https://cobalt.example/',
        apiKey: 'test-key',
        tempRoot,
        httpClient: client
    });

    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, 'https://cobalt.example');
    assert.equal(calls[0].data.audioFormat, 'mp3');
    assert.equal(calls[0].config.headers.Authorization, 'Api-Key test-key');
    assert.equal(calls[1].method, 'GET');
    assert.equal(calls[1].url, 'https://cobalt.example/tunnel?id=audio123');
    assert.equal(calls[1].config.headers.Authorization, 'Api-Key test-key');
    assert.equal(sentFilename, 'Example Track.mp3');
    await assert.rejects(fs.access(sentFile), { code: 'ENOENT' });
    assert.deepEqual(await fs.readdir(tempRoot), []);
});

test('does not send the Cobalt API key to a different redirect origin', async t => {
    const tempRoot = await createTempRoot(t);
    const { client, calls } = fakeClient({
        apiData: { status: 'redirect', url: 'https://media-cdn.example/video.mp4', filename: 'video.mp4' }
    });

    await withCobaltMedia('https://youtu.be/dQw4w9WgXcQ', 'video', async () => {}, {
        apiUrl: 'https://cobalt.example',
        apiKey: 'sensitive-key',
        tempRoot,
        httpClient: client
    });

    assert.equal(calls[1].url, 'https://media-cdn.example/video.mp4');
    assert.equal(calls[1].config.headers.Authorization, undefined);
});

test('rejects oversized files before writing them to disk', async t => {
    const tempRoot = await createTempRoot(t);
    const { client } = fakeClient({ fileSize: 70 * 1024 * 1024 });
    await assert.rejects(
        withCobaltMedia('https://youtu.be/dQw4w9WgXcQ', 'video', async () => {}, {
            apiUrl: 'https://cobalt.example',
            tempRoot,
            maxBytes: 64 * 1024 * 1024,
            httpClient: client
        }),
        /64 MiB WhatsApp file-size limit/
    );
    assert.deepEqual(await fs.readdir(tempRoot), []);
});

test('handles Cobalt error responses and API rate limits', async () => {
    const { client } = fakeClient({ apiData: { status: 'error', error: { code: 'youtube.rate_limit' } } });
    await assert.rejects(
        withCobaltMedia('https://youtu.be/dQw4w9WgXcQ', 'audio', async () => {}, {
            apiUrl: 'https://cobalt.example',
            httpClient: client
        }),
        /rate-limited/
    );

    const rateLimitClient = fakeClient({ apiError: { response: { status: 429 }, message: 'too many requests' } }).client;
    await assert.rejects(
        withCobaltMedia('https://youtu.be/dQw4w9WgXcQ', 'audio', async () => {}, {
            apiUrl: 'https://cobalt.example',
            httpClient: rateLimitClient
        }),
        /rate-limited/
    );
});

test('rejects non-YouTube URLs before making external requests', async () => {
    let called = false;
    await assert.rejects(
        withCobaltMedia('https://example.com/video', 'audio', async () => {}, {
            apiUrl: 'https://cobalt.example',
            httpClient: { post: async () => { called = true; } }
        }),
        /valid YouTube URL/
    );
    assert.equal(called, false);
});
