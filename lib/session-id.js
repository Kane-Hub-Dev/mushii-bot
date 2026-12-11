'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SESSION_PREFIX = 'MUSHII~';
const MAX_COMPRESSED_BYTES = 10 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 40 * 1024 * 1024;
const MAX_FILES = 5000;
const SAFE_FILE_NAME = /^[A-Za-z0-9_-]{1,160}\.json$/;

function collectAuthFiles(sessionDir) {
    if (!fs.existsSync(sessionDir)) {
        throw new Error('WhatsApp auth directory does not exist.');
    }

    const files = fs.readdirSync(sessionDir, { withFileTypes: true })
        .filter(entry => entry.isFile() && SAFE_FILE_NAME.test(entry.name))
        .map(entry => ({
            name: entry.name,
            data: fs.readFileSync(path.join(sessionDir, entry.name)).toString('base64')
        }));

    if (!files.some(file => file.name === 'creds.json')) {
        throw new Error('WhatsApp credentials are not ready yet.');
    }
    if (files.length > MAX_FILES) {
        throw new Error('The WhatsApp session contains too many files.');
    }

    return files;
}

function createSessionId(sessionDir) {
    const payload = {
        format: 'MUSHII_SESSION',
        version: 1,
        createdAt: new Date().toISOString(),
        files: collectAuthFiles(sessionDir)
    };
    const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(payload)), { level: 9 });
    if (compressed.length > MAX_COMPRESSED_BYTES) {
        throw new Error('The WhatsApp session is too large to export safely.');
    }
    return SESSION_PREFIX + compressed.toString('base64url');
}

function decodeSessionId(sessionId) {
    if (typeof sessionId !== 'string' || !sessionId.startsWith(SESSION_PREFIX)) {
        throw new Error('Invalid MUSHII Session ID prefix.');
    }

    const encoded = sessionId.slice(SESSION_PREFIX.length);
    if (!encoded || encoded.length > Math.ceil(MAX_COMPRESSED_BYTES * 4 / 3)) {
        throw new Error('Invalid MUSHII Session ID length.');
    }

    let payload;
    try {
        if (!/^[A-Za-z0-9_-]+$/.test(encoded)) {
            throw new Error('Session archive encoding is invalid.');
        }
        const compressed = Buffer.from(encoded, 'base64url');
        if (!compressed.length || compressed.length > MAX_COMPRESSED_BYTES) {
            throw new Error('Session archive size is invalid.');
        }
        const expanded = zlib.gunzipSync(compressed, { maxOutputLength: MAX_EXPANDED_BYTES });
        payload = JSON.parse(expanded.toString('utf8'));
    } catch (error) {
        throw new Error('Could not read MUSHII Session ID: ' + error.message);
    }

    if (!payload || payload.format !== 'MUSHII_SESSION' || payload.version !== 1
        || !Array.isArray(payload.files) || payload.files.length === 0
        || payload.files.length > MAX_FILES) {
        throw new Error('Unsupported or incomplete MUSHII Session ID.');
    }

    const names = new Set();
    let totalBytes = 0;
    const files = [];
    for (const entry of payload.files) {
        if (!entry || typeof entry.name !== 'string' || !SAFE_FILE_NAME.test(entry.name)
            || entry.name.includes('..') || typeof entry.data !== 'string'
            || names.has(entry.name)) {
            throw new Error('Session archive contains an invalid file entry.');
        }
        names.add(entry.name);
        const data = Buffer.from(entry.data, 'base64');
        if (!entry.data || data.toString('base64') !== entry.data) {
            throw new Error('Session archive contains invalid file data.');
        }
        totalBytes += data.length;
        if (totalBytes > MAX_EXPANDED_BYTES) {
            throw new Error('Session archive expands beyond the allowed size.');
        }
        try {
            JSON.parse(data.toString('utf8'));
        } catch {
            throw new Error('Session archive contains invalid JSON auth data.');
        }
        files.push({ name: entry.name, data });
    }

    const credsFile = files.find(file => file.name === 'creds.json');
    if (!credsFile) throw new Error('Session archive is missing creds.json.');
    try {
        const creds = JSON.parse(credsFile.data.toString('utf8'));
        if (!creds || typeof creds !== 'object' || Array.isArray(creds)) {
            throw new Error('Invalid credentials object.');
        }
    } catch {
        throw new Error('Session archive contains invalid credentials.');
    }

    return files;
}

function restoreSessionId(sessionId, sessionDir) {
    const credsPath = path.join(sessionDir, 'creds.json');
    if (fs.existsSync(credsPath)) {
        return { restored: false, reason: 'existing-session' };
    }

    const files = decodeSessionId(sessionId);
    if (fs.existsSync(sessionDir) && fs.readdirSync(sessionDir).length > 0) {
        return { restored: false, reason: 'existing-auth-files' };
    }
    fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });

    const written = [];
    try {
        for (const file of files) {
            const destination = path.join(sessionDir, file.name);
            fs.writeFileSync(destination, file.data, { mode: 0o600, flag: 'wx' });
            written.push(destination);
        }
    } catch (error) {
        for (const destination of written) {
            try { fs.unlinkSync(destination); } catch { /* preserve the original write error */ }
        }
        throw error;
    }

    return { restored: true, fileCount: files.length };
}

module.exports = {
    SESSION_PREFIX,
    createSessionId,
    decodeSessionId,
    restoreSessionId
};
