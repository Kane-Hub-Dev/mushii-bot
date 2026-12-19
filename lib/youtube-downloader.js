'use strict';

const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { createGunzip } = require('node:zlib');
const { pipeline } = require('node:stream/promises');
const axios = require('axios');

const BGUTIL_VERSION = '2.0.2';
const BGUTIL_PORT = 4416;
const DATA_ROOT = path.join(__dirname, '..', 'data');
const TOOL_ROOT = path.join(DATA_ROOT, 'youtube-tools');
const DOWNLOAD_ROOT = path.join(DATA_ROOT, 'youtube-downloads');
const LEGACY_TOOL_ROOT = path.join(os.tmpdir(), 'mushii-youtube-tools-v1');
const BIN_DIR = path.join(TOOL_ROOT, 'bin');
const PLUGIN_DIR = path.join(TOOL_ROOT, 'yt-dlp-plugins');
const PROVIDER_ROOT = path.join(TOOL_ROOT, 'bgutil-ytdlp-pot-provider-' + BGUTIL_VERSION);
const PROVIDER_URL = 'http://127.0.0.1:' + BGUTIL_PORT;
const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
const MIN_FREE_DISK_BYTES = 96 * 1024 * 1024;

let runtimePromise = null;
let providerProcess = null;
let providerSetupError = null;

function isYoutubeUrl(value) {
    let parsed;
    try {
        parsed = new URL(String(value || '').trim());
    } catch {
        return false;
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return ['http:', 'https:'].includes(parsed.protocol) &&
        (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com'));
}

function getLinuxAssets(platform = process.platform, arch = process.arch) {
    if (platform !== 'linux') {
        throw new Error('The local MUSHII YouTube downloader currently requires a Linux host.');
    }
    if (arch === 'x64') {
        return {
            ytDlp: 'yt-dlp_linux',
            ffmpeg: 'ffmpeg-linux-x64.gz',
            ffprobe: 'ffprobe-linux-x64.gz',
            ffmpegLicense: 'linux-x64.LICENSE'
        };
    }
    if (arch === 'arm64') {
        return {
            ytDlp: 'yt-dlp_linux_aarch64',
            ffmpeg: 'ffmpeg-linux-arm64.gz',
            ffprobe: 'ffprobe-linux-arm64.gz',
            ffmpegLicense: 'linux-arm64.LICENSE'
        };
    }
    throw new Error('Unsupported Enzonic CPU architecture for the local downloader: ' + arch);
}

function runProcess(command, args, options = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd: options.cwd,
            env: options.env || process.env,
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';
        let timedOut = false;
        const maxCapture = options.maxCapture || 16000;
        const append = (current, chunk) => (current + chunk.toString()).slice(-maxCapture);

        child.stdout.on('data', chunk => { stdout = append(stdout, chunk); });
        child.stderr.on('data', chunk => { stderr = append(stderr, chunk); });

        const timeout = setTimeout(() => {
            timedOut = true;
            child.kill('SIGKILL');
        }, options.timeoutMs || 120000);

        child.once('error', error => {
            clearTimeout(timeout);
            reject(error);
        });

        child.once('close', (code, signal) => {
            clearTimeout(timeout);
            if (code === 0 && !timedOut) {
                resolve({ stdout, stderr });
                return;
            }

            const details = [stderr, stdout].filter(Boolean).join('\n').trim();
            const error = new Error(timedOut
                ? 'Process timed out after ' + Math.round((options.timeoutMs || 120000) / 1000) + ' seconds.'
                : (details || (command + ' exited with code ' + code + ' (' + signal + ').')));
            error.code = timedOut ? 'PROCESS_TIMEOUT' : 'PROCESS_FAILED';
            error.exitCode = code;
            error.stdout = stdout;
            error.stderr = stderr;
            reject(error);
        });
    });
}

async function downloadAsset(url, destination, options = {}) {
    await fsp.mkdir(path.dirname(destination), { recursive: true });
    const partial = destination + '.' + process.pid + '.partial';
    try {
        const response = await axios.get(url, {
            responseType: 'stream',
            timeout: options.timeoutMs || 240000,
            maxRedirects: 8,
            headers: { 'User-Agent': 'MUSHII-Bot-local-downloader/1.0' }
        });

        const output = fs.createWriteStream(partial, { mode: 0o700 });
        if (options.gzip) {
            await pipeline(response.data, createGunzip(), output);
        } else {
            await pipeline(response.data, output);
        }

        await fsp.rename(partial, destination);
        await fsp.chmod(destination, 0o700);
        return destination;
    } catch (error) {
        await fsp.rm(partial, { force: true }).catch(() => {});
        throw error;
    }
}

async function findExecutableInPath(command, args = ['--version']) {
    const pathEntries = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
    for (const directory of pathEntries) {
        const candidate = path.join(directory, command);
        try {
            await fsp.access(candidate, fs.constants.X_OK);
            await runProcess(candidate, args, { timeoutMs: 12000, maxCapture: 1500 });
            return candidate;
        } catch {
            // Continue through PATH until a runnable executable is found.
        }
    }
    return null;
}

async function isUsableBinary(binaryPath, args = ['--version'], minimumBytes = 1024 * 1024) {
    try {
        const stat = await fsp.stat(binaryPath);
        if (!stat.isFile() || stat.size < minimumBytes) return false;
        await runProcess(binaryPath, args, { timeoutMs: 15000, maxCapture: 2000 });
        return true;
    } catch {
        return false;
    }
}

async function ensureBinary(binaryPath, url, options = {}) {
    if (await isUsableBinary(binaryPath, options.versionArgs, options.minimumBytes)) {
        return binaryPath;
    }

    await fsp.rm(binaryPath, { force: true }).catch(() => {});
    console.log('[YouTube] Installing local ' + options.label + ' binary...');
    await downloadAsset(url, binaryPath, { gzip: Boolean(options.gzip), timeoutMs: 300000 });

    if (!(await isUsableBinary(binaryPath, options.versionArgs, options.minimumBytes))) {
        await fsp.rm(binaryPath, { force: true }).catch(() => {});
        throw new Error('The downloaded ' + options.label + ' binary failed its executable check.');
    }
    return binaryPath;
}

function requestLocalJson(url) {
    return new Promise((resolve, reject) => {
        const request = http.get(url, { timeout: 1200 }, response => {
            let body = '';
            response.setEncoding('utf8');
            response.on('data', chunk => { body += chunk; });
            response.on('end', () => {
                if (response.statusCode !== 200) {
                    reject(new Error('Local PO-token provider returned HTTP ' + response.statusCode));
                    return;
                }
                try {
                    resolve(JSON.parse(body));
                } catch (error) {
                    reject(error);
                }
            });
        });
        request.on('timeout', () => request.destroy(new Error('Local PO-token provider timed out.')));
        request.on('error', reject);
    });
}

async function providerIsReady() {
    try {
        const response = await requestLocalJson(PROVIDER_URL + '/ping');
        return response.version === BGUTIL_VERSION;
    } catch {
        return false;
    }
}

async function ensureProviderSource() {
    const mainFile = path.join(PROVIDER_ROOT, 'server', 'src', 'main.ts');
    try {
        await fsp.access(mainFile);
        return;
    } catch {
        // Download a pinned, version-matched source release.
    }

    const archive = path.join(TOOL_ROOT, 'bgutil-provider-' + BGUTIL_VERSION + '.tar.gz');
    const staging = PROVIDER_ROOT + '.staging-' + process.pid;
    await fsp.rm(staging, { recursive: true, force: true });
    await fsp.mkdir(staging, { recursive: true });

    try {
        await downloadAsset(
            'https://codeload.github.com/Brainicism/bgutil-ytdlp-pot-provider/tar.gz/refs/tags/' + BGUTIL_VERSION,
            archive,
            { timeoutMs: 180000 }
        );
        await runProcess('tar', ['-xzf', archive, '--strip-components=1', '-C', staging], {
            timeoutMs: 120000,
            maxCapture: 4000
        });
        await fsp.rm(PROVIDER_ROOT, { recursive: true, force: true });
        await fsp.rename(staging, PROVIDER_ROOT);
        await fsp.rm(archive, { force: true }).catch(() => {});
    } catch (error) {
        await fsp.rm(staging, { recursive: true, force: true }).catch(() => {});
        throw new Error('Could not prepare the local PO-token provider source: ' + error.message);
    }
}

async function ensureBgutilProvider() {
    if (await providerIsReady()) return true;

    if (providerProcess && providerProcess.exitCode === null) {
        // The process is still starting; health check below will decide.
    } else {
        providerProcess = null;
    }

    const serverDir = path.join(PROVIDER_ROOT, 'server');
    const mainFile = path.join(serverDir, 'src', 'main.ts');
    const packageFile = path.join(serverDir, 'package-lock.json');
    const pluginZip = path.join(PLUGIN_DIR, 'bgutil-ytdlp-pot-provider-' + BGUTIL_VERSION + '.zip');

    await ensureProviderSource();
    await fsp.mkdir(PLUGIN_DIR, { recursive: true });

    try {
        const pluginStat = await fsp.stat(pluginZip);
        if (pluginStat.size < 1000) throw new Error('Provider plugin archive is incomplete.');
    } catch {
        await downloadAsset(
            'https://github.com/Brainicism/bgutil-ytdlp-pot-provider/releases/download/' +
                BGUTIL_VERSION + '/bgutil-ytdlp-pot-provider.zip',
            pluginZip,
            { timeoutMs: 120000 }
        );
    }

    await fsp.access(packageFile);
    await fsp.access(mainFile);

    const dependencyMarker = path.join(serverDir, 'node_modules', 'bgutils-js', 'package.json');
    try {
        await fsp.access(dependencyMarker);
    } catch {
        console.log('[YouTube] Installing the free local PO-token provider dependencies...');
        const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        const npmCache = path.join(TOOL_ROOT, 'npm-cache');
        try {
            await runProcess(npmCommand, ['ci', '--omit=dev', '--no-audit', '--no-fund', '--cache', npmCache], {
                cwd: serverDir,
                env: { ...process.env, npm_config_cache: npmCache },
                timeoutMs: 600000,
                maxCapture: 12000
            });
        } catch (error) {
            // An interrupted npm install can leave a partial node_modules tree
            // that looks complete. Remove it so the next attempt starts clean.
            await fsp.rm(path.join(serverDir, 'node_modules'), { recursive: true, force: true }).catch(() => {});
            if (/enospc|no space left on device/i.test(String(error?.message || error))) {
                throw new Error('Not enough Enzonic disk space to install the local YouTube verification tools. Clear old files from the server storage and retry.');
            }
            throw error;
        } finally {
            await fsp.rm(npmCache, { recursive: true, force: true }).catch(() => {});
        }
    }

    if (!providerProcess || providerProcess.exitCode !== null) {
        const child = spawn(process.execPath, [
            '--experimental-transform-types',
            'src/main.ts',
            '--port',
            String(BGUTIL_PORT),
            '--host',
            '127.0.0.1'
        ], {
            cwd: serverDir,
            env: { ...process.env, TOKEN_TTL: '6' },
            windowsHide: true,
            stdio: ['ignore', 'ignore', 'pipe']
        });

        let childError = '';
        child.stderr.on('data', chunk => {
            childError = (childError + chunk.toString()).slice(-6000);
        });
        child.once('error', error => {
            childError = (childError + '\n' + error.message).slice(-6000);
        });
        providerProcess = child;
        providerProcess.__mushiiError = () => childError;
        providerProcess.unref();
    }

    for (let attempt = 0; attempt < 50; attempt += 1) {
        if (await providerIsReady()) return true;
        if (providerProcess && providerProcess.exitCode !== null) break;
        await new Promise(resolve => setTimeout(resolve, 300));
    }

    const detail = providerProcess && typeof providerProcess.__mushiiError === 'function'
        ? providerProcess.__mushiiError()
        : '';
    throw new Error('The local PO-token provider did not become healthy.' + (detail ? ' ' + detail : ''));
}

async function removeLegacyTemporaryFiles() {
    // Older builds placed binaries and media in os.tmpdir(), which may be a
    // small tmpfs on hosted containers. These paths are owned by this downloader.
    await fsp.rm(LEGACY_TOOL_ROOT, { recursive: true, force: true }).catch(() => {});
    let entries = [];
    try {
        entries = await fsp.readdir(os.tmpdir(), { withFileTypes: true });
    } catch {
        return;
    }
    for (const entry of entries) {
        if (!entry.name.startsWith('mushii-youtube-')) continue;
        await fsp.rm(path.join(os.tmpdir(), entry.name), { recursive: true, force: true }).catch(() => {});
    }
}

async function removeStaleDownloadDirectories() {
    await fsp.mkdir(DOWNLOAD_ROOT, { recursive: true });
    let entries = [];
    try {
        entries = await fsp.readdir(DOWNLOAD_ROOT, { withFileTypes: true });
    } catch {
        return;
    }

    for (const entry of entries) {
        if (!entry.isDirectory() || !entry.name.startsWith('mushii-youtube-')) continue;
        const target = path.join(DOWNLOAD_ROOT, entry.name);
        try {
            // This cleanup runs once before the first download in a new process;
            // no download from this process can be using these old directories yet.
            await fsp.rm(target, { recursive: true, force: true });
        } catch {
            // Ignore a stale item that disappeared while being checked.
        }
    }
}

async function checkWritableDiskSpace(directory, minimumBytes = MIN_FREE_DISK_BYTES) {
    await fsp.mkdir(directory, { recursive: true });
    if (typeof fsp.statfs !== 'function') return;
    try {
        const stat = await fsp.statfs(directory);
        const available = Number(stat.bavail) * Number(stat.bsize);
        if (Number.isFinite(available) && available < minimumBytes) {
            const availableMb = Math.max(0, Math.floor(available / (1024 * 1024)));
            throw new Error(
                'MUSHII storage is almost full (' + availableMb +
                ' MiB free). Clear old files from Enzonic server storage before downloading.'
            );
        }
    } catch (error) {
        if (error?.message?.includes('MUSHII storage is almost full')) throw error;
        console.warn('[YouTube] Could not check available disk space: ' + error.message);
    }
}

async function createRuntime() {
    await removeLegacyTemporaryFiles();
    await removeStaleDownloadDirectories();
    await checkWritableDiskSpace(DATA_ROOT);
    await fsp.mkdir(BIN_DIR, { recursive: true });
    const assets = getLinuxAssets();
    const ytDlpPath = path.join(BIN_DIR, 'yt-dlp');
    const ffmpegPath = path.join(BIN_DIR, 'ffmpeg');
    const ffprobePath = path.join(BIN_DIR, 'ffprobe');

    // Prefer host-installed tools to avoid filling small containers with duplicate
    // static binaries. Fall back to MUSHII-managed copies only when needed.
    const systemYtDlp = await findExecutableInPath('yt-dlp');
    const systemFfmpeg = await findExecutableInPath('ffmpeg', ['-version']);
    const systemFfprobe = await findExecutableInPath('ffprobe', ['-version']);

    const selectedYtDlp = systemYtDlp || await ensureBinary(
        ytDlpPath,
        'https://github.com/yt-dlp/yt-dlp/releases/latest/download/' + assets.ytDlp,
        { label: 'yt-dlp', minimumBytes: 5 * 1024 * 1024 }
    );

    let selectedFfmpeg = ffmpegPath;
    let selectedFfprobe = ffprobePath;
    if (systemFfmpeg && systemFfprobe && path.dirname(systemFfmpeg) === path.dirname(systemFfprobe)) {
        selectedFfmpeg = systemFfmpeg;
        selectedFfprobe = systemFfprobe;
    } else {
        selectedFfmpeg = await ensureBinary(
            ffmpegPath,
            'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/' + assets.ffmpeg,
            { label: 'FFmpeg', gzip: true, versionArgs: ['-version'], minimumBytes: 5 * 1024 * 1024 }
        );
        selectedFfprobe = await ensureBinary(
            ffprobePath,
            'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/' + assets.ffprobe,
            { label: 'FFprobe', gzip: true, versionArgs: ['-version'], minimumBytes: 5 * 1024 * 1024 }
        );
    }

    const runtime = {
        ytDlpPath: selectedYtDlp,
        ffmpegPath: selectedFfmpeg,
        ffprobePath: selectedFfprobe,
        pluginDir: PLUGIN_DIR,
        providerReady: false
    };

    if (providerSetupError) {
        console.warn('[YouTube] Local PO-token provider is unavailable: ' + providerSetupError);
    } else {
        try {
            runtime.providerReady = await ensureBgutilProvider();
        } catch (error) {
            providerSetupError = error.message;
            if (/enospc|no space left on device|not enough enzonic disk space/i.test(String(error?.message || error))) {
                throw new Error(providerSetupError);
            }
            console.warn('[YouTube] Local PO-token provider is unavailable: ' + error.message);
        }
    }

    return runtime;
}

function ensureRuntime() {
    if (!runtimePromise) {
        runtimePromise = createRuntime().catch(error => {
            runtimePromise = null;
            throw error;
        });
    }
    return runtimePromise;
}

function safeFilename(value) {
    const result = String(value || 'MUSHII-media')
        .normalize('NFKD')
        .replace(/[^\w.-]+/g, '_')
        .replace(/^[_\.]+|[_\.]+$/g, '')
        .slice(0, 80);
    return result || 'MUSHII-media';
}

function buildYtDlpArgs(url, type, outputTemplate, runtime, maxHeight = 720) {
    const args = [
        '--ignore-config',
        '--no-playlist',
        '--no-warnings',
        '--no-progress',
        '--no-part',
        '--restrict-filenames',
        '--socket-timeout', '25',
        '--retries', '2',
        '--fragment-retries', '2',
        '--extractor-retries', '2',
        '--js-runtimes', 'node:' + process.execPath,
        '--ffmpeg-location', path.dirname(runtime.ffmpegPath),
        '--output', outputTemplate,
        '--max-filesize', type === 'audio' ? '100M' : '64M'
    ];

    if (runtime.providerReady) {
        args.push('--plugin-dirs', runtime.pluginDir);
        args.push('--extractor-args', 'youtube:player_client=mweb');
        args.push('--extractor-args', 'youtubepot-bgutilhttp:base_url=' + PROVIDER_URL);
    }

    if (type === 'audio') {
        args.push(
            '--format', 'bestaudio/best',
            '--extract-audio',
            '--audio-format', 'mp3',
            '--audio-quality', '128K'
        );
    } else {
        args.push(
            '--format',
            'bv*[height<=' + maxHeight + '][ext=mp4]+ba[ext=m4a]/b[height<=' +
                maxHeight + '][ext=mp4]/b[height<=' + maxHeight + ']',
            '--merge-output-format', 'mp4'
        );
    }

    args.push('--', url);
    return args;
}

function mapYtDlpError(error) {
    const raw = String(error && error.message ? error.message : error || 'Unknown error');
    const lower = raw.toLowerCase();

    if (/sign in to confirm|confirm you.?re not a bot|not a bot/.test(lower)) {
        return 'YouTube is still blocking Enzonic server requests, even with the local PO-token provider. This is an IP restriction, not an API-credit issue.';
    }
    if (/http error 403|403 forbidden|forbidden/.test(lower)) {
        return 'YouTube refused the media request (HTTP 403). The server IP or selected format may be restricted.';
    }
    if (/enospc|no space left on device/.test(lower)) {
        return 'Enzonic storage is full. MUSHII now stores downloader files in data/youtube-tools and data/youtube-downloads instead of /tmp. Clear old files from the Enzonic server storage, then restart MUSHII.';
    }
    if (/ffmpeg|postprocessing/.test(lower)) {
        return 'Local FFmpeg could not process this media. Details: ' + raw.slice(-450);
    }
    if (/private video|video is private|members-only/.test(lower)) {
        return 'This video is private or members-only and cannot be downloaded publicly.';
    }
    if (/requested format is not available|no video formats found/.test(lower)) {
        return 'YouTube did not provide a compatible media format for this video.';
    }
    if (/process_timeout|timed out|timeout/.test(lower)) {
        return 'The download timed out. Try a shorter video or retry later.';
    }
    return 'YouTube download failed: ' + raw.slice(-700);
}

async function findMediaFile(directory, type) {
    const entries = await fsp.readdir(directory, { withFileTypes: true });
    const allowed = type === 'audio' ? new Set(['.mp3']) : new Set(['.mp4']);
    const files = entries
        .filter(entry => entry.isFile() && allowed.has(path.extname(entry.name).toLowerCase()))
        .map(entry => path.join(directory, entry.name));

    if (!files.length) return null;
    files.sort((a, b) => a.localeCompare(b));
    return files[0];
}

async function downloadYoutubeMedia(videoUrl, type, options = {}) {
    if (!['audio', 'video'].includes(type)) {
        throw new Error('Unsupported YouTube media type: ' + type);
    }
    if (!isYoutubeUrl(videoUrl)) {
        throw new Error('A valid YouTube URL is required.');
    }

    let runtime;
    try {
        runtime = await (options.ensureRuntime || ensureRuntime)();
    } catch (error) {
        throw new Error(mapYtDlpError(error));
    }
    const runYtDlp = options.runYtDlp || ((args) => runProcess(runtime.ytDlpPath, args, {
        timeoutMs: options.timeoutMs || 480000,
        maxCapture: 18000
    }));
    const title = safeFilename(options.title || (type === 'audio' ? 'MUSHII-audio' : 'MUSHII-video'));
    const heights = type === 'video' ? [720, 480, 360] : [720];
    let lastError = null;

    for (const height of heights) {
        await checkWritableDiskSpace(DOWNLOAD_ROOT, MIN_FREE_DISK_BYTES);
        let tempDir;
        try {
            tempDir = await fsp.mkdtemp(path.join(DOWNLOAD_ROOT, 'mushii-youtube-'));
        } catch (error) {
            throw new Error(mapYtDlpError(error));
        }
        const outputTemplate = path.join(tempDir, title + '.%(ext)s');
        const args = buildYtDlpArgs(videoUrl, type, outputTemplate, runtime, height);

        try {
            await runYtDlp(args, { runtime, tempDir, outputTemplate, height, type });
            const filePath = await findMediaFile(tempDir, type);
            if (!filePath) {
                throw new Error('yt-dlp completed without producing a compatible ' + (type === 'audio' ? 'MP3' : 'MP4') + ' file.');
            }

            const stat = await fsp.stat(filePath);
            const maximum = type === 'audio' ? MAX_AUDIO_BYTES : MAX_VIDEO_BYTES;
            if (stat.size <= 0) throw new Error('The downloaded media file is empty.');
            if (stat.size > maximum) {
                await fsp.rm(tempDir, { recursive: true, force: true });
                lastError = new Error('The media file is larger than MUSHII can send through WhatsApp.');
                continue;
            }

            return {
                path: filePath,
                filename: path.basename(filePath),
                mimetype: type === 'audio' ? 'audio/mpeg' : 'video/mp4',
                size: stat.size,
                cleanup: async () => fsp.rm(tempDir, { recursive: true, force: true })
            };
        } catch (error) {
            await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
            lastError = error;
            const lower = String(error && error.message ? error.message : error).toLowerCase();
            const mayRetryLowerQuality = type === 'video' && height > 360 &&
                (/max-filesize|too large|requested format is not available|no video formats found|format is not available/.test(lower));
            if (!mayRetryLowerQuality) {
                throw new Error(mapYtDlpError(error));
            }
        }
    }

    throw new Error(mapYtDlpError(lastError || new Error('No compatible media format was found.')));
}

module.exports = {
    BGUTIL_VERSION,
    MAX_VIDEO_BYTES,
    MAX_AUDIO_BYTES,
    TOOL_ROOT,
    DOWNLOAD_ROOT,
    isYoutubeUrl,
    getLinuxAssets,
    buildYtDlpArgs,
    mapYtDlpError,
    ensureRuntime,
    downloadYoutubeMedia
};
