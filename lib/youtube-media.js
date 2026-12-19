'use strict';

const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const MAX_VIDEO_SIZE = 64 * 1024 * 1024;
const MIN_YTDLP_TMP_FREE_BYTES = 256 * 1024 * 1024;
const VIDEO_FORMAT = '18/b[ext=mp4][height<=360][vcodec^=avc1][acodec^=mp4a]/b[ext=mp4][height<=360]';
const ytDlpInstallations = new Map();

function isYoutubeUrl(videoUrl) {
    let parsed;
    try {
        parsed = new URL(videoUrl);
    } catch {
        return false;
    }

    const host = parsed.hostname.toLowerCase();
    return ['http:', 'https:'].includes(parsed.protocol) &&
        (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com'));
}

function ytDlpAssetName(platform, arch) {
    if (platform === 'linux' && arch === 'x64') return 'yt-dlp_linux';
    if (platform === 'linux' && arch === 'arm64') return 'yt-dlp_linux_aarch64';
    if (platform === 'win32' && arch === 'x64') return 'yt-dlp.exe';
    if (platform === 'win32' && arch === 'arm64') return 'yt-dlp_arm64.exe';
    if (platform === 'darwin' && ['x64', 'arm64'].includes(arch)) return 'yt-dlp_macos';
    throw new Error(`Automatic yt-dlp installation is not supported on ${platform}/${arch}. Set YTDLP_PATH to an installed binary.`);
}

async function ensureYtDlpBinary(options = {}) {
    const configuredPath = options.binaryPath || process.env.YTDLP_PATH;
    if (configuredPath) {
        try {
            await fs.access(configuredPath, fs.constants.X_OK);
            return configuredPath;
        } catch (error) {
            throw new Error(`YTDLP_PATH does not point to an executable file: ${configuredPath}`, { cause: error });
        }
    }

    const platform = options.platform || process.platform;
    const arch = options.arch || process.arch;
    const assetName = ytDlpAssetName(platform, arch);
    const binaryName = platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
    const binDir = options.binDir || process.env.MUSHII_MEDIA_BIN_DIR || path.join(process.cwd(), 'data', 'bin');
    const binaryPath = path.join(binDir, binaryName);

    const existing = await fs.stat(binaryPath).catch(() => null);
    if (existing?.isFile() && existing.size > 0) {
        if (platform !== 'win32') await fs.chmod(binaryPath, 0o755);
        return binaryPath;
    }

    if (ytDlpInstallations.has(binaryPath)) return ytDlpInstallations.get(binaryPath);

    const installPromise = (async () => {
        const fetchImpl = options.fetchImpl || globalThis.fetch;
        if (typeof fetchImpl !== 'function') throw new Error('This Node.js runtime does not provide fetch() for yt-dlp installation.');

        await fs.mkdir(binDir, { recursive: true });
        const tempPath = `${binaryPath}.${process.pid}.${Date.now()}.download`;
        const baseUrl = String(options.releaseBaseUrl || process.env.YTDLP_RELEASE_BASE_URL ||
            'https://github.com/yt-dlp/yt-dlp/releases/latest/download').replace(/\/$/, '');
        const url = options.downloadUrl || `${baseUrl}/${assetName}`;

        try {
            const response = await fetchImpl(url, {
                redirect: 'follow',
                signal: AbortSignal.timeout(120000),
                headers: { 'User-Agent': 'MUSHII-Bot/1.0' }
            });
            if (!response.ok || !response.body) {
                throw new Error(`GitHub returned HTTP ${response.status} while downloading ${assetName}`);
            }

            await pipeline(
                Readable.fromWeb(response.body),
                fsSync.createWriteStream(tempPath, { flags: 'wx', mode: 0o755 })
            );
            const downloaded = await fs.stat(tempPath);
            if (!downloaded.isFile() || downloaded.size < 1024) {
                throw new Error('The downloaded yt-dlp file is empty or incomplete.');
            }

            if (platform !== 'win32') await fs.chmod(tempPath, 0o755);
            await fs.rename(tempPath, binaryPath);
            return binaryPath;
        } catch (error) {
            await fs.rm(tempPath, { force: true }).catch(() => {});
            throw new Error(`Could not install yt-dlp automatically: ${error.message}`, { cause: error });
        }
    })();

    ytDlpInstallations.set(binaryPath, installPromise);
    try {
        return await installPromise;
    } catch (error) {
        ytDlpInstallations.delete(binaryPath);
        throw error;
    }
}

async function runCommand(command, args, execFileImpl, env) {
    try {
        return await new Promise((resolve, reject) => {
            execFileImpl(command, args, {
                timeout: 10 * 60 * 1000,
                maxBuffer: 10 * 1024 * 1024,
                windowsHide: true,
                ...(env ? { env } : {})
            }, (error, stdout, stderr) => {
                if (error) return reject(error);
                resolve({ stdout, stderr });
            });
        });
    } catch (error) {
        const detail = error.stderr?.trim() || error.message;
        throw new Error(`${path.basename(command)} failed: ${detail}`, { cause: error });
    }
}

async function verifyMedia(filePath, type, execFileImpl) {
    let probeOutput;
    try {
        ({ stdout: probeOutput } = await runCommand('ffprobe', [
            '-v', 'error',
            '-show_entries', 'format=duration:stream=codec_type,codec_name',
            '-of', 'json',
            filePath
        ], execFileImpl));
    } catch (error) {
        throw new Error(`Unable to verify downloaded ${type}: ${error.message}`, { cause: error });
    }

    let probe;
    try {
        probe = JSON.parse(probeOutput);
    } catch (error) {
        throw new Error(`Unable to verify downloaded ${type}: ffprobe returned invalid data`, { cause: error });
    }

    const duration = Number(probe.format?.duration);
    if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error(`Downloaded ${type} has an invalid duration`);
    }

    const streams = Array.isArray(probe.streams) ? probe.streams : [];
    if (type === 'audio') {
        if (!streams.some(stream => stream.codec_type === 'audio' && stream.codec_name === 'mp3')) {
            throw new Error('Downloaded audio is not a valid MP3');
        }
    } else if (!streams.some(stream => stream.codec_type === 'video') ||
        !streams.some(stream => stream.codec_type === 'audio')) {
        throw new Error('Downloaded video must contain both video and audio streams');
    }

    return duration;
}

async function withDownloadedMedia(videoUrl, type, send, options = {}) {
    if (!['audio', 'video'].includes(type)) throw new Error(`Unsupported media type: ${type}`);
    if (typeof send !== 'function') throw new TypeError('A send callback is required');
    if (!isYoutubeUrl(videoUrl)) throw new Error('A valid YouTube URL is required');

    const execFileImpl = options.execFileImpl || execFile;
    // Keep downloads and PyInstaller's unpacked runtime on the app's writable
    // data volume. Small /tmp partitions often cannot unpack yt-dlp's bundle.
    const tempRoot = options.tempRoot || process.env.MUSHII_MEDIA_TMP_DIR || path.join(process.cwd(), 'data', 'tmp');
    const runtimeTempDir = path.join(tempRoot, 'yt-dlp-runtime');
    await fs.mkdir(runtimeTempDir, { recursive: true });
    const disk = await fs.statfs(runtimeTempDir).catch(() => null);
    if (disk && (disk.bavail * disk.bsize) < MIN_YTDLP_TMP_FREE_BYTES) {
        const freeMiB = Math.floor((disk.bavail * disk.bsize) / (1024 * 1024));
        throw new Error(`Not enough free space for yt-dlp to unpack its runtime in ${runtimeTempDir} (${freeMiB} MiB free; at least 256 MiB required).`);
    }
    const tempDir = await fs.mkdtemp(path.join(tempRoot, 'mushii-youtube-'));

    try {
        const ytDlpCommand = options.execFileImpl
            ? (options.ytDlpCommand || 'yt-dlp')
            : await ensureYtDlpBinary(options);
        const args = [
            '--no-update',
            '--js-runtimes', 'node',
            '--no-playlist',
            '--no-progress'
        ];
        if (type === 'audio') {
            args.push('-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '5');
        } else {
            args.push('-f', VIDEO_FORMAT, '--merge-output-format', 'mp4');
        }
        const cookiesFile = options.cookiesFile || process.env.YTDLP_COOKIES_FILE;
        if (cookiesFile) {
            const resolvedCookiesFile = path.resolve(cookiesFile);
            const cookieStat = await fs.stat(resolvedCookiesFile).catch(error => {
                throw new Error(`YTDLP_COOKIES_FILE is configured but the file cannot be read: ${error.message}`, { cause: error });
            });
            if (!cookieStat.isFile() || cookieStat.size === 0) {
                throw new Error('YTDLP_COOKIES_FILE must point to a non-empty Netscape-format cookies file.');
            }
            await fs.access(resolvedCookiesFile, fs.constants.R_OK);
            args.push('--cookies', resolvedCookiesFile);
            // Session cookies are credentials. Restrict local access where supported.
            await fs.chmod(resolvedCookiesFile, 0o600).catch(() => {});
        }

        args.push('--output', path.join(tempDir, 'media.%(ext)s'), videoUrl);

        const ytDlpEnv = {
            ...process.env,
            TMPDIR: runtimeTempDir,
            TEMP: runtimeTempDir,
            TMP: runtimeTempDir
        };
        try {
            await runCommand(ytDlpCommand, args, execFileImpl, ytDlpEnv);
        } catch (error) {
            if (/sign in to confirm you(?:’|')re not a bot/i.test(error.message)) {
                if (!cookiesFile) {
                    throw new Error(
                        'YouTube blocked this server IP. Configure YTDLP_COOKIES_FILE with a private, fresh YouTube cookies.txt file in the hosting panel; do not put the cookies in GitHub or share them.',
                        { cause: error }
                    );
                }
                throw new Error(
                    'YouTube rejected the configured cookies. Export a fresh YouTube cookies.txt from a browser signed in to YouTube, replace the private file on the host, and retry.',
                    { cause: error }
                );
            }
            throw error;
        }

        const filePath = path.join(tempDir, type === 'audio' ? 'media.mp3' : 'media.mp4');
        const stat = await fs.stat(filePath).catch(error => {
            if (error.code === 'ENOENT') {
                throw new Error(`yt-dlp did not produce the expected ${type} file`);
            }
            throw error;
        });

        if (type === 'video' && stat.size > MAX_VIDEO_SIZE) {
            throw new Error('Video exceeds the 64 MiB WhatsApp file-size limit');
        }
        if (stat.size === 0) throw new Error(`Downloaded ${type} file is empty`);

        const duration = await verifyMedia(filePath, type, execFileImpl);
        return await send({ filePath, duration });
    } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
    }
}

module.exports = {
    MAX_VIDEO_SIZE,
    isYoutubeUrl,
    ytDlpAssetName,
    ensureYtDlpBinary,
    withDownloadedMedia
};
