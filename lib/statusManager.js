'use strict';

/**
 * lib/statusManager.js
 * Status@broadcast handler using the official WhiskeySockets Baileys API.
 */

const config = require('../config');
const { unwrapMessageContent } = require('./message-utils');

// ─── Per-process dedup set ─────────────────────────────────────────────────────
// Prevents triple-processing when Bad MAC errors cause the same status to be
// retransmitted 2-3 times within the same session (seen in Heroku logs).
const _seenIds = new Set();

// ─── Message-type unwrapper ────────────────────────────────────────────────────
function unwrapStatus(m) {
    // Use the shared unwrapper for disappearing/device wrappers. View Once
    // wrappers deliberately remain opaque so status handling cannot bypass them.
    const inner = { ...(unwrapMessageContent(m?.message || {}) || {}) };
    const ORDER = [
        'imageMessage', 'videoMessage', 'audioMessage',
        'extendedTextMessage', 'conversation', 'stickerMessage',
        'documentMessage', 'reactionMessage',
    ];
    const msgType = ORDER.find(k => inner[k]) || Object.keys(inner)[0] || 'unknown';
    return { inner, msgType };
}

// ─── Phone JID normalization ──────────────────────────────────────────────────
// Status reactions must not receive an unresolved @lid recipient. Accept the
// phone forms supplied by WhatsApp (including device-suffixed JIDs and bare
// numbers used by the LID caches), but never turn another JID type into a phone.
function normalizePhoneJid(value) {
    if (value === null || value === undefined) return null;
    const raw = String(value).trim();
    if (!raw) return null;

    const at = raw.lastIndexOf('@');
    const server = at === -1 ? '' : raw.slice(at + 1).toLowerCase();
    if (['lid', 'g.us', 'newsletter', 'broadcast'].includes(server)) return null;
    if (server && server !== 's.whatsapp.net' && server !== 'c.us') return null;

    const local = (at === -1 ? raw : raw.slice(0, at)).split(':')[0];
    const digits = local.replace(/\D/g, '');
    return digits.length >= 7 ? `${digits}@s.whatsapp.net` : null;
}

// ─── Resolve the phone JID from a status key ──────────────────────────────────
function resolvePhoneJid(key = {}) {
    // Newer WhatsApp keys can carry the phone number separately from the LID.
    for (const candidate of [key.participantAlt, key.participantPn, key.senderPn, key.participant, key.remoteJid]) {
        const phone = normalizePhoneJid(candidate);
        if (phone) return phone;
    }

    // LID-to-phone mappings may be stored as full JIDs, bare IDs, or bare phones.
    const lidCandidates = [key.participant, key.senderLid, key.remoteJid]
        .filter(candidate => typeof candidate === 'string' && candidate.toLowerCase().includes('@lid'));
    const lidKeys = new Set();
    for (const candidate of lidCandidates) {
        const normalized = candidate.split(':')[0].split('@')[0];
        lidKeys.add(candidate);
        lidKeys.add(normalized);
        lidKeys.add(`${normalized}@lid`);
    }

    for (const candidate of lidKeys) {
        for (const map of [global.lidPhoneCache, global.lidJidMap]) {
            const mapped = map?.get?.(candidate);
            const phone = normalizePhoneJid(mapped);
            if (phone) return phone;
        }
    }
    return null;
}

// ─── Effective runtime/configuration flags ────────────────────────────────────
function flagToBoolean(value) {
    if (typeof value === 'string') {
        return !['', 'false', '0', 'off', 'no'].includes(value.trim().toLowerCase());
    }
    return Boolean(value);
}

function getEffectiveStatusFlags() {
    const flags = global.autoStatusFlags || {};
    const resolve = (runtimeValue, configValue) => {
        const useRuntime = runtimeValue !== null
            && runtimeValue !== undefined
            && runtimeValue !== '';
        return flagToBoolean(useRuntime ? runtimeValue : configValue);
    };
    return {
        seen: resolve(flags.seen, config.AUTO_STATUS_SEEN),
        react: resolve(flags.react, config.AUTO_STATUS_REACT),
    };
}

// ─── Main handler ──────────────────────────────────────────────────────────────
async function handleStatusBroadcast(sock, m, saveMedia) {
    try {
        const key = m?.key || {};
        const statusId = key.id;
        // Identify the status author from whatever field WhatsApp populated.
        // Newer accounts key statuses by a LID and may only set senderLid, so it
        // must be part of the fallback — otherwise those statuses are silently
        // discarded by the `!participant` guard below.
        const participant = key.participant
            || key.participantAlt
            || key.participantPn
            || key.senderPn
            || key.senderLid;

        // Own echoes and incomplete keys must not trigger views or reactions.
        if (!statusId || !participant || key.fromMe) return;

        const phoneJid = resolvePhoneJid(key);
        const botPhone = normalizePhoneJid(sock.user?.id)
            || normalizePhoneJid(global.botJid)
            || resolvePhoneJid({ participant: global.botLid });

        // Some servers omit fromMe on an own-status echo. Do not react to our
        // own account even when that flag is absent, and do not let that echo
        // poison the dedup set before a legitimate delivery arrives.
        if (phoneJid && botPhone && phoneJid === botPhone) return;

        // ── Dedup: skip if we already handled this status ID this session ───
        if (_seenIds.has(statusId)) {
            console.log('[StatusMgr] Duplicate status skipped');
            return;
        }
        _seenIds.add(statusId);
        // Prevent unbounded growth — keep only the last 500 IDs
        if (_seenIds.size > 500) {
            const oldest = _seenIds.values().next().value;
            _seenIds.delete(oldest);
        }

        const { inner, msgType } = unwrapStatus(m);
        const statusFlags = getEffectiveStatusFlags();
        const viewEnabled = statusFlags.seen;
        const reactEnabled = statusFlags.react;
        const replyEnabled = flagToBoolean(config.AUTO_STATUS_REPLY);

        // ── Privacy-safe diagnostics ───────────────────────────────────────────
        // Never log IDs, JIDs, phone numbers, message text, or raw errors. Only
        // booleans / feature flags and success-vs-failure outcomes are emitted.
        console.log('[StatusMgr] STATUS EVENT RECEIVED');
        console.log(`[StatusMgr] view=${viewEnabled} react=${reactEnabled} reply=${replyEnabled}`);
        console.log(`[StatusMgr] SENDER RESOLVED=${Boolean(phoneJid)}`);

        let viewOk = false;
        let viewFailed = false;

        // ── 1. Auto View ───────────────────────────────────────────────────────
        if (viewEnabled) {
            // WhatsApp may expose the author's phone JID as participantAlt while
            // participant remains an opaque LID. Prefer the alternate JID.
            const receiptParticipant = key.participantAlt
                || key.participantPn
                || key.senderPn
                || key.participant
                || participant;
            const readKey = {
                ...key,
                remoteJid: 'status@broadcast',
                id: statusId,
                participant: receiptParticipant,
                fromMe: false,
            };

            try {
                await sock.readMessages([readKey]);
                console.log('[StatusMgr] VIEW OK via readMessages');
                viewOk = true;
            } catch {
                console.warn('[StatusMgr] readMessages failed; trying sendReceipt');
            }

            // Fallback for receipt variants that reject readMessages.
            if (!viewOk) {
                try {
                    await sock.sendReceipt('status@broadcast', receiptParticipant, [statusId], 'read');
                    console.log('[StatusMgr] VIEW OK via sendReceipt');
                    viewOk = true;
                } catch {
                    console.error('[StatusMgr] VIEW FAILED — all methods exhausted');
                    viewFailed = true;
                }
            }
        }

        let reactOk = false;
        let reactFailed = false;

        // ── 2. Auto React ──────────────────────────────────────────────────────
        // A reaction to another reaction can otherwise create a feedback loop.
        if (reactEnabled && msgType !== 'reactionMessage') {
            const emojis = String(config.CUSTOM_REACT_EMOJIS || '❤️,🔥,💯,😍,👏')
                .split(',')
                .map(value => value.trim())
                .filter(Boolean);
            const randomEmoji = emojis.length
                ? emojis[Math.floor(Math.random() * emojis.length)]
                : '❤️';

            // A status reaction is addressed to the status author only. Never
            // send an unresolved LID or the bot's own JID in statusJidList — an
            // unresolved/incorrect recipient would be rejected by WhatsApp.
            if (!phoneJid) {
                console.warn('[StatusMgr] Auto reaction skipped: status author phone JID is unresolved');
            } else {
                // Baileys 7.2.3 expects the original incoming status key.
                // Preserve all WhatsApp-provided aliases; only fill participant
                // when an older/incomplete status stanza omitted that field.
                const reactionKey = key.participant
                    ? key
                    : {
                        ...key,
                        participant: key.participantAlt
                            || key.participantPn
                            || key.senderPn
                            || key.senderLid
                            || participant,
                    };

                try {
                    await sock.sendMessage('status@broadcast', {
                        react: {
                            text: randomEmoji,
                            key: reactionKey,
                        },
                    });
                    console.log('[StatusMgr] REACT OK');
                    reactOk = true;
                } catch {
                    console.error('[StatusMgr] REACT FAILED');
                    reactFailed = true;
                }
            }
        }

        // ── 3. Auto Reply ──────────────────────────────────────────────────────
        if (config.AUTO_STATUS_REPLY && !key.fromMe) {
            // Send reply to the phone JID, not the LID
            const replyTo = phoneJid || participant;
            try {
                await sock.sendMessage(
                    replyTo,
                    {
                        text: config.AUTO_STATUS_MSG || 'Seen by MUSHII 💖',
                        contextInfo: {
                            stanzaId:      statusId,
                            participant:   replyTo,
                            quotedMessage: inner,
                        },
                    }
                );
                console.log('[StatusMgr] REPLY sent OK');
            } catch {
                console.warn('[StatusMgr] REPLY failed');
            }
        }

        // ── 4. Status Saver ────────────────────────────────────────────────────
        if (config.Status_Saver === 'true' && typeof saveMedia === 'function') {
            try {
                const displayJid = phoneJid || participant;
                const userName = await sock.getName?.(displayJid) || displayJid.split('@')[0];
                const header = 'AUTO STATUS SAVER';
                let caption = `${header}\n\n*🩵 Status From:* ${userName}`;

                switch (msgType) {
                    case 'imageMessage':
                    case 'videoMessage':
                        if (inner[msgType]?.caption) caption += `\n*🩵 Caption:* ${inner[msgType].caption}`;
                        await saveMedia(m, msgType, sock, caption);
                        break;
                    case 'audioMessage':
                        caption += '\n*🩵 Audio Status*';
                        await saveMedia({ message: inner }, msgType, sock, caption);
                        break;
                    case 'extendedTextMessage':
                        caption = `${header}\n\n${inner.extendedTextMessage?.text || ''}`;
                        await sock.sendMessage(sock.user.id, { text: caption });
                        break;
                    default:
                        console.warn(`[StatusMgr] No saver handler for type: ${msgType}`);
                        break;
                }

                if (config.STATUS_REPLY === 'true') {
                    const replyMsg = config.STATUS_MSG || 'MUSHII 💖 viewed your status';
                    await sock.sendMessage(phoneJid || participant, { text: replyMsg });
                }

                console.log('[StatusMgr] Status saved');
            } catch {
                console.error('[StatusMgr] Status save failed');
            }
        }

        // Summary of what was actually attempted/succeeded. `viewFailed` /
        // `reactFailed` are only true when every available method was exhausted,
        // so a successful outcome and a hard failure are distinguishable without
        // leaking any per-status identifiers.
        console.log(`[StatusMgr] PROCESSED view=${viewOk} react=${reactOk}` +
            (viewFailed ? ' (viewFailed)' : '') + (reactFailed ? ' (reactFailed)' : ''));

    } catch {
        // Do not include raw errors here: Baileys errors can contain private JIDs.
        console.error('[StatusMgr] Status handler failed');
    }
}

// ─── Runtime flag setter (used by autostatus.js plugin) ───────────────────────
function getAutoStatusSettings() {
    const flags = getEffectiveStatusFlags();
    return {
        autoviewStatus: String(flags.seen),
        autoLikeStatus: String(flags.react),
        autoReplyStatus: String(flagToBoolean(config.AUTO_STATUS_REPLY)),
        statusReplyText: config.AUTO_STATUS_MSG || 'Seen by MUSHII 💖',
        statusLikeEmojis: config.CUSTOM_REACT_EMOJIS || '❤️,🔥,💯,😍,👏',
        statusSaver: String(config.Status_Saver || 'false'),
        statusSaverReply: String(config.STATUS_REPLY || 'false'),
        statusSaverMsg: config.STATUS_MSG || 'MUSHII 💖 viewed your status',
    };
}

module.exports = {
    handleStatusBroadcast,
    getAutoStatusSettings,
    getEffectiveStatusFlags,
    normalizePhoneJid,
    resolvePhoneJid,
    unwrapStatus,
};
