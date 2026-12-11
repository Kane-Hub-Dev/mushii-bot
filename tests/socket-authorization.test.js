'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    markPrimarySocket,
    markSubBotSocket,
    isPrimarySocket,
    getMessageSender,
    isPrimaryOwner
} = require('../lib/socket-authorization');

test('unknown sockets are untrusted until explicitly assigned a role', () => {
    const socket = {};
    assert.equal(isPrimarySocket(socket), false);
});

test('primary and sub-bot sockets receive distinct roles', () => {
    const primary = markPrimarySocket({});
    const subBot = markSubBotSocket({});

    assert.equal(isPrimarySocket(primary), true);
    assert.equal(isPrimarySocket(subBot), false);
});

test('fromMe private messages use the identity of the socket that received them', () => {
    const primary = markPrimarySocket({ user: { id: '250788123456:1@s.whatsapp.net' } });
    const subBot = markSubBotSocket({ user: { id: '250788999999:2@s.whatsapp.net' } });
    const message = {
        key: {
            remoteJid: '254700000000@s.whatsapp.net',
            fromMe: true
        }
    };

    const primarySender = getMessageSender({
        sock: primary,
        message,
        chatJid: message.key.remoteJid,
        isGroup: false,
        primaryBotJid: '250788123456@s.whatsapp.net'
    });
    const subBotSender = getMessageSender({
        sock: subBot,
        message,
        chatJid: message.key.remoteJid,
        isGroup: false,
        primaryBotJid: '250788123456@s.whatsapp.net'
    });

    assert.equal(primarySender, '250788123456:1@s.whatsapp.net');
    assert.equal(subBotSender, '250788999999:2@s.whatsapp.net');
});

test('an unmarked socket never receives primary sender fallback identity', () => {
    const socket = {};
    const message = {
        key: {
            remoteJid: '254700000000@s.whatsapp.net',
            fromMe: true
        }
    };

    assert.equal(getMessageSender({
        sock: socket,
        message,
        chatJid: message.key.remoteJid,
        isGroup: false,
        primaryBotJid: '250788123456@s.whatsapp.net'
    }), message.key.remoteJid);
});

test('fromMe alone never grants primary-owner status', () => {
    const primary = markPrimarySocket({});
    const subBot = markSubBotSocket({});
    const message = { key: { fromMe: true } };

    assert.equal(isPrimaryOwner({ sock: primary, message }), false);
    assert.equal(isPrimaryOwner({
        sock: subBot,
        message,
        from: '250788123456@s.whatsapp.net',
        ownerNumber: '250788123456',
        botNumber: '250788123456',
        botLid: '123456789@lid'
    }), false);
});

test('fromMe is owner only when the primary socket identity matches its bot number', () => {
    const primary = markPrimarySocket({ user: { id: '250788123456:1@s.whatsapp.net' } });
    const message = { key: { fromMe: true } };

    assert.equal(isPrimaryOwner({
        sock: primary,
        message,
        from: '250788123456:1@s.whatsapp.net',
        botNumber: '250788123456'
    }), true);
    assert.equal(isPrimaryOwner({
        sock: primary,
        message,
        from: '250788123456:1@s.whatsapp.net',
        ownerNumber: '254700000000'
    }), false);
});

test('configured owner number is accepted only on the primary socket and by exact match', () => {
    const primary = markPrimarySocket({});
    const ownerMessage = { key: { fromMe: false } };

    assert.equal(isPrimaryOwner({
        sock: primary,
        message: ownerMessage,
        from: '250788123456@s.whatsapp.net',
        ownerNumber: '250788123456'
    }), true);

    // Shares the last nine digits, but is not the configured owner number.
    assert.equal(isPrimaryOwner({
        sock: primary,
        message: ownerMessage,
        from: '44788123456@s.whatsapp.net',
        ownerNumber: '250788123456'
    }), false);
});

test('primary bot LID comparison ignores only the device suffix', () => {
    const primary = markPrimarySocket({});
    assert.equal(isPrimaryOwner({
        sock: primary,
        message: { key: { fromMe: false } },
        from: '123456789:4@lid',
        botLid: '123456789@lid'
    }), true);
});
