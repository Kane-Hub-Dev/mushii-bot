'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    markPrimarySocket, markSubBotSocket, markManagedAccountSocket, isPrimarySocket, getMessageSender,
    isPrimaryOwner, resolveOwnerAccess, isPrimaryOwnerContext
} = require('../lib/socket-authorization');

test('unknown sockets are untrusted until explicitly assigned a role', () => {
    assert.equal(isPrimarySocket({}), false);
});

test('primary and sub-bot sockets receive distinct roles', () => {
    const primary = markPrimarySocket({});
    const subBot = markSubBotSocket({});
    assert.equal(isPrimarySocket(primary), true);
    assert.equal(isPrimarySocket(subBot), false);
});

test('managed account sockets are never primary sockets or primary-owner contexts', () => {
    const managed = markManagedAccountSocket({}, '123e4567-e89b-42d3-a456-426614174000');
    assert.equal(isPrimarySocket(managed), false);
    assert.deepEqual(resolveOwnerAccess({ sock: managed, primaryOwner: true, sudoUser: true }), {
        isPrimaryOwner: false, isSudo: false, isOwner: false
    });
});

test('fromMe private messages use the identity of the socket that received them', () => {
    const primary = markPrimarySocket({ user: { id: '250788123456:1@s.whatsapp.net' } });
    const subBot = markSubBotSocket({ user: { id: '250788999999:2@s.whatsapp.net' } });
    const message = { key: { remoteJid: '254700000000@s.whatsapp.net', fromMe: true } };
    assert.equal(getMessageSender({ sock: primary, message, chatJid: message.key.remoteJid, isGroup: false }), '250788123456:1@s.whatsapp.net');
    assert.equal(getMessageSender({ sock: subBot, message, chatJid: message.key.remoteJid, isGroup: false }), '250788999999:2@s.whatsapp.net');
});

test('an unmarked socket never receives primary sender fallback identity', () => {
    const message = { key: { remoteJid: '254700000000@s.whatsapp.net', fromMe: true } };
    assert.equal(getMessageSender({ sock: {}, message, chatJid: message.key.remoteJid, isGroup: false, primaryBotJid: '250788123456@s.whatsapp.net' }), message.key.remoteJid);
});

test('fromMe alone never grants primary-owner status', () => {
    const primary = markPrimarySocket({});
    const subBot = markSubBotSocket({});
    const message = { key: { fromMe: true } };
    assert.equal(isPrimaryOwner({ sock: primary, message }), false);
    assert.equal(isPrimaryOwner({ sock: subBot, message, from: '250788123456@s.whatsapp.net', ownerNumber: '250788123456', botNumber: '250788123456', botLid: '123456789@lid' }), false);
});

test('explicit OWNER_NUMBER denies a different bot number and bot LID', () => {
    const primary = markPrimarySocket({});
    const message = { key: { fromMe: true } };
    assert.equal(isPrimaryOwner({ sock: primary, message, from: '250788123456:1@s.whatsapp.net', ownerNumber: '254700000000', botNumber: '250788123456', botLid: '123456789@lid' }), false);
    assert.equal(isPrimaryOwner({ sock: primary, message, from: '123456789:4@lid', resolvedFrom: '123456789:4@lid', ownerNumber: '254700000000', botNumber: '250788123456', botLid: '123456789@lid' }), false);
});

test('configured owner and same-account fallback are accepted by exact identity', () => {
    const primary = markPrimarySocket({});
    const message = { key: { fromMe: true } };
    assert.equal(isPrimaryOwner({ sock: primary, message, from: '254700000000@s.whatsapp.net', ownerNumber: '254700000000', botNumber: '250788123456' }), true);
    assert.equal(isPrimaryOwner({ sock: primary, message, from: '250788123456:1@s.whatsapp.net', ownerNumber: '250788123456', botNumber: '250788123456' }), true);
    assert.equal(isPrimaryOwner({ sock: primary, message, from: '123456789:4@lid', ownerNumber: '250788123456', botNumber: '250788123456', botLid: '123456789@lid' }), true);
});

test('delegated sudo has owner-level access only on the primary socket', () => {
    const primary = markPrimarySocket({});
    const subBot = markSubBotSocket({});
    assert.deepEqual(resolveOwnerAccess({ sock: primary, sudoUser: true }), { isPrimaryOwner: false, isSudo: true, isOwner: true });
    assert.deepEqual(resolveOwnerAccess({ sock: subBot, sudoUser: true }), { isPrimaryOwner: false, isSudo: false, isOwner: false });
    assert.deepEqual(resolveOwnerAccess({ sock: primary, primaryOwner: true }), { isPrimaryOwner: true, isSudo: false, isOwner: true });
});

test('sudo context cannot pass primary-owner-only mutation guards', () => {
    const primary = markPrimarySocket({});
    assert.equal(isPrimaryOwnerContext({ sock: primary, isOwner: true, isSudo: true, isPrimaryOwner: false }), false);
    assert.equal(isPrimaryOwnerContext({ sock: primary, isOwner: true, isPrimaryOwner: true }), true);
});
