'use strict';

const SAME_ACCOUNT_SKIP_MESSAGE = 'Welcome notification skipped: bot and owner use the same WhatsApp account.';
const WELCOME_SENT_MESSAGE = 'Welcome message sent to owner.';

function normalizeWhatsAppNumber(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return '';
        return String(Math.trunc(value)).replace(/\D/g, '');
    }
    if (typeof value !== 'string') return '';

    let text = value.trim();
    if (!text) return '';

    const atIndex = text.indexOf('@');
    if (atIndex !== -1) text = text.slice(0, atIndex);

    return text.replace(/:\d+$/, '').replace(/\D/g, '');
}

function normalizeOwnerNumber(ownerNumber) {
    return normalizeWhatsAppNumber(ownerNumber);
}

function normalizeAccountJid(sockOrJid) {
    const raw = sockOrJid && typeof sockOrJid === 'object'
        ? sockOrJid.user?.id
        : sockOrJid;
    if (typeof raw !== 'string') return '';

    const trimmed = raw.trim();
    const lowered = trimmed.toLowerCase();
    // LID/group JIDs are not the account's phone number and must not be
    // compared against OWNER_NUMBER.
    if (lowered.endsWith('@lid') || lowered.endsWith('@g.us')) return '';

    return normalizeWhatsAppNumber(trimmed);
}

function isSameWhatsAppAccount(ownerNumber, sockOrJid) {
    const owner = normalizeOwnerNumber(ownerNumber);
    const account = normalizeAccountJid(sockOrJid);
    return Boolean(owner && account && owner === account);
}

function buildOwnerJid(ownerNumber) {
    return `${normalizeOwnerNumber(ownerNumber)}@s.whatsapp.net`;
}

async function sendWelcomeMessage(sock, {
    ownerNumber = '',
    caption = '',
    contextInfo = {},
    log = () => {}
} = {}) {
    if (isSameWhatsAppAccount(ownerNumber, sock)) {
        log('INFO', SAME_ACCOUNT_SKIP_MESSAGE);
        return { skipped: true, sent: false, ownerJid: null };
    }

    const ownerJid = buildOwnerJid(ownerNumber);
    try {
        await sock.sendMessage(ownerJid, { text: caption, contextInfo });
        log('SUCCESS', WELCOME_SENT_MESSAGE);
        return { skipped: false, sent: true, ownerJid };
    } catch (error) {
        log('WARN', `Welcome message failed: ${error.message}`);
        return { skipped: false, sent: false, ownerJid, error };
    }
}

module.exports = {
    SAME_ACCOUNT_SKIP_MESSAGE,
    WELCOME_SENT_MESSAGE,
    normalizeWhatsAppNumber,
    normalizeOwnerNumber,
    normalizeAccountJid,
    isSameWhatsAppAccount,
    buildOwnerJid,
    sendWelcomeMessage
};
