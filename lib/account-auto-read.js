'use strict';
const PRIVATE_JID_SUFFIXES = ['@s.whatsapp.net', '@lid', '@c.us'];
const DEFAULT_STALE_WINDOW_MS = 5 * 60 * 1000;
const MAX_SEEN_KEYS = 5000;
function timestampMs(value) {
    if (value && typeof value.toNumber === 'function') value = value.toNumber();
    const seconds = Number(value || 0);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0;
}
function isPrivateIncomingMessage(message) {
    const key = message?.key || {};
    const jid = key.remoteJid;
    return Boolean(message?.message && key.id && !key.fromMe && !message.statusKind
        && typeof jid === 'string' && PRIVATE_JID_SUFFIXES.some(suffix => jid.endsWith(suffix)));
}
function createAccountAutoReadHandler({ isEnabled, onError = () => {}, now = Date.now, staleWindowMs = DEFAULT_STALE_WINDOW_MS } = {}) {
    if (typeof isEnabled !== 'function') throw new TypeError('An account AutoRead setting reader is required.');
    if (typeof now !== 'function') throw new TypeError('A clock callback is required.');
    if (!Number.isFinite(staleWindowMs) || staleWindowMs < 0) throw new TypeError('AutoRead stale window must be a non-negative number.');
    const seen = new Set(), pending = new Set();
    return async function handleAutoReadUpsert(sock, update = {}) {
        let enabled = false;
        try { enabled = isEnabled() === true; } catch { enabled = false; }
        if (!enabled || typeof sock?.readMessages !== 'function' || !Array.isArray(update.messages)) return 0;
        const keys = [], localPending = [], currentTime = now();
        for (const message of update.messages) {
            if (!isPrivateIncomingMessage(message)) continue;
            const sentAt = timestampMs(message.messageTimestamp);
            if (sentAt && currentTime - sentAt > staleWindowMs) continue;
            const key = message.key, dedupeKey = key.remoteJid + '|' + key.id;
            if (seen.has(dedupeKey) || pending.has(dedupeKey)) continue;
            pending.add(dedupeKey); localPending.push(dedupeKey); keys.push(key);
        }
        if (!keys.length) return 0;
        try {
            await sock.readMessages(keys);
            for (const key of localPending) seen.add(key);
            while (seen.size > MAX_SEEN_KEYS) seen.delete(seen.values().next().value);
            return keys.length;
        } catch (error) {
            try { onError(error); } catch { /* diagnostic callback is isolated */ }
            return 0;
        } finally {
            for (const key of localPending) pending.delete(key);
        }
    };
}
function attachAccountAutoReadHandler(sock, options = {}) {
    if (!sock?.ev?.on) throw new TypeError('A Baileys socket event emitter is required.');
    const processUpsert = createAccountAutoReadHandler(options);
    const listener = update => {
        processUpsert(sock, update).catch(error => {
            try { options.onError?.(error); } catch { /* ignore diagnostic errors */ }
        });
    };
    sock.ev.on('messages.upsert', listener);
    return () => {
        if (typeof sock.ev.off === 'function') sock.ev.off('messages.upsert', listener);
        else if (typeof sock.ev.removeListener === 'function') sock.ev.removeListener('messages.upsert', listener);
    };
}
module.exports = { createAccountAutoReadHandler, attachAccountAutoReadHandler, isPrivateIncomingMessage, timestampMs, DEFAULT_STALE_WINDOW_MS, MAX_SEEN_KEYS };
