'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
    BGUTIL_VERSION,
    MAX_VIDEO_BYTES,
    TOOL_ROOT,
    DOWNLOAD_ROOT,
    isYoutubeUrl,
    getLinuxAssets,
    buildYtDlpArgs,
    mapYtDlpError
} = require('../lib/youtube-downloader');

test('accepts only valid public YouTube URL hosts', () => {
    assert.equal(isYoutubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), true);
    assert.equal(isYoutubeUrl('https://youtu.be/dQw4w9WgXcQ'), true);
    assert.equal(isYoutubeUrl('https://m.youtube.com/shorts/dQw4w9WgXcQ'), true);
    assert.equal(isYoutubeUrl('javascript:alert(1)'), false);
    assert.equal(isYoutubeUrl('https://youtube.com.attacker.example/video'), false);
    assert.equal(isYoutubeUrl('https://example.com/video'), false);
});

test('selects official Linux binaries for x64 and arm64 hosts', () => {
    assert.deepEqual(getLinuxAssets('linux', 'x64'), {
        ytDlp: 'yt-dlp_linux',
        ffmpeg: 'ffmpeg-linux-x64.gz',
        ffprobe: 'ffprobe-linux-x64.gz',
        ffmpegLicense: 'linux-x64.LICENSE'
    });
    assert.deepEqual(getLinuxAssets('linux', 'arm64'), {
        ytDlp: 'yt-dlp_linux_aarch64',
        ffmpeg: 'ffmpeg-linux-arm64.gz',
        ffprobe: 'ffprobe-linux-arm64.gz',
        ffmpegLicense: 'linux-arm64.LICENSE'
    });
    assert.throws(() => getLinuxAssets('win32', 'x64'), /requires a Linux host/);
    assert.throws(() => getLinuxAssets('linux', 'ia32'), /Unsupported Enzonic CPU architecture/);
});

test('builds a cookie-free yt-dlp MP3 command using the local Node runtime and FFmpeg', () => {
    const args = buildYtDlpArgs(
        'https://youtu.be/dQw4w9WgXcQ',
        'audio',
        '/tmp/mushii-audio.%(ext)s',
        {
            ffmpegPath: '/tmp/mushii-tools/bin/ffmpeg',
            pluginDir: '/tmp/mushii-tools/plugins',
            providerReady: true
        }
    );

    assert.ok(args.includes('--ignore-config'));
    assert.ok(args.includes('--js-runtimes'));
    assert.ok(args.includes('node:' + process.execPath));
    assert.ok(args.includes('--extract-audio'));
    assert.ok(args.includes('--audio-format'));
    assert.ok(args.includes('mp3'));
    assert.ok(args.includes('--plugin-dirs'));
    assert.ok(args.includes('/tmp/mushii-tools/plugins'));
    assert.ok(args.includes('--extractor-args'));
    assert.ok(args.some(value => value.includes('youtubepot-bgutilhttp:base_url=')));
    assert.equal(args.includes('--cookies'), false);
    assert.equal(args.includes('--cookies-from-browser'), false);
    assert.equal(args.at(-1), 'https://youtu.be/dQw4w9WgXcQ');
    assert.equal(BGUTIL_VERSION, '2.0.2');
});

test('builds a bounded MP4 merge command when the local token provider is ready', () => {
    const args = buildYtDlpArgs(
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        'video',
        '/tmp/mushii-video.%(ext)s',
        {
            ffmpegPath: '/tmp/mushii-tools/bin/ffmpeg',
            pluginDir: '/tmp/mushii-tools/plugins',
            providerReady: true
        },
        480
    );

    assert.ok(args.includes('--merge-output-format'));
    assert.ok(args.includes('mp4'));
    assert.ok(args.some(value => value.includes('height<=480')));
    assert.ok(args.includes('64M'));
    assert.equal(MAX_VIDEO_BYTES, 64 * 1024 * 1024);
});

test('maps YouTube server-IP bot checks into a clear user-facing error', () => {
    assert.match(
        mapYtDlpError(new Error("Sign in to confirm you're not a bot")),
        /IP restriction/
    );
    assert.match(mapYtDlpError(new Error('HTTP Error 403: Forbidden')), /server IP/);
    assert.match(mapYtDlpError(new Error('Requested format is not available')), /compatible media format/);
});

test('keeps downloader tools and media under the app data directory, not system tmp', () => {
    const path = require('node:path');
    const os = require('node:os');
    assert.equal(TOOL_ROOT, path.join(__dirname, '..', 'data', 'youtube-tools'));
    assert.equal(DOWNLOAD_ROOT, path.join(__dirname, '..', 'data', 'youtube-downloads'));
    assert.notEqual(TOOL_ROOT, path.join(os.tmpdir(), 'mushii-youtube-tools-v1'));
});

test('maps ENOSPC into an actionable Enzonic storage message', () => {
    assert.match(
        mapYtDlpError(Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' })),
        /Enzonic storage is full/
    );
});
