'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');
const {
    handleStatusBroadcast,
    getAutoStatusSettings,
    getEffectiveStatusFlags,
    normalizePhoneJid,
    resolvePhoneJid,
    unwrapStatus,
} = require('../lib/statusManager');
const autoStatusPlugin = require('../plugins/autostatus');

const AUTHOR_LID = '123456789@lid';
const AUTHOR_PHONE = '250788123456@s.whatsapp.net';
const BOT_PHONE = '250700000000@s.whatsapp.net';
let nextStatusId = 0;

function preserveProperties(t, object, keys) {
    const previous = new Map(keys.map(key => [key, object[key]]));
    t.after(() => {
        for (const key of keys) {
            if (previous.get(key) === undefined) delete object[key];
            else object[key] = previous.get(key);
        }
    });
}

function setupStatusTest(t, flags = { seen: false, react: false }) {
    preserveProperties(t, global, [
        'autoStatusFlags', 'lidJidMap', 'lidPhoneCache', 'botJid', 'botNum', 'botLid',
    ]);
    preserveProperties(t, config, [
        'AUTO_STATUS_SEEN', 'AUTO_STATUS_REACT', 'AUTO_STATUS_REPLY',
        'CUSTOM_REACT_EMOJIS', 'Status_Saver', 'STATUS_REPLY',
    ]);

    config.AUTO_STATUS_SEEN = false;
    config.AUTO_STATUS_REACT = false;
    config.AUTO_STATUS_REPLY = false;
    config.CUSTOM_REACT_EMOJIS = '❤️';
    config.Status_Saver = 'false';
    config.STATUS_REPLY = 'false';
    global.autoStatusFlags = { ...flags };
    global.lidJidMap = new Map();
    global.lidPhoneCache = new Map();
    delete global.botJid;
    delete global.botNum;
    delete global.botLid;
}

function makeStatus(key = {}, message = { conversation: 'status test' }) {
    nextStatusId += 1;
    return {
        key: {
            id: `status-test-${process.pid}-${nextStatusId}`,
            remoteJid: 'status@broadcast',
            participant: AUTHOR_LID,
            fromMe: false,
            ...key,
        },
        message,
    };
}

function makeSock(overrides = {}) {
    const calls = { receipts: [], reads: [], sent: [] };
    const sock = {
        user: { id: '250700000000:3@s.whatsapp.net' },
        sendReceipt: async (...args) => { calls.receipts.push(args); },
        readMessages: async (...args) => { calls.reads.push(args); },
        sendMessage: async (...args) => { calls.sent.push(args); },
        ...overrides,
    };
    return { sock, calls };
}

test('normalizes phone JIDs without converting LID or broadcast identities', () => {
    assert.equal(
        normalizePhoneJid('250788123456:3@s.whatsapp.net'),
        AUTHOR_PHONE
    );
    assert.equal(normalizePhoneJid('250788123456'), AUTHOR_PHONE);
    assert.equal(normalizePhoneJid('123456789@lid'), null);
    assert.equal(normalizePhoneJid('123456789@g.us'), null);
    assert.equal(normalizePhoneJid('status@broadcast'), null);
    assert.equal(normalizePhoneJid('123456789@newsletter'), null);
});

test('resolves explicit phone fields and cached LID aliases', t => {
    setupStatusTest(t);
    assert.equal(resolvePhoneJid({
        participant: AUTHOR_LID,
        participantPn: '250788123456:2@s.whatsapp.net',
    }), AUTHOR_PHONE);

    global.lidPhoneCache.set('123456789', '250788123456');
    assert.equal(resolvePhoneJid({ participant: '123456789:4@lid' }), AUTHOR_PHONE);

    global.lidJidMap.set('987654321@lid', AUTHOR_PHONE);
    assert.equal(resolvePhoneJid({ participant: '987654321@lid' }), AUTHOR_PHONE);
    assert.equal(resolvePhoneJid({ participant: '111111111@lid' }), null);
});

test('runtime flags override config and null flags use config values', t => {
    setupStatusTest(t, { seen: 'true', react: 'false' });
    assert.deepEqual(getEffectiveStatusFlags(), { seen: true, react: false });

    global.autoStatusFlags = { seen: null, react: undefined };
    config.AUTO_STATUS_SEEN = true;
    config.AUTO_STATUS_REACT = true;
    assert.deepEqual(getEffectiveStatusFlags(), { seen: true, react: true });
    assert.equal(getAutoStatusSettings().autoviewStatus, 'true');
    assert.equal(getAutoStatusSettings().autoLikeStatus, 'true');
});

test('runtime Auto View ON overrides disabled config and sends a read receipt', async t => {
    setupStatusTest(t, { seen: true, react: false });
    const { sock, calls } = makeSock();
    const message = makeStatus();

    await handleStatusBroadcast(sock, message);

    assert.deepEqual(calls.receipts, [[
        'status@broadcast', AUTHOR_LID, [message.key.id], 'read',
    ]]);
    assert.equal(calls.reads.length, 0);
    assert.equal(calls.sent.length, 0);
    assert.equal(getAutoStatusSettings().autoviewStatus, 'true');
});

test('runtime Auto View OFF suppresses receipts even when config enables them', async t => {
    setupStatusTest(t, { seen: false, react: false });
    config.AUTO_STATUS_SEEN = true;
    const { sock, calls } = makeSock();

    await handleStatusBroadcast(sock, makeStatus());

    assert.equal(calls.receipts.length, 0);
    assert.equal(calls.reads.length, 0);
    assert.equal(calls.sent.length, 0);
});

test('Auto View falls back to readMessages when sendReceipt fails', async t => {
    setupStatusTest(t, { seen: true, react: false });
    const { sock, calls } = makeSock({
        sendReceipt: async () => { throw new Error('private receipt detail'); },
    });
    const message = makeStatus({ participantPn: AUTHOR_PHONE });

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.reads.length, 1);
    assert.deepEqual(calls.reads[0][0], [{
        remoteJid: 'status@broadcast',
        id: message.key.id,
        participant: AUTHOR_LID,
        fromMe: false,
    }]);
});

test('runtime Auto React ON uses only the resolved author phone JID', async t => {
    setupStatusTest(t, { seen: false, react: true });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const { sock, calls } = makeSock();
    const message = makeStatus({
        participantPn: AUTHOR_PHONE,
        senderPn: AUTHOR_PHONE,
        senderLid: AUTHOR_LID,
    });

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.sent.length, 1);
    const [jid, content, options] = calls.sent[0];
    assert.equal(jid, 'status@broadcast');
    assert.deepEqual(options, { statusJidList: [AUTHOR_PHONE] });
    assert.equal(content.react.key.remoteJid, 'status@broadcast');
    assert.equal(content.react.key.participant, AUTHOR_PHONE);
    assert.equal(content.react.key.fromMe, false);
    assert.equal('participantPn' in content.react.key, false);
    assert.equal('senderPn' in content.react.key, false);
    assert.equal('senderLid' in content.react.key, false);
    assert.equal(message.key.participant, AUTHOR_LID, 'the incoming key must not be mutated');
    assert.equal(getAutoStatusSettings().autoLikeStatus, 'true');
});

test('runtime Auto React OFF suppresses reactions when config enables them', async t => {
    setupStatusTest(t, { seen: false, react: false });
    config.AUTO_STATUS_REACT = true;
    const { sock, calls } = makeSock();

    await handleStatusBroadcast(sock, makeStatus({ participantPn: AUTHOR_PHONE }));

    assert.equal(calls.sent.length, 0);
    assert.equal(getAutoStatusSettings().autoLikeStatus, 'false');
});

test('unresolved LID authors skip reactions instead of sending invalid recipients', async t => {
    setupStatusTest(t, { seen: false, react: true });
    const { sock, calls } = makeSock();

    await handleStatusBroadcast(sock, makeStatus());

    assert.equal(calls.sent.length, 0);
});

test('own status echoes and status reactions do not trigger another reaction', async t => {
    setupStatusTest(t, { seen: false, react: true });
    const { sock, calls } = makeSock();

    await handleStatusBroadcast(sock, makeStatus({
        participant: BOT_PHONE,
        participantPn: BOT_PHONE,
        fromMe: true,
    }));
    await handleStatusBroadcast(sock, makeStatus({
        participant: BOT_PHONE,
        participantPn: BOT_PHONE,
        fromMe: false,
    }));
    await handleStatusBroadcast(sock, makeStatus(
        { participantPn: AUTHOR_PHONE },
        { reactionMessage: { text: '❤️', key: { id: 'original' } } }
    ));

    assert.equal(calls.sent.length, 0);
});

test('an own-status echo does not consume a later legitimate status ID', async t => {
    setupStatusTest(t, { seen: false, react: true });
    const { sock, calls } = makeSock();
    const ownEcho = makeStatus({
        participant: BOT_PHONE,
        participantPn: BOT_PHONE,
        fromMe: false,
    });
    const legitimate = makeStatus({
        id: ownEcho.key.id,
        participantPn: AUTHOR_PHONE,
    });

    await handleStatusBroadcast(sock, ownEcho);
    await handleStatusBroadcast(sock, legitimate);

    assert.equal(calls.sent.length, 1);
    assert.deepEqual(calls.sent[0][2], { statusJidList: [AUTHOR_PHONE] });
});

test('a bare bot LID fallback is not mistaken for a phone identity', async t => {
    setupStatusTest(t, { seen: false, react: true });
    global.botNum = '123456789';
    global.botLid = '987654321@lid';
    const authorPhone = '123456789@s.whatsapp.net';
    const { sock, calls } = makeSock({
        user: { id: '987654321:3@lid' },
    });

    await handleStatusBroadcast(sock, makeStatus({ participantPn: authorPhone }));

    assert.equal(calls.sent.length, 1);
    assert.deepEqual(calls.sent[0][2], { statusJidList: [authorPhone] });
});

test('status unwrapping keeps View Once content opaque', () => {
    const nested = makeStatus({}, {
        ephemeralMessage: {
            message: {
                deviceSentMessage: {
                    message: { conversation: 'nested status' },
                },
            },
        },
    });
    assert.equal(unwrapStatus(nested).msgType, 'conversation');

    const viewOnce = makeStatus({}, {
        ephemeralMessage: {
            message: {
                viewOnceMessageV2: {
                    message: { imageMessage: { caption: 'private' } },
                },
            },
        },
    });
    const unwrapped = unwrapStatus(viewOnce);
    assert.equal(unwrapped.msgType, 'viewOnceMessageV2');
    assert.ok(unwrapped.inner.viewOnceMessageV2);
    assert.equal(unwrapped.inner.imageMessage, undefined);
});

test('status diagnostics omit IDs, JIDs, message text, and raw errors', async t => {
    setupStatusTest(t, { seen: true, react: true });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const sensitive = {
        id: 'private-status-id',
        participant: AUTHOR_LID,
        phone: AUTHOR_PHONE,
        error: 'private error detail',
        text: 'private status text',
    };
    const { sock } = makeSock({
        sendReceipt: async () => { throw new Error(sensitive.error); },
        readMessages: async () => { throw new Error(sensitive.error); },
        sendMessage: async () => { throw new Error(sensitive.error); },
    });
    const message = makeStatus(
        { id: sensitive.id, participantPn: sensitive.phone },
        { conversation: sensitive.text }
    );
    const original = { log: console.log, warn: console.warn, error: console.error };
    const lines = [];
    for (const level of ['log', 'warn', 'error']) {
        console[level] = (...args) => lines.push(args.map(String).join(' '));
    }

    try {
        await handleStatusBroadcast(sock, message);
    } finally {
        Object.assign(console, original);
    }

    const output = lines.join('\n');
    for (const value of Object.values(sensitive)) {
        assert.equal(output.includes(value), false, `diagnostic output exposed ${value}`);
    }
});

test('owner controls parse wrapped commands and keep the settings panel in sync', async t => {
    setupStatusTest(t, { seen: true, react: false });
    const sent = [];
    const sock = { sendMessage: async (...args) => { sent.push(args); } };
    const context = { jid: 'owner@s.whatsapp.net', contextInfo: {} };
    const wrappedCommand = {
        message: {
            ephemeralMessage: {
                message: { conversation: '!autoview off' },
            },
        },
    };

    await autoStatusPlugin.run(sock, wrappedCommand, ['off'], context);
    assert.equal(global.autoStatusFlags.seen, false);
    assert.match(sent[0][1].text, /Auto View: OFF/);

    await autoStatusPlugin.run(sock, wrappedCommand, ['on'], {
        ...context,
        command: 'autoreact',
    });
    assert.equal(global.autoStatusFlags.react, true);

    await autoStatusPlugin.run(sock, wrappedCommand, [], {
        ...context,
        command: 'autostatus',
    });
    const panel = sent.at(-1)[1].text;
    assert.match(panel, /Auto View:/);
    assert.match(panel, /Auto Like:/);
    assert.match(panel, /runtime override/);
});
