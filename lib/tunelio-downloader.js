'use strict';

const axios = require('axios');

const API_URL = 'https://tunelio.dev/create';

function isYoutubeUrl(value) {
    let parsed;
    try { parsed = new URL(value); } catch { return false; }
    const host = parsed.hostname.toLowerCase();
    return ['http:', 'https:'].includes(parsed.protocol) &&
        (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com'));
}

function validateDownloadUrl(value) {
    if (typeof value !== 'string' || !value.trim()) throw new Error('Tunelio returned no download URL.');
    let parsed;
    try { parsed = new URL(value); } catch { throw new Error('Tunelio returned an invalid download URL.'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Tunelio returned an unsupported download URL protocol.');
    return parsed.toString();
}

function apiErrorMessage(error) {
    const status = error?.response?.status;
    const code = String(error?.response?.data?.error || error?.response?.data?.code || '').toLowerCase();
    if (status === 401) return 'Tunelio rejected the API key. Check TUNELIO_API_KEY in the hosting variables.';
    if (status === 402 || code.includes('insufficient_credits')) return 'Tunelio has no remaining download credits. Check your Tunelio dashboard balance.';
    if (status === 404) return 'This YouTube video was not found, is private, or is unavailable.';
    if (status === 429) return 'Tunelio rate limit reached. Wait and try again.';
    if (status === 503) return 'Tunelio is temporarily unable to process this YouTube video. Try again later.';
    return error?.response?.data?.message || error?.response?.data?.error ||
        `Could not contact Tunelio: ${error?.message || 'unknown error'}`;
}

async function createTunelioDownload(videoUrl, type, options = {}) {
    if (!['audio', 'video'].includes(type)) throw new Error(`Unsupported media type: ${type}`);
    if (!isYoutubeUrl(videoUrl)) throw new Error('A valid YouTube URL is required.');

    const apiKey = String(options.apiKey ?? process.env.TUNELIO_API_KEY ?? '').trim();
    if (!apiKey) {
        throw new Error('YouTube downloads need a Tunelio API key. Set TUNELIO_API_KEY in the hosting variables; no YouTube cookies are used.');
    }

    const httpClient = options.httpClient || axios;
    const quality = type === 'audio' ? 'mp3' : '720p';
    let response;
    try {
        response = await httpClient.get(options.apiUrl || API_URL, {
            params: { url: videoUrl, quality },
            timeout: options.timeout || 60000,
            headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${apiKey}`,
                'User-Agent': 'MUSHII-Bot/1.0'
            }
        });
    } catch (error) {
        throw new Error(apiErrorMessage(error), { cause: error });
    }

    const result = response?.data;
    if (!result || typeof result !== 'object') throw new Error('Tunelio returned an empty or invalid response.');
    if (result.status !== 'ok') throw new Error(result.message || result.error || 'Tunelio could not resolve this YouTube video.');

    const url = validateDownloadUrl(result.url);
    const filename = typeof result.filename === 'string' && result.filename.trim()
        ? result.filename.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 180)
        : (type === 'audio' ? 'mushii-audio.mp3' : 'mushii-video.mp4');

    return {
        url,
        filename,
        quality: result.quality || quality,
        mode: result.mode || (type === 'audio' ? 'audio' : 'video'),
        expires: Number.isFinite(Number(result.expires)) ? Number(result.expires) : null,
        fileSize: Number.isFinite(Number(result.file_size)) ? Number(result.file_size) : null
    };
}

module.exports = { API_URL, isYoutubeUrl, validateDownloadUrl, apiErrorMessage, createTunelioDownload };
