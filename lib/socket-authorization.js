'use strict';

/**
 * Socket roles are assigned by the connection owner. Unknown sockets are
 * untrusted by default, so linked sub-bots cannot inherit primary-owner rights.
 */
const socketRoles = new WeakMap();

function assertSocket(sock) {
    if (!sock || (typeof sock !== 'object' && typeof sock !== 'function')) {
        throw new TypeError('A WhatsApp socket object is required.');
    }
}

function markPrimarySocket(sock) {
    assertSocket(sock);
    socketRoles.set(sock, 'primary');
    return sock;
}

function markSubBotSocket(sock) {
    assertSocket(sock);
    socketRoles.set(sock, 'subbot');
    return sock;
}

function isPrimarySocket(sock) {
    return Boolean(sock && socketRoles.get(sock) === 'primary');
}

function normalizeJid(jid) {
    return typeof jid === 'string' ? jid.replace(/:\d+(?=@)/, '') : '';
}

function phoneDigits(value) {
    if (typeof value !== 'string') return '';
    if (value.endsWith('@lid') || value.endsWith('@g.us')) return '';
    const account = value.includes('@') ? value.slice(0, value.indexOf('@')) : value;
    return account.replace(/\D/g, '');
}

/**
 * Resolve the actual sender for self-sent private messages using the socket
 * that received the event. Never substitute the primary bot identity for a
 * linked sub-bot connection.
 */
function getMessageSender({ sock, message, chatJid, isGroup, primaryBotJid = '' } = {}) {
    const key = message?.key || {};
    if (typeof key.participant === 'string' && key.participant) return key.participant;

    if (key.fromMe === true && !isGroup) {
        const socketOwnJid = sock?.user?.id
            || (isPrimarySocket(sock) ? primaryBotJid : '');
        return socketOwnJid || chatJid || '';
    }

    return chatJid || '';
}

/**
 * Owner privileges belong only to the explicitly marked primary connection.
 * Phone-number checks are exact; suffix-only comparisons are not safe for
 * authorization decisions.
 */
function isPrimaryOwner({
    sock,
    message,
    from,
    resolvedFrom,
    ownerNumber = '',
    botNumber = '',
    botLid = ''
} = {}) {
    if (!isPrimarySocket(sock)) return false;
    if (message?.key?.fromMe === true) return true;

    const expectedLid = normalizeJid(botLid);
    const senderJids = [normalizeJid(from), normalizeJid(resolvedFrom)].filter(Boolean);
    if (expectedLid && senderJids.includes(expectedLid)) return true;

    const allowedNumbers = new Set([phoneDigits(ownerNumber), phoneDigits(botNumber)].filter(Boolean));
    if (!allowedNumbers.size) return false;

    return [from, resolvedFrom].some(sender => {
        const number = phoneDigits(sender);
        return number !== '' && allowedNumbers.has(number);
    });
}

module.exports = {
    markPrimarySocket,
    markSubBotSocket,
    isPrimarySocket,
    getMessageSender,
    isPrimaryOwner
};
