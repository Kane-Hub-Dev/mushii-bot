'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
    API_URL,
    apiErrorMessage,
    createTunelioDownload,
    isYoutubeUrl,
    validateDownloadUrl
} = require('../lib/tunelio-downloader');

test('validates YouTube URLs and signed media URLs', () => {
    assert.equal(isYoutubeUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), true);
    assert.equal(isYoutubeUrl('https://example.com/video'), false);
    assert.equal(validateDownloadUrl('https://media.tunelio.dev/file.mp3'), 'https://media.tunelio.dev/file.mp3');
    assert.throws(() => validateDownloadUrl('javascript:alert(1)'), /unsupported download URL protocol/);
});

test('maps provider billing and access errors to clear messages', () => {
    assert.match(apiErrorMessage({ response: { status: 401 } }), /rejected the API key/);
    assert.match(apiErrorMessage({ response: { status: 402 } }), /no remaining download credits/);
    assert.match(apiErrorMessage({ response: { status: 429 } }), /rate limit/);
    assert.match(apiErrorMessage({ response: { status: 503 } }), /temporarily unable/);
});

test('requires a Tunelio API key and a valid YouTube URL', async () => {
    await assert.rejects(
        createTunelioDownload('https://youtu.be/dQw4w9WgXcQ', 'audio', {
            apiKey: '',
            httpClient: { get: async () => { throw new Error('must not request'); } }
        }),
        /Set TUNELIO_API_KEY/
    );
    await assert.rejects(
        createTunelioDownload('https://example.com/video', 'audio', {
            apiKey: 'test-key',
            httpClient: { get: async () => { throw new Error('must not request'); } }
        }),
        /valid YouTube URL/
    );
});

test('requests one signed MP3 link with the private API key', async () => {
    const calls = [];
    const httpClient = {
        get: async (url, config) => {
            calls.push({ url, config });
            return {
                data: {
                    status: 'ok',
                    url: 'https://download.tunelio.dev/tunnel?id=audio123',
                    filename: 'Sample Track.mp3',
                    quality: 'mp3',
                    mode: 'audio',
                    expires: 1900000000,
                    file_size: 12345
                }
            };
        }
    };

    const media = await createTunelioDownload('https://youtu.be/dQw4w9WgXcQ', 'audio', {
        apiKey: 'private-test-key',
        httpClient
    });

    assert.equal(calls[0].url, API_URL);
    assert.deepEqual(calls[0].config.params, { url: 'https://youtu.be/dQw4w9WgXcQ', quality: 'mp3' });
    assert.equal(calls[0].config.headers.Authorization, 'Bearer private-test-key');
    assert.equal(media.url, 'https://download.tunelio.dev/tunnel?id=audio123');
    assert.equal(media.filename, 'Sample Track.mp3');
    assert.equal(media.quality, 'mp3');
    assert.equal(media.mode, 'audio');
    assert.equal(media.expires, 1900000000);
});

test('requests 720p MP4 for video downloads', async () => {
    let request;
    const httpClient = {
        get: async (url, config) => {
            request = { url, config };
            return { data: { status: 'ok', url: 'https://download.tunelio.dev/video.mp4', filename: 'Video.mp4' } };
        }
    };

    const media = await createTunelioDownload('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'video', {
        apiKey: 'private-test-key',
        httpClient
    });

    assert.equal(request.config.params.quality, '720p');
    assert.equal(media.filename, 'Video.mp4');
    assert.equal(media.mode, 'video');
});

test('surfaces provider response errors without leaking the API key', async () => {
    const httpClient = { get: async () => ({ data: { status: 'error', message: 'Video cannot be resolved.' } }) };
    await assert.rejects(
        createTunelioDownload('https://youtu.be/dQw4w9WgXcQ', 'audio', {
            apiKey: 'must-not-be-shown',
            httpClient
        }),
        error => error.message === 'Video cannot be resolved.' && !error.message.includes('must-not-be-shown')
    );
});

test('surfaces plain-text provider status errors', async () => {
    const httpClient = { get: async () => ({ data: { status: 'This video is unavailable.' } }) };
    await assert.rejects(
        createTunelioDownload('https://youtu.be/dQw4w9WgXcQ', 'audio', {
            apiKey: 'private-test-key',
            httpClient
        }),
        /This video is unavailable/
    );
});

test('rejects a video larger than the WhatsApp video limit when the provider reports its size', async () => {
    const httpClient = {
        get: async () => ({
            data: {
                status: 'ok',
                url: 'https://download.tunelio.dev/large.mp4',
                filename: 'Large video.mp4',
                file_size: 80 * 1024 * 1024
            }
        })
    };
    await assert.rejects(
        createTunelioDownload('https://youtu.be/dQw4w9WgXcQ', 'video', {
            apiKey: 'private-test-key',
            httpClient
        }),
        /64 MiB WhatsApp video limit/
    );
});
