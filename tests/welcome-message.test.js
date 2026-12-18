'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const {
    SAME_ACCOUNT_SKIP_MESSAGE,
    WELCOME_SENT_MESSAGE,
    normalizeWhatsAppNumber,
    normalizeOwnerNumber,
    normalizeAccountJid,
    isSameWhatsAppAccount,
    buildOwnerJid,
    sendWelcomeMessage
} = require('../lib/welcome-message');

function createSock(userId) {
    const sent = [];
    const sock = {
        user: userId === undefined ? undefined : { id: userId },
        sendMessage: async (jid, content) => {
            sent.push({ jid, content });
            return { key: { id: `msg-${sent.length}` } };
        }
    };
    return { sock, sent };
}

function createLogger() {
    const entries = [];
    return {
        entries,
        log: (type, message) => entries.push({ type, message })
    };
}

test('normalizes owner numbers with formatting characters', () => {
    assert.equal(normalizeOwnerNumber('+250 788 123 456'), '250788123456');
    assert.equal(normalizeOwnerNumber('250-788-123-456'), '250788123456');
    assert.equal(normalizeOwnerNumber('250788123456@s.whatsapp.net'), '250788123456');
    assert.equal(normalizeOwnerNumber('250788123456:12@s.whatsapp.net'), '250788123456');
    assert.equal(normalizeOwnerNumber(250788123456), '250788123456');
    assert.equal(normalizeOwnerNumber(''), '');
    assert.equal(normalizeOwnerNumber(null), '');
    assert.equal(normalizeOwnerNumber(undefined), '');
    assert.equal(normalizeOwnerNumber('abc'), '');
    assert.equal(normalizeWhatsAppNumber(NaN), '');
});

test('normalizes the connected WhatsApp account JID from the socket', () => {
    assert.equal(normalizeAccountJid('250788123456:1@s.whatsapp.net'), '250788123456');
    assert.equal(normalizeAccountJid('250788123456@s.whatsapp.net'), '250788123456');
    assert.equal(normalizeAccountJid({ user: { id: '250788123456:2@s.whatsapp.net' } }), '250788123456');
    assert.equal(normalizeAccountJid({ user: {} }), '');
    assert.equal(normalizeAccountJid({}), '');
    assert.equal(normalizeAccountJid(null), '');
    assert.equal(normalizeAccountJid(undefined), '');
    assert.equal(normalizeAccountJid('123456789:4@lid'), '');
    assert.equal(normalizeAccountJid('120363000000000000@g.us'), '');
});

test('treats formatted owner number and device-suffixed bot JID as the same account', () => {
    assert.equal(isSameWhatsAppAccount('+250 788 123 456', '250788123456:1@s.whatsapp.net'), true);
    assert.equal(isSameWhatsAppAccount('250788123456', { user: { id: '250788123456:9@s.whatsapp.net' } }), true);
    assert.equal(isSameWhatsAppAccount('250788123456', '254700000000:1@s.whatsapp.net'), false);
    assert.equal(isSameWhatsAppAccount('', '250788123456:1@s.whatsapp.net'), false);
    assert.equal(isSameWhatsAppAccount('250788123456', ''), false);
    assert.equal(isSameWhatsAppAccount('123456789', '123456789:4@lid'), false);
});

test('builds the owner JID from a normalized number', () => {
    assert.equal(buildOwnerJid('+250 788 123 456'), '250788123456@s.whatsapp.net');
});

test('skips the welcome message when the owner and bot share the same account', async () => {
    const { sock, sent } = createSock('250788123456:3@s.whatsapp.net');
    const logger = createLogger();

    const result = await sendWelcomeMessage(sock, {
        ownerNumber: '+250 788 123 456',
        caption: 'Welcome caption',
        contextInfo: { quotedMessage: {} },
        log: logger.log
    });

    assert.deepEqual(result, { skipped: true, sent: false, ownerJid: null });
    assert.equal(sent.length, 0);
    assert.deepEqual(logger.entries, [
        { type: 'INFO', message: 'Welcome notification skipped: bot and owner use the same WhatsApp account.' }
    ]);
    assert.equal(SAME_ACCOUNT_SKIP_MESSAGE, 'Welcome notification skipped: bot and owner use the same WhatsApp account.');
});

test('sends the existing welcome message when the owner and bot are different accounts', async () => {
    const { sock, sent } = createSock('250788123456:3@s.whatsapp.net');
    const logger = createLogger();
    const contextInfo = { quotedMessage: { key: { id: 'ctx' } } };

    const result = await sendWelcomeMessage(sock, {
        ownerNumber: '+254 700 000 000',
        caption: 'Welcome caption',
        contextInfo,
        log: logger.log
    });

    assert.deepEqual(result, { skipped: false, sent: true, ownerJid: '254700000000@s.whatsapp.net' });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '254700000000@s.whatsapp.net');
    assert.deepEqual(sent[0].content, { text: 'Welcome caption', contextInfo });
    assert.deepEqual(logger.entries, [{ type: 'SUCCESS', message: WELCOME_SENT_MESSAGE }]);
});

test('keeps the previous behavior when the account JID is unavailable', async () => {
    const { sock, sent } = createSock(undefined);
    const logger = createLogger();

    const result = await sendWelcomeMessage(sock, {
        ownerNumber: '250788123456',
        caption: 'Welcome caption',
        log: logger.log
    });

    assert.equal(result.sent, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '250788123456@s.whatsapp.net');
    assert.deepEqual(sent[0].content, { text: 'Welcome caption', contextInfo: {} });
    assert.deepEqual(logger.entries, [{ type: 'SUCCESS', message: WELCOME_SENT_MESSAGE }]);
});

test('logs a warning instead of throwing when the welcome message fails to send', async () => {
    const logger = createLogger();
    const sock = {
        user: { id: '250788123456:1@s.whatsapp.net' },
        sendMessage: async () => {
            throw new Error('rate overlimit');
        }
    };

    const result = await sendWelcomeMessage(sock, {
        ownerNumber: '254700000000',
        caption: 'Welcome caption',
        log: logger.log
    });

    assert.equal(result.skipped, false);
    assert.equal(result.sent, false);
    assert.ok(result.error instanceof Error);
    assert.deepEqual(logger.entries, [
        { type: 'WARN', message: 'Welcome message failed: rate overlimit' }
    ]);
});

test('matches the welcome skip message required by the runtime contract', () => {
    assert.equal(
        SAME_ACCOUNT_SKIP_MESSAGE,
        'Welcome notification skipped: bot and owner use the same WhatsApp account.'
    );
    assert.equal(WELCOME_SENT_MESSAGE, 'Welcome message sent to owner.');
});
