'use strict';

const axios = require('axios');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const MAX_MEDIA_BYTES = 64 * 1024 * 1024;

function isYoutubeUrl(value) {
    let parsed;
    try {
        parsed = new URL(value);
    } catch {
        return false;
    }

    const host = parsed.hostname.toLowerCase();
    return ['http:', 'https:'].includes(parsed.protocol) &&
        (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com'));
}

function getApiConfig(options = {}) {
    const rawUrl = String(options.apiUrl || process.env.COBALT_API_URL || '').trim().replace(/\/+$/, '');
    if (!rawUrl) {
        throw new Error('YouTube downloads need a Cobalt API. Set COBALT_API_URL to your private Cobalt instance URL; MUSHII no longer uses YouTube cookies or local yt-dlp.');
    }

    let apiUrl;
    try {
        apiUrl = new URL(rawUrl);
    } catch {
        throw new Error('COBALT_API_URL must be a valid http:// or https:// URL.');
    }
    if (!['http:', 'https:'].includes(apiUrl.protocol)) {
        throw new Error('COBALT_API_URL must use HTTP or HTTPS.');
    }

    const apiKey = String(options.apiKey ?? process.env.COBALT_API_KEY ?? '').trim();
    return { apiUrl: apiUrl.toString().replace(/\/$/, ''), apiOrigin: apiUrl.origin, apiKey };
}

function buildCobaltRequest(videoUrl, type) {
    if (type === 'audio') {
        return {
            url: videoUrl,
            downloadMode: 'audio',
            audioFormat: 'mp3',
            audioBitrate: '128',
            alwaysProxy: true,
            filenameStyle: 'classic'
        };
    }

    return {
        url: videoUrl,
        downloadMode: 'auto',
        videoQuality: '720',
        youtubeVideoCodec: 'h264',
        youtubeVideoContainer: 'mp4',
        alwaysProxy: true,
        filenameStyle: 'classic'
    };
}

function safeFilename(value, type) {
    const extension = type === 'audio' ? '.mp3' : '.mp4';
    let filename = typeof value === 'string' && value.trim()
        ? path.basename(value.trim())
        : `mushii-download${extension}`;

    filename = filename
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);

    if (!filename) filename = `mushii-download${extension}`;
    if (path.extname(filename).toLowerCase() !== extension) {
        filename = `${path.parse(filename).name || 'mushii-download'}${extension}`;
    }
    return filename;
}

function cobaltErrorMessage(code) {
    const normalized = String(code || 'unknown').toLowerCase();
    if (normalized.includes('rate') || normalized.includes('limit')) {
        return 'The Cobalt downloader is rate-limited. Wait a little and try again.';
    }
    if (normalized.includes('login') || normalized.includes('auth')) {
        return 'The Cobalt instance could not access this video. Its YouTube access or instance configuration needs attention.';
    }
    if (normalized.includes('private') || normalized.includes('unavailable') || normalized.includes('not_found')) {
        return 'This YouTube video is private, unavailable, or cannot be accessed by the downloader.';
    }
    return `Cobalt could not process this video (error: ${normalized}).`;
}

function resolveDownloadUrl(value, apiUrl) {
    if (typeof value !== 'string' || !value.trim()) {
        throw new Error('Cobalt returned no download URL.');
    }

    let parsed;
    try {
        parsed = new URL(value, apiUrl);
    } catch {
        throw new Error('Cobalt returned an invalid download URL.');
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Cobalt returned an unsupported download URL protocol.');
    }
    return parsed.toString();
}

function createSizeLimitTransform(maxBytes) {
    let totalBytes = 0;
    return new Transform({
        transform(chunk, encoding, callback) {
            totalBytes += chunk.length;
            if (totalBytes > maxBytes) {
                callback(new Error(`Downloaded file exceeds the ${Math.floor(maxBytes / (1024 * 1024))} MiB WhatsApp file-size limit.`));
                return;
            }
            callback(null, chunk);
        }
    });
}

async function withCobaltMedia(videoUrl, type, send, options = {}) {
    if (!['audio', 'video'].includes(type)) throw new Error(`Unsupported media type: ${type}`);
    if (typeof send !== 'function') throw new TypeError('A send callback is required');
    if (!isYoutubeUrl(videoUrl)) throw new Error('A valid YouTube URL is required.');

    const { apiUrl, apiOrigin, apiKey } = getApiConfig(options);
    const httpClient = options.httpClient || axios;
    const authHeaders = apiKey ? { Authorization: `Api-Key ${apiKey}` } : {};
    let apiResponse;

    try {
        apiResponse = await httpClient.post(apiUrl, buildCobaltRequest(videoUrl, type), {
            timeout: options.apiTimeout || 60000,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'User-Agent': 'MUSHII-Bot/1.0',
                ...authHeaders
            }
        });
    } catch (error) {
        const status = error.response?.status;
        if (status === 401 || status === 403) {
            throw new Error('Cobalt API authentication or access was denied. Check COBALT_API_URL and COBALT_API_KEY.');
        }
        if (status === 429) {
            throw new Error('The Cobalt downloader is rate-limited. Wait a little and try again.');
        }
        throw new Error(error.response?.data?.error?.code ||
            error.response?.data?.error ||
            `Could not contact the Cobalt API: ${error.message}`, { cause: error });
    }

    const result = apiResponse?.data;
    if (!result || typeof result !== 'object') {
        throw new Error('Cobalt returned an empty or invalid response.');
    }
    if (result.status === 'error') {
        throw new Error(cobaltErrorMessage(result.error?.code || result.error));
    }
    if (result.status === 'picker') {
        throw new Error('Cobalt returned multiple media choices for this link; this download command currently expects one video.');
    }
    if (result.status === 'local-processing') {
        throw new Error('This Cobalt instance returned a local-processing response. Configure it to proxy media through its tunnel endpoint and try again.');
    }
    if (!['tunnel', 'redirect'].includes(result.status)) {
        throw new Error(`Cobalt returned an unsupported response status: ${String(result.status || 'missing')}.`);
    }

    const downloadUrl = resolveDownloadUrl(result.url, apiUrl);
    const downloadOrigin = new URL(downloadUrl).origin;
    const downloadHeaders = {
        Accept: '*/*',
        'User-Agent': 'MUSHII-Bot/1.0',
        ...(downloadOrigin === apiOrigin ? authHeaders : {})
    };

    const tempRoot = options.tempRoot ||
        process.env.MUSHII_MEDIA_TMP_DIR ||
        path.join(process.cwd(), 'data', 'tmp');
    await fs.mkdir(tempRoot, { recursive: true });
    const tempDir = await fs.mkdtemp(path.join(tempRoot, 'mushii-cobalt-'));
    const filename = safeFilename(result.filename, type);
    const filePath = path.join(tempDir, filename);
    const maxBytes = options.maxBytes || MAX_MEDIA_BYTES;

    try {
        const mediaResponse = await httpClient.get(downloadUrl, {
            responseType: 'stream',
            timeout: options.downloadTimeout || 180000,
            maxRedirects: 5,
            headers: downloadHeaders
        });

        const contentLength = Number(mediaResponse.headers?.['content-length']);
        if (Number.isFinite(contentLength) && contentLength > maxBytes) {
            mediaResponse.data?.destroy?.();
            throw new Error(`Downloaded file exceeds the ${Math.floor(maxBytes / (1024 * 1024))} MiB WhatsApp file-size limit.`);
        }
        if (!mediaResponse.data || typeof mediaResponse.data.pipe !== 'function') {
            throw new Error('Cobalt download response was not a readable media stream.');
        }

        await pipeline(
            mediaResponse.data,
            createSizeLimitTransform(maxBytes),
            fsSync.createWriteStream(filePath, { flags: 'wx', mode: 0o600 })
        );

        const stat = await fs.stat(filePath);
        if (!stat.isFile() || stat.size === 0) {
            throw new Error('Cobalt returned an empty media file.');
        }

        const metadata = result.output?.metadata && typeof result.output.metadata === 'object'
            ? result.output.metadata
            : {};
        return await send({
            filePath,
            filename,
            size: stat.size,
            metadata,
            duration: metadata.duration || null
        });
    } catch (error) {
        if (error.message?.includes('file-size limit')) throw error;
        if (error.response?.status === 401 || error.response?.status === 403) {
            throw new Error('Cobalt media tunnel denied access. Check the API key and Cobalt instance authentication.');
        }
        if (error.response?.status === 429) {
            throw new Error('The Cobalt media tunnel is rate-limited. Wait a little and try again.');
        }
        throw error;
    } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
    }
}

module.exports = {
    MAX_MEDIA_BYTES,
    isYoutubeUrl,
    buildCobaltRequest,
    cobaltErrorMessage,
    resolveDownloadUrl,
    withCobaltMedia
};
