'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('node:events');

const { parseVCardContacts, normalizePhoneNumber } = require('../lib/vcard-contacts');

const {
    createAutoStatusPublisher,
    DEFAULT_VIDEO_CAPTION,
    getKigaliClock,
    getStatusJidList,
    normalizeStatusJid,
    isValidTime,
    MAX_IMPORTED_CONTACTS,
} = require('../lib/auto-status-publisher');

function makeStatusSocket(sent, ackAttrs = {}) {
    const ws = new EventEmitter();
    let sequence = 0;
    return {
        ws,
        user: { id: '250700000000@s.whatsapp.net' },
        sendMessage: async (jid, content, options = {}) => {
            const id = 'MUSHII_STATUS_' + (++sequence);
            sent.push({ jid, content, options });
            queueMicrotask(() => {
                ws.emit('CB:ack,class:message', {
                    tag: 'ack',
                    attrs: { from: jid, id, ...ackAttrs },
                });
            });
            return { key: { remoteJid: jid, fromMe: true, id } };
        },
    };
}

test('defaults to an enabled English evening text rotation at 23:00 Kigali time', t => {
    const publisher = makePublisher(t);
    const state = publisher.getState();
    assert.equal(state.textTime, '23:00');
    assert.equal(state.textEnabled, true);
    assert.equal(state.texts.length, 7);
    assert.deepEqual(state.texts, [
        'As this day comes to an end, be thankful for the good moments and the lessons. Good night. 🌙',
        'Small steps still move you forward. Keep going, even when progress feels slow. 🌱',
        'Leave today’s worries behind. Tomorrow is a fresh opportunity to begin again. ✨',
        'May your night be calm, your heart be grateful, and your dreams be filled with hope. 🙏',
        'You did what you could today. Rest well and give tomorrow a fresh start. 🌙',
        'Stay consistent. Every day is another chance to become better than yesterday. 💪',
        'Thank You, God, for today’s blessings. Grant us peace tonight and strength for tomorrow. 🙏',
    ]);
});

test('clearing the evening rotation stays cleared after a reload', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-autostatus-clear-text-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const options = { dataDir: dir, assetDir: path.join(dir, 'empty'), setInterval: () => ({ unref() {} }), clearInterval: () => {}, log: () => {} };
    const publisher = createAutoStatusPublisher(options);
    publisher.clearTexts();
    const restored = createAutoStatusPublisher(options);
    assert.equal(restored.getState().texts.length, 0);
    assert.equal(restored.getState().textEnabled, false);
});

test('normalizes PN and LID recipient JIDs and strips device suffixes', () => {
    assert.equal(normalizeStatusJid('250700000000:4@s.whatsapp.net'), '250700000000@s.whatsapp.net');
    assert.equal(normalizeStatusJid('123456789:8@lid'), '123456789@lid');
    assert.equal(normalizeStatusJid('status@broadcast'), null);
    assert.equal(normalizeStatusJid('123@g.us'), null);
});

test('Status audience resolves synced PN contacts to LIDs and never mixes namespaces for a LID account', async t => {
    const previousContacts = global.mushiiStatusContacts;
    const previousLidMap = global.lidJidMap;
    const previousPhoneCache = global.lidPhoneCache;
    t.after(() => {
        if (previousContacts === undefined) delete global.mushiiStatusContacts;
        else global.mushiiStatusContacts = previousContacts;
        if (previousLidMap === undefined) delete global.lidJidMap;
        else global.lidJidMap = previousLidMap;
        if (previousPhoneCache === undefined) delete global.lidPhoneCache;
        else global.lidPhoneCache = previousPhoneCache;
    });

    global.mushiiStatusContacts = new Set([
        '1111111111@s.whatsapp.net',
        '1111111111@lid',
        '2222222222@lid',
        '250700000000@lid',
        '250700000001@lid',
        '3333333333@s.whatsapp.net',
    ]);

    global.mushiiImportedStatusContacts = new Set(['+250700000001', '+250700000002']);
    global.lidPhoneCache = new Map([
        ['250700000001@lid', '250700000001'],
        ['250700000000@lid', '250700000000'],
    ]);
    const sock = {
        user: {
            id: '250700000000:10@s.whatsapp.net',
            lid: '250700000000@lid',
        },
        signalRepository: {
            lidMapping: {
                getLIDForPN: async jid => ({
                    '1111111111@s.whatsapp.net': '1111111111:2@lid',
                    '3333333333@s.whatsapp.net': null,
                    '250700000001@s.whatsapp.net': '250700000001@lid',
                    '250700000002@s.whatsapp.net': null,
                })[jid] || null,
            },
        },
    };

    const recipients = await getStatusJidList(sock);
    assert.deepEqual(recipients, [
        '1111111111@lid',
        '2222222222@lid',
        '250700000001@lid',
        '250700000000@lid',
    ]);
    assert.ok(recipients.every(jid => jid.endsWith('@lid')));
    assert.equal(global.mushiiStatusUnresolvedContacts, 2);
    assert.deepEqual(global.mushiiStatusAudienceStats, {
        importedTotal: 2,
        importedReady: 1,
        importedUnresolved: 1,
        syncedContacts: 6,
        audienceRecipients: 3,
        selfIncluded: true,
        addressingMode: 'LID',
        lookupMode: 'cached+synced-live',
    });
    delete global.mushiiImportedStatusContacts;
});
test('resolves imported VCF numbers through MUSHII persisted LID-to-phone cache', async t => {
    const previousContacts = global.mushiiStatusContacts;
    const previousImported = global.mushiiImportedStatusContacts;
    const previousLidCache = global.lidPhoneCache;
    const previousLidMap = global.lidJidMap;
    t.after(() => {
        if (previousContacts === undefined) delete global.mushiiStatusContacts;
        else global.mushiiStatusContacts = previousContacts;
        if (previousImported === undefined) delete global.mushiiImportedStatusContacts;
        else global.mushiiImportedStatusContacts = previousImported;
        if (previousLidCache === undefined) delete global.lidPhoneCache;
        else global.lidPhoneCache = previousLidCache;
        if (previousLidMap === undefined) delete global.lidJidMap;
        else global.lidJidMap = previousLidMap;
    });

    global.mushiiStatusContacts = new Set();
    global.mushiiImportedStatusContacts = new Set(['+250700000001', '+250700000002']);
    global.lidPhoneCache = new Map([
        ['250700000001@lid', '250700000001'],
        ['250700000000@lid', '250700000000'],
    ]);
    delete global.lidJidMap;

    const sock = {
        user: {
            id: '250700000000:10@s.whatsapp.net',
            lid: '250700000000@lid',
        },
        signalRepository: { lidMapping: {} },
    };

    const recipients = await getStatusJidList(sock);
    assert.deepEqual(recipients, [
        '250700000001@lid',
        '250700000000@lid',
    ]);
    assert.equal(global.mushiiStatusUnresolvedContacts, 1);
    assert.deepEqual(global.mushiiStatusAudienceStats, {
        importedTotal: 2,
        importedReady: 1,
        importedUnresolved: 1,
        syncedContacts: 0,
        audienceRecipients: 1,
        selfIncluded: true,
        addressingMode: 'LID',
        lookupMode: 'cached+synced-live',
    });
});

test('cache-only Status audience preview avoids live lookups for large VCF imports', async t => {
    const previousContacts = global.mushiiStatusContacts;
    const previousImported = global.mushiiImportedStatusContacts;
    const previousLidCache = global.lidPhoneCache;
    const previousLidMap = global.lidJidMap;
    t.after(() => {
        if (previousContacts === undefined) delete global.mushiiStatusContacts;
        else global.mushiiStatusContacts = previousContacts;
        if (previousImported === undefined) delete global.mushiiImportedStatusContacts;
        else global.mushiiImportedStatusContacts = previousImported;
        if (previousLidCache === undefined) delete global.lidPhoneCache;
        else global.lidPhoneCache = previousLidCache;
        if (previousLidMap === undefined) delete global.lidJidMap;
        else global.lidJidMap = previousLidMap;
    });

    global.mushiiStatusContacts = new Set(['250700000010@s.whatsapp.net']);
    global.mushiiImportedStatusContacts = new Set([
        '+250700000010',
        ...Array.from({ length: 11000 }, (_, index) => '+2507' + String(10000000 + index)),
    ]);
    global.lidPhoneCache = new Map([
        ['250700000010@lid', '250700000010'],
        ['250700000000@lid', '250700000000'],
    ]);
    global.lidJidMap = new Map();
    let liveLookups = 0;
    const sock = {
        user: { id: '250700000000@s.whatsapp.net', lid: '250700000000@lid' },
        signalRepository: {
            lidMapping: {
                getLIDForPN: async () => {
                    liveLookups++;
                    return null;
                },
            },
        },
    };

    const recipients = await getStatusJidList(sock, { allowLiveLookup: false });
    assert.deepEqual(recipients, ['250700000010@lid', '250700000000@lid']);
    assert.equal(liveLookups, 0);
    assert.deepEqual(global.mushiiStatusAudienceStats, {
        importedTotal: 11001,
        importedReady: 1,
        importedUnresolved: 11000,
        syncedContacts: 1,
        audienceRecipients: 1,
        selfIncluded: true,
        addressingMode: 'LID',
        lookupMode: 'cached-only',
    });
});

function makePublisher(t, options = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-autostatus-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return createAutoStatusPublisher({
        dataDir: dir,
        getStatusJidList: async () => ['250700000000@lid', '250711111111@lid'],
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
        ...options,
    });
}

test('normalizes Rwanda local and international phone numbers', () => {
    assert.equal(normalizePhoneNumber('0788 123 456'), '+250788123456');
    assert.equal(normalizePhoneNumber('788123456'), '+250788123456');
    assert.equal(normalizePhoneNumber('+1 (202) 555-0123'), '+12025550123');
    assert.equal(normalizePhoneNumber('tel:+44 20 7123 4567'), '+442071234567');
    assert.equal(normalizePhoneNumber('123'), null);
});

test('parses and deduplicates phone numbers from folded VCF cards', () => {
    const vcf = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'FN:Test Contact',
        'TEL;TYPE=CELL:+250 788 123 456',
        'TEL;TYPE=HOME:0788-123-456',
        'END:VCARD',
        'BEGIN:VCARD',
        'VERSION:4.0',
        'FN:Another Contact',
        'item1.TEL;TYPE=cell:tel:+1-202-555-0123',
        'END:VCARD',
    ].join('\r\n');
    const parsed = parseVCardContacts(vcf);
    assert.equal(parsed.cards, 2);
    assert.deepEqual(parsed.numbers, ['+250788123456', '+12025550123']);
    assert.equal(parsed.phoneFields, 3);
    assert.equal(parsed.skipped, 0);
});

test('Kigali clock uses the configured local timezone', () => {
    const clock = getKigaliClock(new Date('2026-12-19T16:00:00.000Z'));
    assert.deepEqual(clock, { date: '2026-12-19', time: '18:00' });
});

test('posting times accept valid 24-hour HH:MM values only', () => {
    assert.equal(isValidTime('18:00'), true);
    assert.equal(isValidTime('00:05'), true);
    assert.equal(isValidTime('24:00'), false);
    assert.equal(isValidTime('6pm'), false);
});

test('video and text statuses post at their separate daily times and do not repeat that day', async t => {
    const publisher = makePublisher(t, { random: () => 0.8 });
    const sent = [];
    const sock = makeStatusSocket(sent);

    publisher.saveVideo(Buffer.from('sample video bytes'));
    publisher.addText('Have a peaceful evening 🌙');
    publisher.addText('Keep moving forward 🌱');
    publisher.attach(sock);

    assert.equal(publisher.getState().videoTime, '06:00');
    const beforeVideo = await publisher.tick(new Date('2026-12-19T03:59:00.000Z'));
    assert.deepEqual(beforeVideo, []);

    const videoOnly = await publisher.tick(new Date('2026-12-19T04:00:00.000Z'));
    assert.deepEqual(videoOnly, ['video']);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, 'status@broadcast');
    assert.ok(sent[0].content.video.url.endsWith('daily-video.mp4'));
    assert.equal(sent[0].options.broadcast, true);
    assert.deepEqual(sent[0].options.statusJidList, ['250700000000@lid', '250711111111@lid']);

    const textOnly = await publisher.tick(new Date('2026-12-19T21:00:00.000Z'));
    assert.deepEqual(textOnly, ['text']);
    assert.equal(sent.length, 2);
    assert.equal(sent[1].content.text, 'Have a peaceful evening 🌙');

    const duplicate = await publisher.tick(new Date('2026-12-19T21:30:00.000Z'));
    assert.deepEqual(duplicate, []);
    assert.equal(sent.length, 2);
    publisher.stop();
});

test('persists imported VCF contact numbers without storing names', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-vcf-import-'));
    const previousImported = global.mushiiImportedStatusContacts;
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
        if (previousImported === undefined) delete global.mushiiImportedStatusContacts;
        else global.mushiiImportedStatusContacts = previousImported;
    });
    const options = {
        dataDir: dir,
        assetDir: path.join(dir, 'empty-assets'),
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    };
    const publisher = createAutoStatusPublisher(options);
    const result = publisher.importContacts(['+250788123456', '0788123456', '+12025550123', 'bad']);
    assert.deepEqual(result, { added: 2, total: 2, skipped: 1 });
    assert.equal(publisher.getState().importedContacts, 2);

    const restored = createAutoStatusPublisher(options);
    assert.equal(restored.getState().importedContacts, 2);
    assert.deepEqual([...global.mushiiImportedStatusContacts].sort(), ['+12025550123', '+250788123456']);
    restored.clearImportedContacts();
    assert.equal(restored.getState().importedContacts, 0);
});
test('previews VCF capacity and rejects over-limit imports without partial changes', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-vcf-limit-'));
    const previousImported = global.mushiiImportedStatusContacts;
    t.after(() => {
        fs.rmSync(dir, { recursive: true, force: true });
        if (previousImported === undefined) delete global.mushiiImportedStatusContacts;
        else global.mushiiImportedStatusContacts = previousImported;
    });

    const options = {
        dataDir: dir,
        assetDir: path.join(dir, 'empty-assets'),
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    };
    const publisher = createAutoStatusPublisher(options);
    const existingNumbers = Array.from(
        { length: MAX_IMPORTED_CONTACTS - 1 },
        (_, index) => '+1' + String(2_000_000_000 + index)
    );
    const initial = publisher.importContacts(existingNumbers);
    assert.equal(initial.total, MAX_IMPORTED_CONTACTS - 1);

    const additions = ['+12010000001', '+12010000002'];
    const preview = publisher.previewContacts(additions);
    assert.deepEqual(preview, {
        valid: 2,
        added: 2,
        total: MAX_IMPORTED_CONTACTS - 1,
        projectedTotal: MAX_IMPORTED_CONTACTS + 1,
        skipped: 0,
        limit: MAX_IMPORTED_CONTACTS,
        exceedsLimit: true,
    });

    assert.throws(
        () => publisher.importContacts(additions),
        /Nothing was imported/
    );
    assert.equal(publisher.getState().importedContacts, MAX_IMPORTED_CONTACTS - 1);

    const restored = createAutoStatusPublisher(options);
    assert.equal(restored.getState().importedContacts, MAX_IMPORTED_CONTACTS - 1);
});

test('daily posting markers persist after a new publisher instance is created', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-autostatus-persist-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const options = {
        dataDir: dir,
        getStatusJidList: async () => ['250700000000@lid', '250711111111@lid'],
        // Isolate this persistence test from the repository's real fixed video asset.
        assetDir: path.join(dir, 'empty-project-assets'),
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    };
    const first = createAutoStatusPublisher(options);
    const sent = [];
    const sock = makeStatusSocket(sent);
    first.addText('Daily thought');
    first.setTime('text', '18:00');
    first.attach(sock);
    await first.tick(new Date('2026-12-19T16:00:00.000Z'));
    first.stop();

    const second = createAutoStatusPublisher(options);
    second.attach(sock);
    const again = await second.tick(new Date('2026-12-19T17:00:00.000Z'));
    assert.deepEqual(again, []);
    assert.equal(sent.length, 1);
    second.stop();
});

test('migrates the old 18:00 default video time to 06:00 Kigali time', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-autostatus-migrate-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    fs.writeFileSync(path.join(dir, 'auto-status-publisher.json'), JSON.stringify({
        videoTime: '18:00',
        textTime: '19:00',
        videoEnabled: true,
    }));

    const publisher = createAutoStatusPublisher({
        dataDir: dir,
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    });
    assert.equal(publisher.getState().videoTime, '06:00');
    assert.equal(publisher.getState().textTime, '23:00');
    assert.equal(publisher.getState().textEnabled, true);
    assert.equal(publisher.getState().texts.length, 7);
});

test('does not report success when WhatsApp rejects the Status with smax-invalid 479', async t => {
    const publisher = makePublisher(t);
    const sent = [];
    const sock = makeStatusSocket(sent, { error: '479' });
    publisher.saveVideo(Buffer.from('sample video bytes'));

    await assert.rejects(
        publisher.postNow('video', sock),
        /error 479 \(smax-invalid\)/
    );
    assert.equal(sent.length, 1);
});

test('reports recipient address types when WhatsApp rejects a Status with error 400', async t => {
    const publisher = makePublisher(t);
    const sent = [];
    const sock = makeStatusSocket(sent, { error: '400' });
    publisher.saveVideo(Buffer.from('sample video bytes'));

    await assert.rejects(
        publisher.postNow('video', sock),
        /server error 400\. Status recipients: 0 PN, 2 LID\./
    );
    assert.equal(sent.length, 1);
});

test('tracks unique read receipts for the most recently posted own Status', async t => {
    const publisher = makePublisher(t);
    const sent = [];
    const sock = makeStatusSocket(sent);
    publisher.saveVideo(Buffer.from('sample video bytes'));
    const result = await publisher.postNow('video', sock);

    assert.equal(result.messageId, 'MUSHII_STATUS_1');
    assert.equal(publisher.getStatusViewStats().viewerCount, 0);
    assert.equal(publisher.recordStatusViewReceipt(
        { remoteJid: 'status@broadcast', id: result.messageId, fromMe: true },
        { userJid: '123456789@lid', readTimestamp: 1766180000 }
    ), true);
    assert.equal(publisher.recordStatusViewReceipt(
        { remoteJid: 'status@broadcast', id: result.messageId, fromMe: true },
        { userJid: '123456789@lid', readTimestamp: 1766180001 }
    ), false);
    assert.equal(publisher.getStatusViewStats().viewerCount, 1);
    assert.equal(publisher.recordStatusViewReceipt(
        { remoteJid: 'status@broadcast', id: result.messageId, fromMe: true },
        { userJid: '987654321@lid', receiptTimestamp: 1766180002 }
    ), false);
});

test('rejects Status posting when WhatsApp does not acknowledge the send', async t => {
    const publisher = makePublisher(t, { statusAckTimeoutMs: 5 });
    const sent = [];
    const ws = new EventEmitter();
    const sock = {
        ws,
        sendMessage: async (jid, content, options) => {
            sent.push({ jid, content, options });
            return { key: { remoteJid: jid, fromMe: true, id: 'MUSHII_NO_ACK' } };
        },
    };
    publisher.saveVideo(Buffer.from('sample video bytes'));

    await assert.rejects(publisher.postNow('video', sock), /not confirmed/);
});

test('a fixed project video auto-enables and posts daily without a setup command', async t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-fixed-status-'));
    const dataDir = path.join(root, 'data');
    const assetDir = path.join(root, 'assets', 'auto-status');
    fs.mkdirSync(assetDir, { recursive: true });
    const fixedVideo = path.join(assetDir, 'daily-video.mp4');
    fs.writeFileSync(fixedVideo, Buffer.from('fixed video asset'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));

    const publisher = createAutoStatusPublisher({
        dataDir,
        assetDir,
        getStatusJidList: async () => ['250700000000@lid', '250711111111@lid'],
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    });
    const sent = [];
    const sock = makeStatusSocket(sent);

    assert.equal(publisher.getState().videoEnabled, true);
    assert.equal(publisher.getState().videoSource, 'fixed asset');
    publisher.attach(sock);

    const posted = await publisher.tick(new Date('2026-12-19T04:00:00.000Z'));
    assert.deepEqual(posted, ['video']);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, 'status@broadcast');
    assert.equal(sent[0].content.video.url, fixedVideo);
    assert.equal(sent[0].content.caption, DEFAULT_VIDEO_CAPTION);
    assert.equal(sent[0].options.broadcast, true);
    publisher.stop();
});

test('isolated Status audience reads only managed account contacts and mappings',async t=>{
 const previousContacts=global.mushiiStatusContacts,previousImported=global.mushiiImportedStatusContacts;
 const previousStats=global.mushiiStatusAudienceStats,previousUnresolved=global.mushiiStatusUnresolvedContacts;
 t.after(()=>{
  if(previousContacts===undefined)delete global.mushiiStatusContacts;else global.mushiiStatusContacts=previousContacts;
  if(previousImported===undefined)delete global.mushiiImportedStatusContacts;else global.mushiiImportedStatusContacts=previousImported;
  if(previousStats===undefined)delete global.mushiiStatusAudienceStats;else global.mushiiStatusAudienceStats=previousStats;
  if(previousUnresolved===undefined)delete global.mushiiStatusUnresolvedContacts;else global.mushiiStatusUnresolvedContacts=previousUnresolved;
 });
 global.mushiiStatusContacts=new Set(['999999999@lid']);global.mushiiImportedStatusContacts=new Set(['+250799999999']);
 global.mushiiStatusAudienceStats={sentinel:true};global.mushiiStatusUnresolvedContacts=77;
 let stats=null;
 const sock={user:{id:'250700000000:2@s.whatsapp.net',lid:'250700000000@lid'},signalRepository:{lidMapping:{}}};
 const recipients=await getStatusJidList(sock,{isolated:true,knownContacts:new Set(['111111111@lid']),importedContacts:new Set(),lidPhoneCache:new Map(),lidJidMap:new Map(),allowLiveLookup:false,onAudienceStats:value=>{stats=value;}});
 assert.deepEqual(recipients,['111111111@lid','250700000000@lid']);
 assert.equal(stats.syncedContacts,1);assert.equal(global.mushiiStatusAudienceStats.sentinel,true);
 assert.equal(global.mushiiStatusUnresolvedContacts,77);
});
test('isolated Status audience refuses to publish to the account itself only',async()=>{
 const sock={user:{id:'250700000000:2@s.whatsapp.net',lid:'250700000000@lid'},signalRepository:{lidMapping:{}}};
 await assert.rejects(getStatusJidList(sock,{isolated:true,knownContacts:new Set(),importedContacts:new Set(),lidPhoneCache:new Map(),lidJidMap:new Map(),allowLiveLookup:false}),/no verified Status contacts/);
});
test('isolated publisher remains disabled until its account setting is enabled',async t=>{
 let enabled=false;
 const publisher=makePublisher(t,{enabled:()=>enabled}),sent=[],sock=makeStatusSocket(sent);
 publisher.saveVideo(Buffer.from('managed account video'));publisher.attach(sock);
 assert.deepEqual(await publisher.tick(new Date('2026-12-19T04:00:00.000Z')),[]);assert.equal(sent.length,0);
 enabled=true;
 assert.deepEqual(await publisher.tick(new Date('2026-12-19T04:01:00.000Z')),['video']);assert.equal(sent.length,1);
 publisher.stop();
});
