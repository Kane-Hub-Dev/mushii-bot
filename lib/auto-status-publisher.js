'use strict';

const fs = require('fs');
const path = require('path');
const { normalizePhoneNumber } = require('./vcard-contacts');
const { generateDailyActionPoster, QUOTES, getDailyQuote } = require('./daily-action-poster');

const TIMEZONE = 'Africa/Kigali';
const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
const MAX_VCARD_BYTES = 3 * 1024 * 1024;
const MAX_IMPORTED_CONTACTS = 15_000;
const DEFAULT_VIDEO_CAPTION = 'Thank You, God, for the gift of a new day. May Your grace guide our steps and Your light lead the way. 🙏🌅';
const LEGACY_DEFAULT_TEXTS = Object.freeze([
    'As this day comes to an end, be thankful for the good moments and the lessons. Good night. 🌙',
    'Small steps still move you forward. Keep going, even when progress feels slow. 🌱',
    'Leave today’s worries behind. Tomorrow is a fresh opportunity to begin again. ✨',
    'May your night be calm, your heart be grateful, and your dreams be filled with hope. 🙏',
    'You did what you could today. Rest well and give tomorrow a fresh start. 🌙',
    'Stay consistent. Every day is another chance to become better than yesterday. 💪',
    'Thank You, God, for today’s blessings. Grant us peace tonight and strength for tomorrow. 🙏',
]);
const DEFAULT_TEXTS = Object.freeze([]);
const DEFAULTS = {
    timezone: TIMEZONE,
    videoTime: '06:00',
    imageTime: '07:00',
    textTime: '11:00',
    videoEnabled: false,
    imageEnabled: false,
    textEnabled: false,
    texts: [...DEFAULT_TEXTS],
    textDefaultsInstalled: true,
    lastPosted: { video: null, image: null, text: null },
    lastTextIndex: -1,
    lastManualQuoteIndex: null,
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

async function getStatusJidList(sock, options = {}) {
    const candidates = new Set();
    const add = value => {
        const jid = normalizeStatusJid(value);
        if (jid) candidates.add(jid);
    };

    // Only use contacts supplied by WhatsApp contact/history sync. Group
    // participants and historical message caches are not audience members.
    const knownContacts = global.mushiiStatusContacts;
    const syncedJids = new Set();
    if (knownContacts instanceof Set || Array.isArray(knownContacts)) {
        for (const value of knownContacts) {
            const jid = normalizeStatusJid(value);
            if (jid) {
                candidates.add(jid);
                syncedJids.add(jid);
            }
        }
    }

    // Numbers imported from a private VCF are stored in E.164 format. They
    // enter the audience only after Baileys can resolve them to a WhatsApp JID.
    const importedContacts = global.mushiiImportedStatusContacts;
    const importedJids = new Set();
    if (importedContacts instanceof Set) {
        for (const number of importedContacts) {
            const digits = String(number).replace(/\D/g, '');
            if (digits.length >= 7 && digits.length <= 15) {
                const jid = normalizeStatusJid(digits + '@s.whatsapp.net');
                if (jid) {
                    candidates.add(jid);
                    importedJids.add(jid);
                }
            }
        }
    }
    const syncedContactsCount = knownContacts instanceof Set
        ? knownContacts.size
        : Array.isArray(knownContacts) ? knownContacts.length : 0;

    const accountId = normalizeStatusJid(sock?.user?.id);
    const selfLid = normalizeStatusJid(sock?.user?.lid)
        || (accountId?.endsWith('@lid') ? accountId : null);
    const selfPn = accountId?.endsWith('@s.whatsapp.net') ? accountId : null;
    const useLidAddressing = Boolean(selfLid);
    const mapping = sock?.signalRepository?.lidMapping;

    // MUSHII persists Baileys-verified LID -> phone mappings across reconnects.
    // Build a reverse index once so server-imported VCF numbers can resolve
    // even before a fresh contacts.update event repopulates the live helper.
    const cachedPhoneToLid = new Map();
    if (global.lidPhoneCache instanceof Map) {
        for (const [lidValue, phoneValue] of global.lidPhoneCache) {
            const lidText = String(lidValue || '');
            const lidJid = normalizeStatusJid(lidText.includes('@') ? lidText : lidText + '@lid');
            const phoneDigits = String(phoneValue || '').replace(/\D/g, '');
            if (lidJid && phoneDigits.length >= 7 && phoneDigits.length <= 15
                && !cachedPhoneToLid.has(phoneDigits)) {
                cachedPhoneToLid.set(phoneDigits, lidJid);
            }
        }
    }

    // Index the persisted LID -> PN map once. Do not scan the entire map for
    // every one of the 11k imported numbers.
    const lidByPhoneJid = new Map();
    if (global.lidJidMap instanceof Map) {
        for (const [lidValue, phoneValue] of global.lidJidMap) {
            const lidText = String(lidValue || '');
            const lidJid = normalizeStatusJid(lidText.includes('@') ? lidText : lidText + '@lid');
            const phoneText = String(phoneValue || '');
            const phoneDigits = phoneText.replace(/\D/g, '');
            const phoneJid = normalizeStatusJid(
                phoneText.includes('@') ? phoneText : (phoneDigits + '@s.whatsapp.net')
            );
            if (lidJid && phoneJid?.endsWith('@s.whatsapp.net') && !lidByPhoneJid.has(phoneJid)) {
                lidByPhoneJid.set(phoneJid, lidJid);
            }
        }
    }
    for (const [phoneDigits, lidJid] of cachedPhoneToLid) {
        const phoneJid = phoneDigits + '@s.whatsapp.net';
        if (!lidByPhoneJid.has(phoneJid)) lidByPhoneJid.set(phoneJid, lidJid);
    }
    const allowLiveLookup = options.allowLiveLookup !== false;

    const resolved = new Set();
    let unresolvedContacts = 0;
    let importedReady = 0;
    let importedUnresolved = 0;

    for (const jid of candidates) {
        if (jid === selfLid || jid === selfPn) continue;
        let recipient = null;

        if (useLidAddressing) {
            // Baileys 7 uses LID addressing for migrated sessions. Resolve
            // PN -> LID; do not reverse a valid LID into a phone JID.
            if (jid.endsWith('@lid')) {
                recipient = jid;
            } else {
                recipient = lidByPhoneJid.get(jid) || null;

                // Live Baileys lookups are restricted to the small WhatsApp-
                // synced contact set. VCF-only contacts use verified mappings
                // already cached during sync/verification, avoiding 11k serial
                // database lookups during Status posting or command preview.
                if (!recipient && allowLiveLookup && syncedJids.has(jid)
                    && typeof mapping?.getLIDForPN === 'function') {
                    try {
                        recipient = normalizeStatusJid(await mapping.getLIDForPN(jid));
                        if (recipient) {
                            lidByPhoneJid.set(jid, recipient);
                            const phoneDigits = jid.slice(0, jid.indexOf('@'));
                            if (!(global.lidPhoneCache instanceof Map)) global.lidPhoneCache = new Map();
                            global.lidPhoneCache.set(recipient, phoneDigits);
                            global.lidPhoneCache.set(recipient.split('@')[0], phoneDigits);
                        }
                    } catch {
                        recipient = null;
                    }
                }
            }
        } else {
            // Legacy/non-LID session: keep PN addresses and use a cached PN
            // only when an LID contact is already mapped.
            if (jid.endsWith('@s.whatsapp.net')) {
                recipient = jid;
            } else if (typeof mapping?.getPNForLID === 'function') {
                try {
                    recipient = normalizeStatusJid(await mapping.getPNForLID(jid));
                } catch {
                    recipient = null;
                }
            }
        }

        if (!recipient) {
            unresolvedContacts++;
            if (importedJids.has(jid)) importedUnresolved++;
            continue;
        }
        if (importedJids.has(jid)) importedReady++;
        resolved.add(recipient);
    }

    // Keep the audience in one addressing namespace. A LID-migrated account
    // must not mix PN and LID recipients in the same Status stanza.
    const selfRecipient = useLidAddressing ? selfLid : selfPn;
    if (selfRecipient) resolved.add(selfRecipient);
    const selfIncluded = Boolean(selfRecipient && resolved.has(selfRecipient));
    global.mushiiStatusUnresolvedContacts = unresolvedContacts;
    global.mushiiStatusAudienceStats = {
        importedTotal: importedJids.size,
        importedReady,
        importedUnresolved,
        syncedContacts: syncedContactsCount,
        audienceRecipients: Math.max(0, resolved.size - (selfIncluded ? 1 : 0)),
        selfIncluded,
        addressingMode: useLidAddressing ? 'LID' : 'phone',
        lookupMode: allowLiveLookup ? 'cached+synced-live' : 'cached-only',
    };

    if (resolved.size === 0) {
        throw new Error('MUSHII could not resolve a valid WhatsApp Status audience. Sync contacts and LID mappings, then retry.');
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

        rememberOwnStatusPost(messageId, content);
        return { messageId, recipientCount: statusJidList.length, acknowledged: true };
    } finally {
        pendingAcks.clear();
        if (typeof ws.off === 'function') ws.off('CB:ack,class:message', onAck);
        else if (typeof ws.removeListener === 'function') ws.removeListener('CB:ack,class:message', onAck);
    }
}


// Track read receipts for statuses posted by this socket. WhatsApp sends one
// message-receipt.update per viewer; a successful send ACK is not a view receipt.
function rememberOwnStatusPost(messageId, content) {
    if (!messageId) return;
    if (!(global.mushiiOwnStatusPosts instanceof Map)) global.mushiiOwnStatusPosts = new Map();
    const now = Date.now();
    for (const [id, post] of global.mushiiOwnStatusPosts) {
        if (!post || now - post.sentAt > 24 * 60 * 60 * 1000) global.mushiiOwnStatusPosts.delete(id);
    }
    global.mushiiOwnStatusPosts.set(messageId, {
        kind: content?.video ? 'video' : content?.image ? 'image' : 'text',
        sentAt: now,
        viewers: new Set(),
    });
    while (global.mushiiOwnStatusPosts.size > 30) {
        global.mushiiOwnStatusPosts.delete(global.mushiiOwnStatusPosts.keys().next().value);
    }
}

function recordStatusViewReceipt(key, receipt) {
    if (key?.remoteJid !== 'status@broadcast' || !key?.id) return false;
    const posts = global.mushiiOwnStatusPosts;
    const post = posts instanceof Map ? posts.get(key.id) : null;
    if (!post || !receipt?.readTimestamp || !receipt?.userJid) return false;
    const viewer = normalizeStatusJid(receipt.userJid);
    if (!viewer || post.viewers.has(viewer)) return false;
    post.viewers.add(viewer);
    post.lastViewedAt = Number(receipt.readTimestamp) || Date.now();
    return true;
}

function getStatusViewStats() {
    const posts = global.mushiiOwnStatusPosts;
    if (!(posts instanceof Map) || posts.size === 0) return null;
    const latest = [...posts.values()].sort((a, b) => b.sentAt - a.sentAt)[0];
    return {
        kind: latest.kind,
        sentAt: latest.sentAt,
        viewerCount: latest.viewers instanceof Set ? latest.viewers.size : 0,
    };
}

function createAutoStatusPublisher(options = {}) {
    const dataDir = options.dataDir || path.join(__dirname, '..', 'data');
    const mediaDir = path.join(dataDir, 'auto-status');
    const configFile = path.join(dataDir, 'auto-status-publisher.json');
    const contactsFile = path.join(dataDir, 'auto-status-contacts.json');
    const videoFile = path.join(mediaDir, 'daily-video.mp4');
    const assetDir = options.assetDir || path.join(__dirname, '..', 'assets', 'auto-status');
    const fixedVideoFile = path.join(assetDir, 'daily-video.mp4');

    function loadImportedContacts() {
        let stored = [];
        try {
            const parsed = JSON.parse(fs.readFileSync(contactsFile, 'utf8'));
            if (Array.isArray(parsed)) stored = parsed;
        } catch {}
        const contacts = new Set();
        for (const value of stored) {
            const number = normalizePhoneNumber(value);
            if (number) contacts.add(number);
            if (contacts.size >= MAX_IMPORTED_CONTACTS) break;
        }
        global.mushiiImportedStatusContacts = contacts;
        return contacts;
    }

    const importedContacts = loadImportedContacts();

    function saveImportedContacts() {
        fs.mkdirSync(dataDir, { recursive: true });
        const temporary = contactsFile + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, JSON.stringify([...importedContacts], null, 2) + '\n', 'utf8');
        fs.renameSync(temporary, contactsFile);
    }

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
    const actionPoster = options.generateActionPoster || generateDailyActionPoster;
    const log = options.log || (message => console.log('[AutoStatusPublisher] ' + message));

    let activeSocket = null;
    let timer = null;
    let running = false;
    const lastAttempts = { video: 0, image: 0 };

    function loadState() {
        let stored = {};
        try {
            stored = JSON.parse(fs.readFileSync(configFile, 'utf8'));
        } catch {
            stored = {};
        }

        // Migrate the previous default posting times to the current schedule.
        // Explicit custom times other than the old defaults remain unchanged.
        const storedVideoTime = !stored.videoTime || stored.videoTime === '18:00'
            ? DEFAULTS.videoTime
            : stored.videoTime;
        const storedTextTime = !stored.textTime || stored.textTime === '19:00' || stored.textTime === '23:00'
            ? DEFAULTS.textTime
            : stored.textTime;
        const firstImageSchedule = stored.imageTime === undefined && stored.imageEnabled === undefined;
        const storedImageTime = !stored.imageTime || !isValidTime(stored.imageTime)
            ? DEFAULTS.imageTime
            : stored.imageTime;
        const storedTexts = Array.isArray(stored.texts)
            ? stored.texts.filter(value => typeof value === 'string' && value.trim()).slice(0, 100)
            : [];
        const hasLegacyDefaultTexts = storedTexts.length === LEGACY_DEFAULT_TEXTS.length
            && storedTexts.every((value, index) => value === LEGACY_DEFAULT_TEXTS[index]);
        const hasLegacyActionTexts = storedTexts.length === 7
            && storedTexts[0].startsWith('╭━━━ ✦ TODAY’S ACTION')
            && storedTexts[1].startsWith('╭━━━ ⚡ DAILY STANDARD')
            && storedTexts[2].startsWith('╭━━━ 🎯 TODAY’S MISSION')
            && storedTexts[6].startsWith('╭━━━ 🧭 SERIOUS MAN STANDARD');
        const installDefaultTexts = (stored.textDefaultsInstalled !== true && storedTexts.length === 0)
            || hasLegacyDefaultTexts
            || hasLegacyActionTexts
            || (storedTexts.length === 0 && ['19:00', '23:00'].includes(stored.textTime));

        const state = {
            ...DEFAULTS,
            ...stored,
            videoTime: storedVideoTime,
            textTime: storedTextTime,
            imageTime: storedImageTime,
            // Scheduled quote-image publishing is retired; daily automation is video-only.
            // Manual quote previews remain available through the explicit test command.
            imageEnabled: false,
            // The former 11:00 text publisher is retired; keep old saved texts untouched
            // for data compatibility, but never publish them automatically.
            textEnabled: false,
            textDefaultsInstalled: true,
            // A fixed project asset auto-enables itself, even if a previous runtime
            // state file was created before the video was added.
            videoEnabled: fs.existsSync(fixedVideoFile) || Boolean(stored.videoEnabled),
            timezone: TIMEZONE,
            texts: installDefaultTexts ? [...DEFAULT_TEXTS] : storedTexts,
            lastPosted: {
                ...DEFAULTS.lastPosted,
                ...(stored.lastPosted && typeof stored.lastPosted === 'object' ? stored.lastPosted : {}),
            },
            lastTextIndex: Number.isInteger(stored.lastTextIndex) ? stored.lastTextIndex : -1,
            lastManualQuoteIndex: Number.isInteger(stored.lastManualQuoteIndex) ? stored.lastManualQuoteIndex : null,
        };
        // On the first upgrade, mark today as already handled so a deployment
        // after 07:00 does not unexpectedly publish the first poster late in the day.
        // The normal daily schedule starts at 07:00 on the next Kigali day.
        if (firstImageSchedule && !state.lastPosted.image && getKigaliClock().time > state.imageTime) {
            state.lastPosted.image = getKigaliClock().date;
            writeState(state);
        }
        return state;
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
            imageReady: true,
            videoReady: Boolean(resolveVideoFile()),
            videoSource: resolveVideoFile() ? (resolveVideoFile() === fixedVideoFile ? 'fixed asset' : 'saved data file') : null,
            importedContacts: importedContacts.size,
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

    function previewContacts(numbers) {
        if (!Array.isArray(numbers)) throw new Error('VCF contacts must be provided as a list.');
        const normalizedNumbers = new Set();
        let skipped = 0;
        for (const value of numbers) {
            const normalized = normalizePhoneNumber(value);
            if (!normalized) {
                skipped++;
                continue;
            }
            normalizedNumbers.add(normalized);
        }

        let added = 0;
        for (const number of normalizedNumbers) {
            if (!importedContacts.has(number)) added++;
        }
        const total = importedContacts.size;
        const projectedTotal = total + added;
        return {
            valid: normalizedNumbers.size,
            added,
            total,
            projectedTotal,
            skipped,
            limit: MAX_IMPORTED_CONTACTS,
            exceedsLimit: projectedTotal > MAX_IMPORTED_CONTACTS,
        };
    }

    function importContacts(numbers) {
        const preview = previewContacts(numbers);
        if (preview.exceedsLimit) {
            throw new Error(
                'Import would exceed the ' + MAX_IMPORTED_CONTACTS + '-number safety limit. ' +
                'Already stored: ' + preview.total + '; new unique numbers: ' + preview.added + '; ' +
                'projected total: ' + preview.projectedTotal + '. Nothing was imported. ' +
                'Run .autopost contacts preview-server to inspect the VCF first.'
            );
        }

        const normalizedNumbers = new Set();
        for (const value of numbers) {
            const normalized = normalizePhoneNumber(value);
            if (normalized) normalizedNumbers.add(normalized);
        }
        for (const number of normalizedNumbers) importedContacts.add(number);
        saveImportedContacts();
        return { added: preview.added, total: importedContacts.size, skipped: preview.skipped };
    }

    function clearImportedContacts() {
        importedContacts.clear();
        saveImportedContacts();
        return { total: 0 };
    }

    function addText(value) {
        const message = String(value || '').trim();
        if (!message) throw new Error('Please include the text to add.');
        if (message.length > 500) throw new Error('Each status text must be 500 characters or fewer.');

        return updateState(state => {
            if (state.texts.length >= 100) throw new Error('The text rotation is full (100 messages).');
            state.texts.push(message);
            state.textEnabled = true;
            state.textDefaultsInstalled = true;
        });
    }

    function clearTexts() {
        updateState(state => {
            state.texts = [];
            state.textEnabled = false;
            state.textDefaultsInstalled = true;
            state.lastTextIndex = -1;
        });
    }

    function setEnabled(kind, enabled) {
        if (kind !== 'video' && kind !== 'image') throw new Error('Choose video or image. The 11:00 text post has been retired.');
        const state = loadState();
        if (enabled && kind === 'video' && !resolveVideoFile()) {
            throw new Error('Add assets/auto-status/daily-video.mp4 to the project, or save a video with .autopost video.');
        }
        if (!enabled && kind === 'video' && fs.existsSync(fixedVideoFile)) {
            throw new Error('The fixed project video auto-posts whenever assets/auto-status/daily-video.mp4 exists. Remove that file from the project to disable it.');
        }
        state[kind + 'Enabled'] = Boolean(enabled);
        writeState(state);
        return getState();
    }

    function setTime(kind, value) {
        if (kind !== 'video' && kind !== 'image') throw new Error('Choose video or image.');
        if (!isValidTime(value)) throw new Error('Use 24-hour time in HH:MM format, for example 18:00.');
        const state = loadState();
        state[kind + 'Time'] = value;
        writeState(state);
        return getState();
    }

    async function postNow(kind, sock, postingDate = getKigaliClock().date, options = {}) {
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

        if (kind === 'image') {
            const manualTest = options.freshQuote === true;
            let quoteIndex = null;
            let posterPath;
            let posterOptions = {};

            if (manualTest) {
                // Manual previews get a persistent next quote, never today's scheduled quote.
                const scheduledIndex = getDailyQuote(postingDate).dayNumber - 1;
                const previousIndex = Number.isInteger(state.lastManualQuoteIndex)
                    ? state.lastManualQuoteIndex
                    : scheduledIndex;
                quoteIndex = (previousIndex + 1) % QUOTES.length;
                if (quoteIndex === scheduledIndex) quoteIndex = (quoteIndex + 1) % QUOTES.length;
                state.lastManualQuoteIndex = quoteIndex;
                writeState(state);

                // A unique path prevents a test image from reusing or replacing the scheduled daily image.
                posterPath = path.join(
                    mediaDir,
                    'daily-quote-test-' + postingDate + '-' + quoteIndex + '-' + Date.now() + '.png'
                );
                posterOptions = { quoteIndex };
            } else {
                posterPath = path.join(mediaDir, 'daily-quote-' + postingDate + '.png');
            }

            const generated = await actionPoster(postingDate, posterPath, posterOptions);
            const imagePath = generated?.path || posterPath;
            if (!fs.existsSync(imagePath)) {
                if (Buffer.isBuffer(generated?.buffer)) {
                    fs.mkdirSync(mediaDir, { recursive: true });
                    fs.writeFileSync(imagePath, generated.buffer);
                } else {
                    throw new Error('The daily quote poster was not generated.');
                }
            }
            const delivery = await sendStatusWithAcknowledgement(sock, {
                image: { url: imagePath },
                mimetype: 'image/png',
            }, statusRecipientResolver, statusAckTimeoutMs);
            return {
                kind: 'image',
                date: postingDate,
                headline: generated?.headline || null,
                quoteIndex: Number.isInteger(generated?.quoteIndex) ? generated.quoteIndex : quoteIndex,
                manualTest,
                ...delivery
            };
        }

        if (kind === 'text') throw new Error('The 11:00 text status has been retired. MUSHII now publishes a designed image at 07:00.');
        throw new Error('Choose video or image.');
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
            if (state.imageEnabled && state.lastPosted.image !== clock.date
                && clock.time >= state.imageTime
                && Date.now() - lastAttempts.image >= 5 * 60 * 1000) {
                lastAttempts.image = Date.now();
                try {
                    await postNow('image', activeSocket, clock.date);
                    state = loadState();
                    state.lastPosted.image = clock.date;
                    writeState(state);
                    posted.push('image');
                    log('Daily MUSHII quote image status posted.');
                } catch (error) {
                    log('Daily quote image failed; it will retry after five minutes: ' + (error.message || 'unknown error'));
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
        importContacts,
        previewContacts,
        clearImportedContacts,
        clearTexts,
        setEnabled,
        setTime,
        postNow,
        recordStatusViewReceipt,
        getStatusViewStats,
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
    recordStatusViewReceipt,
    getStatusViewStats,
    MAX_VIDEO_BYTES,
    MAX_VCARD_BYTES,
    MAX_IMPORTED_CONTACTS,
};
