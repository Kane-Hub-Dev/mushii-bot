'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createAccountMessageHandler, attachAccountMessageHandler } = require('../lib/account-message-handler');

function makeMessage(id, remoteJid = '250788123456@s.whatsapp.net', options = {}) {
    return {
        key: { id, remoteJid, fromMe: Boolean(options.fromMe), participant: options.participant },
        message: options.empty ? undefined : { conversation: options.text || '.ping' },
        messageTimestamp: options.timestamp || 0,
        statusKind: options.statusKind,
    };
}

test('dispatches private, group and self-sent messages through the receiving socket', async () => {
    const calls = [];
    const first = { name: 'first-account' };
    const second = { name: 'second-account' };
    const dispatch = createAccountMessageHandler({ handleMessages: async (sock, message) => calls.push({ sock, id: message.key.id }) });
    await dispatch(first, { messages: [
        makeMessage('private'),
        makeMessage('group', '12345@g.us'),
        makeMessage('self', '250700000001@s.whatsapp.net', { fromMe: true })
    ] });
    await dispatch(second, { messages: [makeMessage('other')] });
    assert.deepEqual(calls, [
        { sock: first, id: 'private' }, { sock: first, id: 'group' },
        { sock: first, id: 'self' }, { sock: second, id: 'other' }
    ]);
});

test('ignores status, newsletter, broadcast, unsupported JIDs and stale messages', async () => {
    let calls = 0;
    const now = Date.UTC(2026, 11, 27, 10, 0, 0);
    const dispatch = createAccountMessageHandler({ handleMessages: async () => { calls++; }, now: () => now });
    await dispatch({}, { messages: [
        makeMessage('status', 'status@broadcast'),
        makeMessage('channel', '123@newsletter'),
        makeMessage('broadcast', '123@broadcast'),
        makeMessage('unsupported', '123@unknown'),
        makeMessage('top-level-status', '250788123456@s.whatsapp.net', { statusKind: 'personal' }),
        makeMessage('stale', '250788123456@s.whatsapp.net', { timestamp: Math.floor((now - 6 * 60 * 1000) / 1000) })
    ] });
    assert.equal(calls, 0);
});

test('empty stubs do not poison deduplication and duplicate content executes once', async () => {
    const ids = [];
    const dispatch = createAccountMessageHandler({ handleMessages: async (sock, message) => ids.push(message.key.id) });
    const stub = { key: { id: 'same', remoteJid: '250788123456@s.whatsapp.net' }, message: undefined };
    const real = makeMessage('same');
    await dispatch({}, { messages: [stub] });
    await dispatch({}, { messages: [real, real] });
    assert.deepEqual(ids, ['same']);
});

test('listener cleanup detaches the messages.upsert event handler', () => {
    const ev = new EventEmitter();
    const sock = { ev };
    const detach = attachAccountMessageHandler(sock, { handleMessages: async () => {} });
    assert.equal(ev.listenerCount('messages.upsert'), 1);
    detach();
    assert.equal(ev.listenerCount('messages.upsert'), 0);
});
