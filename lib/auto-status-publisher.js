'use strict';

const fs = require('fs');
const path = require('path');

const TIMEZONE = 'Africa/Kigali';
const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
const DEFAULT_VIDEO_CAPTION = 'Thank You, God, for the gift of a new day. May Your grace guide our steps and Your light lead the way. 🙏🌅';
const DEFAULTS = {
    timezone: TIMEZONE,
    videoTime: '06:00',
    textTime: '19:00',
    videoEnabled: false,
    textEnabled: false,
    texts: [],
    lastPosted: { video: null, text: null },
    lastTextIndex: -1,
};

function isValidTime(value) {
    return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function getKigaliClock(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return {
        date: values.year + '-' + values.month + '-' + values.day,
        time: values.hour + ':' + values.minute,
    };
}

function normalizeStatusJid(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    const match = trimmed.match(/^([^@]+)@(s\.whatsapp\.net|lid)$/);
    if (!match) return null;
    const user = match[1].split(':')[0];
    return user ? user + '@' + match[2] : null;
}

async function getStatusJidList(sock) {
    const candidates = new Set();
    const add = value => {
        const jid = normalizeStatusJid(value);
        if (jid) candidates.add(jid);
    };

    // Only use IDs supplied by Baileys' synced contacts events. Do not add
    // people merely encountered in groups or LID caches.
    const knownContacts = global.mushiiStatusContacts;
    if (knownContacts instanceof Set) {
        for (const jid of knownContacts) add(jid);
    } else if (Array.isArray(knownContacts)) {
        for (const jid of knownContacts) add(jid);
    }

    const selfPn = normalizeStatusJid(sock?.user?.id);
    const selfLid = normalizeStatusJid(sock?.user?.lid);
    const selfJids = new Set([selfPn, selfLid].filter(Boolean));
    const mapping = sock?.signalRepository?.lidMapping;
    const resolved = new Set();

    for (const jid of candidates) {
        if (selfJids.has(jid)) continue;
        let recipient = jid;

        // Current Status publishing rejects some mixed PN/LID recipient lists.
        // Prefer a known phone-number JID for each contact, while retaining its
        // LID only when Baileys has no cached PN mapping for that contact.
        if (jid.endsWith('@lid') && typeof mapping?.getPNForLID === 'function') {
            try {
                const pn = await mapping.getPNForLID(jid);
                recipient = normalizeStatusJid(pn) || recipient;
            } catch {
                // Keep the synced contact's LID when no PN mapping is available.
            }
        }

        if (recipient && !selfJids.has(recipient)) resolved.add(recipient);
    }

    // Add exactly one sender identity: PN where available, otherwise LID.
    const selfRecipient = selfPn || selfLid;
    if (selfRecipient) resolved.add(selfRecipient);

    if (resolved.size === 0) {
        throw new Error('MUSHII has not synced any WhatsApp contacts and could not identify its own account for Status recipients. Allow contact sync, then reconnect.');
    }

    return [...resolved];
}
async function sendStatusWithAcknowledgement(sock, content, recipientResolver = getStatusJidList, ackTimeoutMs = 20_000) {
    if (!sock || typeof sock.sendMessage !== 'function') {
        throw new Error('WhatsApp is not connected.');
    }
    const ws = sock.ws;
    if (!ws || typeof ws.on !== 'function') {
        throw new Error('Cannot verify WhatsApp Status delivery because the Baileys socket ACK stream is unavailable.');
    }

    const statusJidList = await recipientResolver(sock);
    if (!Array.isArray(statusJidList) || statusJidList.length === 0) {
        throw new Error('MUSHII has not synced any WhatsApp Status recipients yet. Reconnect WhatsApp and allow contact sync, then try again.');
    }

    const earlyAcks = new Map();
    const pendingAcks = new Map();
    const onAck = node => {
        const attrs = node?.attrs || {};
        if (attrs.from !== 'status@broadcast' || !attrs.id) return;
        const resolve = pendingAcks.get(attrs.id);
        if (resolve) {
            pendingAcks.delete(attrs.id);
            resolve(node);
            return;
        }
        // The ACK can arrive while sendMessage is still returning its message key.
        if (earlyAcks.size >= 20) earlyAcks.delete(earlyAcks.keys().next().value);
        earlyAcks.set(attrs.id, node);
    };

    ws.on('CB:ack,class:message', onAck);
    try {
        const outgoing = await sock.sendMessage('status@broadcast', content, {
            statusJidList,
            broadcast: true,
        });
        const messageId = outgoing?.key?.id;
        if (!messageId) {
            throw new Error('Baileys did not return a message ID for the Status post.');
        }

        let ack = earlyAcks.get(messageId);
        if (!ack) {
            ack = await new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                    pendingAcks.delete(messageId);
                    reject(new Error(`WhatsApp did not return a server acknowledgement for this Status within ${ackTimeoutMs / 1000} seconds. The post is not confirmed.`));
                }, ackTimeoutMs);
                pendingAcks.set(messageId, node => {
                    clearTimeout(timer);
                    resolve(node);
                });
            });
        }

        if (ack?.attrs?.error) {
            const code = String(ack.attrs.error);
            const pnCount = statusJidList.filter(jid => jid.endsWith('@s.whatsapp.net')).length;
            const lidCount = statusJidList.filter(jid => jid.endsWith('@lid')).length;
            const summary = 'Status recipients: ' + pnCount + ' PN, ' + lidCount + ' LID.';
            const detail = code === '479'
                ? 'WhatsApp rejected the Status with error 479 (smax-invalid). This is a Baileys status-addressing/LID issue, not a missing video file. ' + summary
                : 'WhatsApp rejected the Status with server error ' + code + '. ' + summary;
            throw new Error(detail);
        }

        return { messageId, recipientCount: statusJidList.length, acknowledged: true };
    } finally {
        pendingAcks.clear();
        if (typeof ws.off === 'function') ws.off('CB:ack,class:message', onAck);
        else if (typeof ws.removeListener === 'function') ws.removeListener('CB:ack,class:message', onAck);
    }
}

function createAutoStatusPublisher(options = {}) {
    const dataDir = options.dataDir || path.join(__dirname, '..', 'data');
    const mediaDir = path.join(dataDir, 'auto-status');
    const configFile = path.join(dataDir, 'auto-status-publisher.json');
    const videoFile = path.join(mediaDir, 'daily-video.mp4');
    const assetDir = options.assetDir || path.join(__dirname, '..', 'assets', 'auto-status');
    const fixedVideoFile = path.join(assetDir, 'daily-video.mp4');

    // A bundled fixed video takes priority over any runtime-saved replacement.
    // Adding this file to the project automatically enables the daily video post.
    function resolveVideoFile() {
        if (fs.existsSync(fixedVideoFile)) return fixedVideoFile;
        if (fs.existsSync(videoFile)) return videoFile;
        return null;
    }
    const setIntervalFn = options.setInterval || setInterval;
    const clearIntervalFn = options.clearInterval || clearInterval;
    const intervalMs = options.intervalMs || 15_000;
    const random = options.random || Math.random;
    const statusRecipientResolver = options.getStatusJidList || getStatusJidList;
    const statusAckTimeoutMs = options.statusAckTimeoutMs || 20_000;
    const log = options.log || (message => console.log('[AutoStatusPublisher] ' + message));

    let activeSocket = null;
    let timer = null;
    let running = false;
    const lastAttempts = { video: 0, text: 0 };

    function loadState() {
        let stored = {};
        try {
            stored = JSON.parse(fs.readFileSync(configFile, 'utf8'));
        } catch {
            stored = {};
        }

        // Migrate the previous default (18:00) to the requested daily morning time.
        // Explicit custom times other than the old default remain unchanged.
        const storedVideoTime = !stored.videoTime || stored.videoTime === '18:00'
            ? DEFAULTS.videoTime
            : stored.videoTime;

        return {
            ...DEFAULTS,
            ...stored,
            videoTime: storedVideoTime,
            // A fixed project asset auto-enables itself, even if a previous runtime
            // state file was created before the video was added.
            videoEnabled: fs.existsSync(fixedVideoFile) || Boolean(stored.videoEnabled),
            timezone: TIMEZONE,
            texts: Array.isArray(stored.texts)
                ? stored.texts.filter(value => typeof value === 'string' && value.trim()).slice(0, 100)
                : [],
            lastPosted: {
                ...DEFAULTS.lastPosted,
                ...(stored.lastPosted && typeof stored.lastPosted === 'object' ? stored.lastPosted : {}),
            },
            lastTextIndex: Number.isInteger(stored.lastTextIndex) ? stored.lastTextIndex : -1,
        };
    }

    function writeState(state) {
        fs.mkdirSync(dataDir, { recursive: true });
        const temporary = configFile + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n', 'utf8');
        fs.renameSync(temporary, configFile);
    }

    function getState() {
        const state = loadState();
        return {
            ...state,
            texts: [...state.texts],
            lastPosted: { ...state.lastPosted },
            videoReady: Boolean(resolveVideoFile()),
            videoSource: resolveVideoFile() ? (resolveVideoFile() === fixedVideoFile ? 'fixed asset' : 'saved data file') : null,
        };
    }

    function updateState(mutator) {
        const state = loadState();
        mutator(state);
        writeState(state);
        return getState();
    }

    function saveVideo(buffer) {
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
            throw new Error('The received video is empty.');
        }
        if (buffer.length > MAX_VIDEO_BYTES) {
            throw new Error('Video is too large. Please use a video under 64 MB.');
        }

        fs.mkdirSync(mediaDir, { recursive: true });
        const temporary = videoFile + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, buffer);
        fs.renameSync(temporary, videoFile);
        updateState(state => { state.videoEnabled = true; });
        return { bytes: buffer.length, path: videoFile };
    }

    function removeVideo() {
        try { fs.unlinkSync(videoFile); } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
        updateState(state => { state.videoEnabled = false; });
    }

    function addText(value) {
        const message = String(value || '').trim();
        if (!message) throw new Error('Please include the text to add.');
        if (message.length > 500) throw new Error('Each status text must be 500 characters or fewer.');

        return updateState(state => {
            if (state.texts.length >= 100) throw new Error('The text rotation is full (100 messages).');
            state.texts.push(message);
            state.textEnabled = true;
        });
    }

    function clearTexts() {
        updateState(state => {
            state.texts = [];
            state.textEnabled = false;
            state.lastTextIndex = -1;
        });
    }

    function setEnabled(kind, enabled) {
        if (kind !== 'video' && kind !== 'text') throw new Error('Unknown status type.');
        const state = loadState();
        if (enabled && kind === 'video' && !resolveVideoFile()) {
            throw new Error('Add assets/auto-status/daily-video.mp4 to the project, or save a video with .autopost video.');
        }
        if (!enabled && kind === 'video' && fs.existsSync(fixedVideoFile)) {
            throw new Error('The fixed project video auto-posts whenever assets/auto-status/daily-video.mp4 exists. Remove that file from the project to disable it.');
        }
        if (enabled && kind === 'text' && state.texts.length === 0) {
            throw new Error('Add at least one text first with .autopost text add <message>.');
        }
        state[kind + 'Enabled'] = Boolean(enabled);
        writeState(state);
        return getState();
    }

    function setTime(kind, value) {
        if (kind !== 'video' && kind !== 'text') throw new Error('Choose video or text.');
        if (!isValidTime(value)) throw new Error('Use 24-hour time in HH:MM format, for example 18:00.');
        const state = loadState();
        state[kind + 'Time'] = value;
        writeState(state);
        return getState();
    }

    async function postNow(kind, sock) {
        if (!sock || typeof sock.sendMessage !== 'function') throw new Error('WhatsApp is not connected.');
        const state = loadState();

        if (kind === 'video') {
            const sourceFile = resolveVideoFile();
            if (!sourceFile) throw new Error('No daily video found. Add assets/auto-status/daily-video.mp4 to the project.');
            const delivery = await sendStatusWithAcknowledgement(sock, {
                video: { url: sourceFile },
                mimetype: 'video/mp4',
                caption: DEFAULT_VIDEO_CAPTION,
            }, statusRecipientResolver, statusAckTimeoutMs);
            return { kind: 'video', ...delivery };
        }

        if (kind === 'text') {
            if (state.texts.length === 0) throw new Error('No text messages saved. Add one with .autopost text add <message>.');
            let index = Math.floor(random() * state.texts.length);
            if (state.texts.length > 1 && index === state.lastTextIndex) {
                index = (index + 1) % state.texts.length;
            }
            const delivery = await sendStatusWithAcknowledgement(sock, {
                text: state.texts[index],
            }, statusRecipientResolver);
            return { kind: 'text', index, ...delivery };
        }

        throw new Error('Choose video or text.');
    }

    async function tick(now = new Date()) {
        if (running || !activeSocket) return [];
        running = true;
        const posted = [];
        try {
            const clock = getKigaliClock(now);
            let state = loadState();

            if (state.videoEnabled && state.lastPosted.video !== clock.date
                && clock.time >= state.videoTime && resolveVideoFile()
                && Date.now() - lastAttempts.video >= 5 * 60 * 1000) {
                lastAttempts.video = Date.now();
                try {
                    await postNow('video', activeSocket);
                    state = loadState();
                    state.lastPosted.video = clock.date;
                    writeState(state);
                    posted.push('video');
                    log('Daily video status posted.');
                } catch (error) {
                    log('Video status failed; it will retry after five minutes: ' + (error.message || 'unknown error'));
                }
            }

            state = loadState();
            if (state.textEnabled && state.texts.length > 0
                && state.lastPosted.text !== clock.date
                && clock.time >= state.textTime
                && Date.now() - lastAttempts.text >= 5 * 60 * 1000) {
                lastAttempts.text = Date.now();
                try {
                    const result = await postNow('text', activeSocket);
                    state = loadState();
                    state.lastPosted.text = clock.date;
                    state.lastTextIndex = result.index;
                    writeState(state);
                    posted.push('text');
                    log('Daily text status posted.');
                } catch (error) {
                    log('Text status failed; it will retry after five minutes: ' + (error.message || 'unknown error'));
                }
            }
        } finally {
            running = false;
        }
        return posted;
    }

    function attach(sock) {
        if (!sock || typeof sock.sendMessage !== 'function') return;
        activeSocket = sock;
        if (!timer) {
            timer = setIntervalFn(() => {
                tick().catch(error => log('Scheduler tick failed: ' + (error.message || 'unknown error')));
            }, intervalMs);
            if (timer && typeof timer.unref === 'function') timer.unref();
        }
    }

    function detach(sock) {
        if (activeSocket === sock) activeSocket = null;
    }

    function stop() {
        if (timer) clearIntervalFn(timer);
        timer = null;
        activeSocket = null;
    }

    return {
        getState,
        saveVideo,
        removeVideo,
        addText,
        clearTexts,
        setEnabled,
        setTime,
        postNow,
        tick,
        attach,
        detach,
        stop,
        videoFile,
        fixedVideoFile,
    };
}

const publisher = createAutoStatusPublisher();

module.exports = {
    ...publisher,
    createAutoStatusPublisher,
    getKigaliClock,
    isValidTime,
    TIMEZONE,
    DEFAULT_VIDEO_CAPTION,
    getStatusJidList,
    sendStatusWithAcknowledgement,
    normalizeStatusJid,
    MAX_VIDEO_BYTES,
};
