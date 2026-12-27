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
const _seenIdsBySocket = new WeakMap();
function getSeenStatusIds(sock) {
    let seen = _seenIdsBySocket.get(sock);
    if (!seen) { seen = new Set(); _seenIdsBySocket.set(sock, seen); }
    return seen;
}

// ─── Message-type unwrapper ────────────────────────────────────────────────────
function unwrapStatus(m) {
    // Use the shared unwrapper for disappearing/device wrappers. View Once
    // wrappers deliberately remain opaque so status handling cannot bypass them.
    let inner = { ...(unwrapMessageContent(m?.message || {}) || {}) };
    // Group Status V2 wraps the actual post one level deeper.
    if (inner.groupStatusMessageV2?.message) {
        inner = { ...(unwrapMessageContent(inner.groupStatusMessageV2.message) || {}) };
    }
    const ORDER = [
        'imageMessage', 'videoMessage', 'audioMessage',
        'extendedTextMessage', 'conversation', 'stickerMessage',
        'documentMessage', 'reactionMessage',
    ];
    const msgType = ORDER.find(k => inner[k]) || Object.keys(inner)[0] || 'unknown';
    return { inner, msgType };
}

// Baileys 7.2.x can deliver personal/group stories as top-level <status>
// stanzas. Those messages carry statusKind and may not use status@broadcast
// as key.remoteJid. Channel statuses remain on the newsletter/channel path.
function getIncomingStatusKind(message) {
    if (message?.statusKind === 'personal' || message?.statusKind === 'group') {
        return message.statusKind;
    }
    if (message?.statusKind) return null;

    const content = unwrapMessageContent(message?.message || {}) || {};
    if (message?.isGroupStatus === true || content.groupStatusMessageV2) return 'group';
    if (message?.key?.remoteJid === 'status@broadcast') return 'personal';
    return null;
}

function isIncomingStatusMessage(message) {
    return getIncomingStatusKind(message) !== null;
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
function resolvePhoneJid(key = {}, runtime = null) {
    // Newer WhatsApp keys can carry the phone number separately from the LID.
    for (const candidate of [key.participantAlt, key.senderRemoteJidAlt, key.participantPn, key.senderPn, key.participant, key.remoteJid]) {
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

    // Managed accounts must not consume primary-account process-global LID mappings.
    const maps = runtime?.isManagedAccount ? [] : [global.lidPhoneCache, global.lidJidMap];
    for (const candidate of lidKeys) {
        for (const map of maps) {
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

function getEffectiveStatusFlags(runtime = null) {
    if (runtime?.isManagedAccount) {
        let settings = {};
        try { settings = runtime.getSettings?.() || {}; } catch { settings = {}; }
        return { seen: flagToBoolean(settings.autoView), react: flagToBoolean(settings.autoLike) };
    }
    const flags = global.autoStatusFlags || {};
    const resolve = (runtimeValue, configValue) => {
        const useRuntime = runtimeValue !== null && runtimeValue !== undefined && runtimeValue !== '';
        return flagToBoolean(useRuntime ? runtimeValue : configValue);
    };
    return {
        seen: resolve(flags.seen, config.AUTO_STATUS_SEEN),
        react: resolve(flags.react, config.AUTO_STATUS_REACT),
    };
}

// ─── Main handler ──────────────────────────────────────────────────────────────
async function handleStatusBroadcast(sock, m, saveMedia, runtime = null) {
    try {
        const key = m?.key || {};
        const statusKind = getIncomingStatusKind(m);
        if (!statusKind) return;
        const isGroupStatus = statusKind === 'group';
        const statusId = key.id;
        // Personal top-level status stanzas can use the author's JID as remoteJid.
        // Group statuses use participant for the actual author.
        const participant = key.participant
            || key.participantAlt
            || key.senderRemoteJidAlt
            || key.participantPn
            || key.senderPn
            || key.senderLid
            || (!isGroupStatus && key.remoteJid !== 'status@broadcast' ? key.remoteJid : null);

        // Own echoes and incomplete keys must not trigger views or reactions.
        if (!statusId || !participant || key.fromMe) {
            console.log('[StatusMgr] STATUS SKIPPED kind=' + statusKind
                + ' id=' + Boolean(statusId)
                + ' author=' + Boolean(participant)
                + ' fromMe=' + Boolean(key.fromMe));
            return;
        }

        const phoneJid = resolvePhoneJid(key, runtime);
        const botPhone = normalizePhoneJid(sock.user?.id)
            || (runtime?.isManagedAccount ? null : normalizePhoneJid(global.botJid)
                || resolvePhoneJid({ participant: global.botLid }));

        // Some servers omit fromMe on an own-status echo. Do not react to our
        // own account even when that flag is absent, and do not let that echo
        // poison the dedup set before a legitimate delivery arrives.
        if (phoneJid && botPhone && phoneJid === botPhone) return;

        // Deduplicate by status kind, chat and author as well as message ID.
        // This avoids personal and group statuses colliding on the same ID.
        const seenIds = getSeenStatusIds(sock);
        const dedupKey = [statusKind, key.remoteJid || '', participant, statusId].join('|');
        if (seenIds.has(dedupKey)) {
            console.log('[StatusMgr] Duplicate status skipped');
            return;
        }
        seenIds.add(dedupKey);
        if (seenIds.size > 500) {
            const oldest = seenIds.values().next().value;
            seenIds.delete(oldest);
        }
        let accountSettings = {};
        if (runtime?.isManagedAccount) {
            try { accountSettings = runtime.getSettings?.() || {}; } catch { accountSettings = {}; }
        }
        const { inner, msgType } = unwrapStatus(m);
        const statusFlags = getEffectiveStatusFlags(runtime);
        const viewEnabled = statusFlags.seen;
        const reactEnabled = statusFlags.react;
        const replyEnabled = runtime?.isManagedAccount
            ? flagToBoolean(accountSettings.autoStatusReply)
            : flagToBoolean(config.AUTO_STATUS_REPLY);

        // ── Privacy-safe diagnostics ───────────────────────────────────────────
        // Never log IDs, JIDs, phone numbers, message text, or raw errors. Only
        // booleans / feature flags and success-vs-failure outcomes are emitted.
        console.log('[StatusMgr] STATUS EVENT RECEIVED kind=' + statusKind);
        console.log('[StatusMgr] view=' + viewEnabled + ' react=' + reactEnabled + ' reply=' + replyEnabled);
        console.log(`[StatusMgr] SENDER RESOLVED=${Boolean(phoneJid)}`);

        let viewOk = false;
        let viewFailed = false;

        // ── 1. Auto View ───────────────────────────────────────────────────────
        if (viewEnabled) {
            // WhatsApp may expose the author's phone JID as participantAlt while
            // participant remains an opaque LID. Prefer the alternate JID.
            const receiptParticipant = isGroupStatus
                ? (key.participant || participant)
                : (key.participantAlt
                    || key.senderRemoteJidAlt
                    || key.participantPn
                    || key.senderPn
                    || key.participant
                    || participant);
            // Keep modern personal/group Status keys intact. Only legacy
            // status@broadcast messages already use that broadcast key.
            const readKey = {
                ...key,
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
                    await sock.sendReceipt(
                        isGroupStatus ? key.remoteJid : 'status@broadcast',
                        isGroupStatus ? participant : receiptParticipant,
                        [statusId],
                        'read'
                    );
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
            const emojis = String((runtime?.isManagedAccount ? null : config.CUSTOM_REACT_EMOJIS) || '❤️,🔥,💯,😍,👏')
                .split(',')
                .map(value => value.trim())
                .filter(Boolean);
            const randomEmoji = emojis.length
                ? emojis[Math.floor(Math.random() * emojis.length)]
                : '❤️';

            // Baileys 7.2.3 reacts using the original status key. A phone-number
            // mapping is not required: WhatsApp's own participant/LID in msg.key
            // identifies the status owner. Never add statusJidList here.
            const reactionKey = key.participant
                ? key
                : {
                    ...key,
                    participant: key.participantAlt
                        || key.senderRemoteJidAlt
                        || key.participantPn
                        || key.senderPn
                        || key.senderLid
                        || participant,
                };

            try {
                await sock.sendMessage(
                    isGroupStatus ? key.remoteJid : 'status@broadcast',
                    {
                        react: {
                            text: randomEmoji,
                            key: reactionKey,
                        },
                    },
                    isGroupStatus ? { groupStatus: true } : undefined
                );
                console.log('[StatusMgr] REACT OK');
                reactOk = true;
            } catch {
                console.error('[StatusMgr] REACT FAILED');
                reactFailed = true;
            }
        }

        // ── 3. Auto Reply ──────────────────────────────────────────────────────
        if (!isGroupStatus && config.AUTO_STATUS_REPLY && !key.fromMe) {
            // Send reply to the phone JID, not the LID
            const replyTo = phoneJid || participant;
            try {
                await sock.sendMessage(
                    replyTo,
                    {
                        text: runtime?.isManagedAccount ? 'Seen by MUSHII 💖' : (config.AUTO_STATUS_MSG || 'Seen by MUSHII 💖'),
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
        if (!isGroupStatus && config.Status_Saver === 'true' && typeof saveMedia === 'function') {
            try {
                const displayJid = phoneJid || participant;
                const userName = await sock.getName?.(displayJid) || displayJid.split('@')[0];
                const header = 'AUTO STATUS SAVER';
                let caption = `${header}\n\n*🩵 Status From:* ${userName}`;

                switch (msgType) {
                    case 'imageMessage':
                    case 'videoMessage':
                        if (inner[msgType]?.caption) caption += `\n*🩵 Caption:* ${inner[msgType].caption}`;
                        await saveMedia({ ...m, message: inner }, msgType, sock, caption);
                        break;
                    case 'audioMessage':
                        caption += '\n*🩵 Audio Status*';
                        await saveMedia({ ...m, message: inner }, msgType, sock, caption);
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

// Keep Status actions ordered per account socket without allowing one slow
// account to block another account's Status processing.
const statusWorkQueues = new WeakMap();
function enqueueStatusBroadcast(sock, message, saveMedia, runtime = null) {
    const previous = statusWorkQueues.get(sock) || Promise.resolve();
    const current = previous
        .then(() => handleStatusBroadcast(sock, message, saveMedia, runtime))
        .catch(() => { console.error('[StatusMgr] Queued status processing failed'); });
    statusWorkQueues.set(sock, current);
    return current;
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
    enqueueStatusBroadcast,
    getIncomingStatusKind,
    isIncomingStatusMessage,
    getAutoStatusSettings,
    getEffectiveStatusFlags,
    normalizePhoneJid,
    resolvePhoneJid,
    unwrapStatus,
};
