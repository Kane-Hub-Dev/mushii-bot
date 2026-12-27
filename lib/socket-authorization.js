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
    socketRoles.set(sock, { role: 'primary' });
    return sock;
}

function markManagedAccountSocket(sock, accountId) {
    assertSocket(sock);
    if (typeof accountId !== 'string' || !/^[0-9a-f-]{36}$/i.test(accountId)) {
        throw new TypeError('A valid managed account ID is required.');
    }
    socketRoles.set(sock, { role: 'managed-account', accountId: accountId.toLowerCase() });
    return sock;
}

function markSubBotSocket(sock) {
    assertSocket(sock);
    socketRoles.set(sock, { role: 'subbot' });
    return sock;
}

function getSocketRole(sock) {
    return sock && socketRoles.get(sock) || { role: 'untrusted', accountId: null };
}

function isPrimarySocket(sock) {
    return getSocketRole(sock).role === 'primary';
}

function isManagedAccountSocket(sock) {
    return getSocketRole(sock).role === 'managed-account';
}

function getManagedAccountId(sock) {
    const role = getSocketRole(sock);
    return role.role === 'managed-account' ? role.accountId : null;
}

function normalizeJid(jid) {
    return typeof jid === 'string' ? jid.replace(/:\d+(?=@)/, '') : '';
}

function phoneDigits(value) {
    if (typeof value !== 'string') return '';
    if (value.endsWith('@lid') || value.endsWith('@g.us')) return '';
    const account = value.includes('@') ? value.slice(0, value.indexOf('@')) : value;
    return account.replace(/:\d+$/, '').replace(/\D/g, '');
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

    const expectedOwnerNumber = phoneDigits(ownerNumber);
    if (!expectedOwnerNumber) return false;

    const primaryBotNumber = phoneDigits(botNumber);
    const sameConfiguredAccount = Boolean(primaryBotNumber && expectedOwnerNumber === primaryBotNumber);
    const expectedLid = normalizeJid(botLid);
    const senderJids = [normalizeJid(from), normalizeJid(resolvedFrom)].filter(Boolean);

    // A bot LID is valid only when OWNER_NUMBER is unset and its handler fallback
    // points to this same primary WhatsApp account.
    if (sameConfiguredAccount && expectedLid && senderJids.includes(expectedLid)) return true;

    return [from, resolvedFrom].some(sender => phoneDigits(sender) === expectedOwnerNumber);
}

function resolveOwnerAccess({ sock, primaryOwner = false, sudoUser = false } = {}) {
    const primarySocket = isPrimarySocket(sock);
    const isPrimaryOwner = primarySocket && primaryOwner === true;
    const isSudo = primarySocket && sudoUser === true;
    return { isPrimaryOwner, isSudo, isOwner: isPrimaryOwner || isSudo };
}

function isPrimaryOwnerContext(ctx) {
    return ctx?.isPrimaryOwner === true && isPrimarySocket(ctx?.sock || ctx?.conn);
}

module.exports = {
    markPrimarySocket,
    markSubBotSocket,
    markManagedAccountSocket,
    getSocketRole,
    isPrimarySocket,
    isManagedAccountSocket,
    getManagedAccountId,
    getMessageSender,
    isPrimaryOwner,
    resolveOwnerAccess,
    isPrimaryOwnerContext
};
