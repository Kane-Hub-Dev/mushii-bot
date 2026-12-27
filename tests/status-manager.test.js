'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const config = require('../config');
const {
    handleStatusBroadcast,
    getIncomingStatusKind,
    isIncomingStatusMessage,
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
        readMessages: async keys => { calls.reads.push(keys); },
        sendMessage: async (...args) => { calls.sent.push(args); },
        ...overrides,
    };
    return { sock, calls };
}

test('detects Baileys 7.2 personal and group Status events independently of remoteJid', () => {
    const personal = {
        statusKind: 'personal',
        key: { id: 'personal-top-level', remoteJid: AUTHOR_PHONE, participant: AUTHOR_LID },
        message: { conversation: 'personal status' },
    };
    const group = {
        statusKind: 'group',
        key: { id: 'group-top-level', remoteJid: '12345-67890@g.us', participant: AUTHOR_LID },
        message: { groupStatusMessageV2: { message: { conversation: 'group status' } } },
    };
    const legacy = {
        key: { id: 'legacy-status', remoteJid: 'status@broadcast', participant: AUTHOR_LID },
        message: { conversation: 'legacy status' },
    };
    const channel = {
        statusKind: 'channel',
        key: { id: 'channel-status', remoteJid: '12345@newsletter' },
        message: { conversation: 'channel status' },
    };

    assert.equal(getIncomingStatusKind(personal), 'personal');
    assert.equal(isIncomingStatusMessage(personal), true);
    assert.equal(getIncomingStatusKind(group), 'group');
    assert.equal(isIncomingStatusMessage(group), true);
    assert.equal(getIncomingStatusKind(legacy), 'personal');
    assert.equal(isIncomingStatusMessage(legacy), true);
    assert.equal(getIncomingStatusKind(channel), null);
    assert.equal(isIncomingStatusMessage(channel), false);
    assert.equal(isIncomingStatusMessage({
        key: { remoteJid: '12345-67890@g.us' },
        message: { conversation: 'ordinary group message' },
    }), false);
});

test('new top-level personal Status uses its Baileys key for view and status reaction', async t => {
    setupStatusTest(t, { seen: true, react: true });
    const { sock, calls } = makeSock();
    const message = {
        statusKind: 'personal',
        key: {
            id: 'top-level-personal-status',
            remoteJid: AUTHOR_PHONE,
            participant: AUTHOR_LID,
            fromMe: false,
        },
        message: { conversation: 'new personal status' },
    };

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.reads.length, 1);
    assert.deepEqual(calls.reads[0], [{
        ...message.key,
        participant: AUTHOR_LID,
        fromMe: false,
    }]);
    assert.equal(calls.receipts.length, 0);
    assert.equal(calls.sent.length, 1);
    assert.equal(calls.sent[0][0], 'status@broadcast');
    assert.deepEqual(calls.sent[0][1].react.key, message.key);
    assert.equal(calls.sent[0][2], undefined);
});

test('new group Status is read and reacted to in its group context', async t => {
    setupStatusTest(t, { seen: true, react: true });
    const { sock, calls } = makeSock();
    const message = {
        statusKind: 'group',
        isGroupStatus: true,
        key: {
            id: 'top-level-group-status',
            remoteJid: '12345-67890@g.us',
            participant: AUTHOR_LID,
            fromMe: false,
        },
        message: {
            groupStatusMessageV2: {
                message: { conversation: 'new group status' },
            },
        },
    };

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.reads.length, 1);
    assert.deepEqual(calls.reads[0], [message.key]);
    assert.equal(calls.receipts.length, 0);
    assert.equal(calls.sent.length, 1);
    assert.equal(calls.sent[0][0], '12345-67890@g.us');
    assert.equal(calls.sent[0][1].react.key.participant, AUTHOR_LID);
    assert.deepEqual(calls.sent[0][2], { groupStatus: true });
});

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

test('runtime Auto View ON overrides disabled config and reads the original status key', async t => {
    setupStatusTest(t, { seen: true, react: false });
    const { sock, calls } = makeSock();
    const message = makeStatus();

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.reads.length, 1);
    assert.deepEqual(calls.reads[0], [{
        ...message.key,
        remoteJid: 'status@broadcast',
        fromMe: false,
    }]);
    assert.equal(calls.receipts.length, 0);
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

test('Auto View falls back to sendReceipt when readMessages fails', async t => {
    setupStatusTest(t, { seen: true, react: false });
    const { sock, calls } = makeSock({
        readMessages: async () => { throw new Error('private receipt detail'); },
    });
    const message = makeStatus({ participantPn: AUTHOR_PHONE });

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.receipts.length, 1);
    assert.deepEqual(calls.receipts[0], [
        'status@broadcast', AUTHOR_PHONE, [message.key.id], 'read',
    ]);
});

test('runtime Auto React ON uses the original status key without statusJidList', async t => {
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
    assert.equal(options, undefined);
    assert.deepEqual(content.react.key, message.key);
    assert.equal(content.react.key.participant, AUTHOR_LID);
    assert.equal(content.react.key.participantPn, AUTHOR_PHONE);
    assert.equal(content.react.key.senderPn, AUTHOR_PHONE);
    assert.equal(content.react.key.senderLid, AUTHOR_LID);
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

test('LID authors can be reacted to using the original status key without a phone map', async t => {
    setupStatusTest(t, { seen: false, react: true });
    const { sock, calls } = makeSock();
    const message = makeStatus();

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.sent.length, 1);
    assert.equal(calls.sent[0][0], 'status@broadcast');
    assert.equal(calls.sent[0][2], undefined);
    assert.deepEqual(calls.sent[0][1].react.key, message.key);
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
    assert.equal(calls.sent[0][2], undefined);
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
    assert.equal(calls.sent[0][2], undefined);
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
    // The plugin must route replies through the LID-aware safeSend helper,
    // never a raw sock.sendMessage.
    const safeSend = async (content, opts) => { sent.push({ content, opts }); return { id: 'x' }; };
    const sock = { sendMessage: async () => { throw new Error('must use safeSend'); } };
    const context = { jid: 'owner@s.whatsapp.net', contextInfo: {}, safeSend };
    const wrappedCommand = {
        message: {
            ephemeralMessage: {
                message: { conversation: '!autoview off' },
            },
        },
    };

    await autoStatusPlugin.run(sock, wrappedCommand, ['off'], context);
    assert.equal(global.autoStatusFlags.seen, false);
    assert.match(sent[0].content.text, /Auto View: OFF/);
    assert.equal(sent[0].opts.quoted, wrappedCommand);

    await autoStatusPlugin.run(sock, wrappedCommand, ['on'], {
        ...context,
        command: 'autoreact',
    });
    assert.equal(global.autoStatusFlags.react, true);

    await autoStatusPlugin.run(sock, wrappedCommand, [], {
        ...context,
        command: 'autostatus',
    });
    const panel = sent.at(-1).content.text;
    assert.match(panel, /Auto View:/);
    assert.match(panel, /Auto Like:/);
    assert.match(panel, /runtime override/);
});

// ─── Requirements: senderLid identification + diagnostics + failure handling ───

test('resolves phone JID from a key carrying only senderLid via existing LID mappings', t => {
    setupStatusTest(t);
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    assert.equal(resolvePhoneJid({ senderLid: AUTHOR_LID }), AUTHOR_PHONE);
    // An unmapped LID must resolve to null (no phone guessed from the LID itself).
    assert.equal(resolvePhoneJid({ senderLid: '987654321:5@lid' }), null);
    // The bare-phone cache form used by some keys must also resolve.
    global.lidPhoneCache.set('987654321', '250788123456');
    assert.equal(resolvePhoneJid({ senderLid: '987654321:5@lid' }), AUTHOR_PHONE);
});

test('statuses carrying only a sender LID are processed (not silently discarded)', async t => {
    setupStatusTest(t, { seen: true, react: true });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const { sock, calls } = makeSock();
    const message = {
        key: { id: 'lid-only-1', remoteJid: 'status@broadcast', senderLid: AUTHOR_LID, fromMe: false },
        message: { conversation: 'lid status' },
    };

    await handleStatusBroadcast(sock, message);

    // A sender-LID status without an alternate key is read using its LID participant.
    assert.equal(calls.reads.length, 1);
    assert.equal(calls.reads[0][0].participant, AUTHOR_LID);
    assert.equal(calls.receipts.length, 0);
    // Reaction uses the original key, without a statusJidList option.
    assert.equal(calls.sent.length, 1);
    assert.equal(calls.sent[0][2], undefined);
    assert.equal(calls.sent[0][1].react.key.participant, AUTHOR_LID);
});

test('AutoView ON sends a read receipt for a sender-LID status', async t => {
    setupStatusTest(t, { seen: true, react: false });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const { sock, calls } = makeSock();
    const message = {
        key: { id: 'lid-view-1', remoteJid: 'status@broadcast', senderLid: AUTHOR_LID, fromMe: false },
        message: { conversation: 'lid status' },
    };

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.reads.length, 1);
    assert.equal(calls.reads[0][0].participant, AUTHOR_LID);
    assert.equal(calls.receipts.length, 0);
    assert.equal(calls.sent.length, 0);
});

test('participantAlt is preferred for AutoView receipts and phone resolution', async t => {
    setupStatusTest(t, { seen: true, react: false });
    const { sock, calls } = makeSock();
    const message = makeStatus({
        participant: AUTHOR_LID,
        participantAlt: AUTHOR_PHONE,
    });

    assert.equal(resolvePhoneJid(message.key), AUTHOR_PHONE);
    await handleStatusBroadcast(sock, message);

    assert.equal(calls.reads.length, 1);
    assert.equal(calls.reads[0][0].participant, AUTHOR_PHONE);
    assert.equal(calls.receipts.length, 0);
});

test('AutoView OFF sends no receipt even when config enables viewing', async t => {
    setupStatusTest(t, { seen: false, react: false });
    config.AUTO_STATUS_SEEN = true;
    const { sock, calls } = makeSock();
    const message = {
        key: { id: 'lid-off-1', remoteJid: 'status@broadcast', senderLid: AUTHOR_LID, fromMe: false },
        message: { conversation: 'lid status' },
    };

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.receipts.length, 0);
    assert.equal(calls.reads.length, 0);
    assert.equal(calls.sent.length, 0);
});

test('AutoReact ON sends a reaction to the resolved phone for a sender-LID status', async t => {
    setupStatusTest(t, { seen: false, react: true });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const { sock, calls } = makeSock();
    const message = {
        key: { id: 'lid-react-1', remoteJid: 'status@broadcast', senderLid: AUTHOR_LID, fromMe: false },
        message: { conversation: 'lid status' },
    };

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.sent.length, 1);
    assert.equal(calls.sent[0][0], 'status@broadcast');
    assert.equal(calls.sent[0][2], undefined);
    assert.equal(calls.sent[0][1].react.key.participant, AUTHOR_LID);
    assert.equal(calls.sent[0][1].react.key.senderLid, AUTHOR_LID);
});

test('AutoReact OFF sends no reaction even when config enables reacting', async t => {
    setupStatusTest(t, { seen: false, react: false });
    config.AUTO_STATUS_REACT = true;
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const { sock, calls } = makeSock();
    const message = {
        key: { id: 'lid-react-off-1', remoteJid: 'status@broadcast', senderLid: AUTHOR_LID, fromMe: false },
        message: { conversation: 'lid status' },
    };

    await handleStatusBroadcast(sock, message);

    assert.equal(calls.sent.length, 0);
});

test('handler reports a view failure without throwing when Baileys rejects both receipt and read', async t => {
    setupStatusTest(t, { seen: true, react: false });
    let readAttempts = 0;
    const { sock, calls } = makeSock({
        readMessages: async () => { readAttempts += 1; throw new Error('private read detail'); },
        sendReceipt: async () => { throw new Error('private receipt detail'); },
    });
    // must not throw
    await handleStatusBroadcast(sock, makeStatus({ participantPn: AUTHOR_PHONE }));
    assert.equal(readAttempts, 1, 'primary readMessages was attempted');
    assert.equal(calls.receipts.length, 0, 'fallback receipt was rejected');
    assert.equal(calls.sent.length, 0);
});

test('handler reports a reaction failure without throwing when sendMessage rejects', async t => {
    setupStatusTest(t, { seen: false, react: true });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const { sock, calls } = makeSock({
        sendMessage: async () => { throw new Error('private reaction detail'); },
    });
    // must not throw
    await handleStatusBroadcast(sock, makeStatus({
        participantPn: AUTHOR_PHONE,
        senderLid: AUTHOR_LID,
    }));
    assert.equal(calls.sent.length, 0, 'no successful reaction was recorded');
});

test('diagnostics report event receipt, enabled features, and resolution without PII', async t => {
    setupStatusTest(t, { seen: true, react: true });
    global.lidJidMap.set(AUTHOR_LID, AUTHOR_PHONE);
    const lines = [];
    const original = { log: console.log, warn: console.warn, error: console.error };
    for (const level of ['log', 'warn', 'error']) {
        console[level] = (...args) => lines.push(args.map(String).join(' '));
    }
    const { sock } = makeSock();
    await handleStatusBroadcast(sock, makeStatus(
        { participantPn: AUTHOR_PHONE, senderLid: AUTHOR_LID },
        { conversation: 'private text' }
    ));
    Object.assign(console, original);

    const output = lines.join('\n');
    assert.match(output, /STATUS EVENT RECEIVED/);
    assert.match(output, /view=true react=true/);
    assert.match(output, /SENDER RESOLVED=true/);
    assert.match(output, /VIEW OK/);
    assert.match(output, /REACT OK/);
    assert.match(output, /PROCESSED view=true react=true/);
    // No phone numbers, LIDs, status ids, or message text must leak.
    for (const pii of [AUTHOR_PHONE, AUTHOR_LID, '250788123456', 'private text', 'lid-only', 'lid-react']) {
        assert.equal(output.includes(pii), false, `diagnostic output exposed ${pii}`);
    }
});

test('managed accounts read AutoView and AutoLike only from their own settings',t=>{
 setupStatusTest(t,{seen:true,react:true});
 config.AUTO_STATUS_SEEN=true; config.AUTO_STATUS_REACT=true;
 const work={isManagedAccount:true,getSettings:()=>({autoView:true,autoLike:false})};
 const personal={isManagedAccount:true,getSettings:()=>({autoView:false,autoLike:true})};
 assert.deepEqual(getEffectiveStatusFlags(work),{seen:true,react:false});
 assert.deepEqual(getEffectiveStatusFlags(personal),{seen:false,react:true});
});
test('managed Status handling ignores primary globals and deduplicates independently per socket',async t=>{
 setupStatusTest(t,{seen:true,react:true});
 config.AUTO_STATUS_SEEN=true; config.AUTO_STATUS_REACT=true;
 const disabled=makeSock(),enabled=makeSock();
 const off={isManagedAccount:true,getSettings:()=>({autoView:false,autoLike:false,autoStatusReply:false})};
 const on={isManagedAccount:true,getSettings:()=>({autoView:true,autoLike:true,autoStatusReply:false})};
 const same=makeStatus({id:'shared-between-managed-accounts'});
 await handleStatusBroadcast(disabled.sock,same,undefined,off);
 await handleStatusBroadcast(enabled.sock,same,undefined,on);
 assert.equal(disabled.calls.reads.length,0); assert.equal(disabled.calls.sent.length,0);
 assert.equal(enabled.calls.reads.length,1); assert.equal(enabled.calls.sent.length,1);
});

test('managed Status replies use only their own reply switch',async t=>{
 setupStatusTest(t,{seen:false,react:false});
 config.AUTO_STATUS_REPLY=true;
 const blocked=makeSock();
 await handleStatusBroadcast(blocked.sock,makeStatus({participantPn:AUTHOR_PHONE}),undefined,{
  isManagedAccount:true,getSettings:()=>({autoView:false,autoLike:false,autoStatusReply:false})
 });
 assert.equal(blocked.calls.sent.length,0);
 config.AUTO_STATUS_REPLY=false;
 const allowed=makeSock();
 await handleStatusBroadcast(allowed.sock,makeStatus({participantPn:AUTHOR_PHONE}),undefined,{
  isManagedAccount:true,getSettings:()=>({autoView:false,autoLike:false,autoStatusReply:true})
 });
 assert.equal(allowed.calls.sent.length,1);
 assert.equal(allowed.calls.sent[0][0],AUTHOR_PHONE);
});
