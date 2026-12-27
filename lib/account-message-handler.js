'use strict';

const { isDuplicateMessage, rememberMessageIfContent } = require('./message-gate');

const ALLOWED_JID_SUFFIXES = ['@s.whatsapp.net', '@lid', '@c.us', '@g.us'];
const DEFAULT_STALE_WINDOW_MS = 5 * 60 * 1000;
const MAX_SEEN_MESSAGES = 5000;

function isAccountChatJid(jid) {
    return typeof jid === 'string' && ALLOWED_JID_SUFFIXES.some(suffix => jid.endsWith(suffix));
}

function timestampMs(value) {
    if (value && typeof value.toNumber === 'function') value = value.toNumber();
    const seconds = Number(value || 0);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0;
}

function createAccountMessageHandler({ handleMessages, onError = () => {}, now = Date.now, staleWindowMs = DEFAULT_STALE_WINDOW_MS } = {}) {
    if (typeof handleMessages !== 'function') throw new TypeError('A message handler callback is required.');
    if (typeof now !== 'function') throw new TypeError('A clock callback is required.');
    const seenIds = new Set();

    return async function handleAccountUpsert(sock, update = {}) {
        if (!Array.isArray(update.messages) || update.messages.length === 0) return 0;
        let processed = 0;
        for (const message of update.messages) {
            const key = message?.key || {};
            const remoteJid = key.remoteJid || '';
            if (!message?.message || !key.id || !isAccountChatJid(remoteJid)) continue;
            if (message.statusKind || remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')
                || remoteJid.endsWith('@broadcast')) continue;

            const sentAt = timestampMs(message.messageTimestamp);
            if (sentAt && now() - sentAt > staleWindowMs) continue;
            if (isDuplicateMessage(message, seenIds)) continue;
            if (!rememberMessageIfContent(message, seenIds)) continue;

            try {
                await handleMessages(sock, message);
                processed++;
            } catch (error) {
                try { onError(error); } catch { /* error reporting must not break dispatch */ }
            }
            if (seenIds.size > MAX_SEEN_MESSAGES) seenIds.clear();
        }
        return processed;
    };
}

function attachAccountMessageHandler(sock, options = {}) {
    if (!sock?.ev?.on) throw new TypeError('A Baileys socket event emitter is required.');
    const processUpsert = createAccountMessageHandler(options);
    const listener = update => processUpsert(sock, update);
    sock.ev.on('messages.upsert', listener);
    return () => {
        if (typeof sock.ev.off === 'function') sock.ev.off('messages.upsert', listener);
        else if (typeof sock.ev.removeListener === 'function') sock.ev.removeListener('messages.upsert', listener);
    };
}

module.exports = { createAccountMessageHandler, attachAccountMessageHandler, isAccountChatJid, timestampMs, DEFAULT_STALE_WINDOW_MS };
