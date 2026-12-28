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
const { QUOTES, getDailyQuote, getQuoteByIndex, createQuoteLayout, generateDailyActionPoster } = require('../lib/daily-action-poster');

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

test('defaults to a daily premium quote image at 07:00 Africa/Kigali and retires the 11:00 text post', t => {
    const publisher = makePublisher(t);
    const state = publisher.getState();
    assert.equal(state.imageTime, '07:00');
    assert.equal(state.imageEnabled, true);
    assert.equal(state.textEnabled, false);
    assert.equal(state.videoTime, '06:00');
});

test('renders the daily quote as a real vertical PNG image', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-daily-action-poster-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const output = path.join(dir, 'daily-action.png');
    const result = await generateDailyActionPoster('2026-12-27', output);
    assert.equal(result.date, '2026-12-27');
    assert.ok(fs.existsSync(output));
    const bytes = fs.readFileSync(output);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok(result.buffer.length > 10000);
});

test('all 496 quotes fit the measured text width and oversized words are split safely', async () => {
    const { loadFont, measureText } = require('jimp');
    const { SANS_128_WHITE } = require('jimp/fonts');
    const font = await loadFont(SANS_128_WHITE);
    const maxWidth = 690;

    for (const [quote, highlights] of QUOTES) {
        const layout = createQuoteLayout(
            quote,
            highlights,
            font,
            font,
            measureText,
            { maxWidth, gap: 14, lineSpacing: 12 }
        );
        assert.ok(
            layout.maxLineWidth <= maxWidth,
            'quote exceeded safe width: ' + quote
        );
        const reconstructed = layout.lineMetrics
            .flatMap(line => line.items.map(item => item.word))
            .join('');
        assert.equal(reconstructed, quote.replace(/\\s+/g, ''));
    }

    const veryLongWord = 'SUPERCALIFRAGILISTICEXPIALIDOCIOUS'.repeat(3);
    const split = createQuoteLayout(
        veryLongWord,
        '',
        font,
        font,
        measureText,
        { maxWidth: 180, gap: 0, lineSpacing: 8 }
    );
    assert.ok(split.maxLineWidth <= 180);
    assert.equal(
        split.lineMetrics.flatMap(line => line.items.map(item => item.word)).join(''),
        veryLongWord
    );
});

test('renders the longest daily quote inside the frame-safe image viewport', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-long-quote-poster-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const output = path.join(dir, 'long-quote.png');
    const longestIndex = QUOTES.reduce(
        (best, item, index, all) => item[0].length > all[best][0].length ? index : best,
        0
    );
    const result = await generateDailyActionPoster(
        '2026-12-28',
        output,
        { quoteIndex: longestIndex }
    );
    assert.equal(result.headline, QUOTES[longestIndex][0]);
    assert.ok(fs.existsSync(output));
    assert.deepEqual(
        [...fs.readFileSync(output).subarray(0, 8)],
        [137, 80, 78, 71, 13, 10, 26, 10]
    );
});

test('provides a full-year library of unique daily quotes with a stable rotation', () => {
    assert.equal(QUOTES.length, 496);
    assert.equal(new Set(QUOTES.map(([quote]) => quote)).size, QUOTES.length);
    const first = getDailyQuote('2026-12-27');
    const cycleDate = new Date(Date.UTC(2026, 11, 27) + QUOTES.length * 86400000).toISOString().slice(0, 10);
    assert.equal(getDailyQuote(cycleDate).quote, first.quote);
});

test('daily quote changes on consecutive dates and remains stable within a date', () => {
    const first = getDailyQuote('2026-12-27');
    const sameDay = getDailyQuote('2026-12-27');
    const next = getDailyQuote('2026-12-28');
    assert.deepEqual(first, sameDay);
    assert.notEqual(first.quote, next.quote);
    assert.notEqual(first.highlightWords, next.highlightWords);
    assert.equal(Object.hasOwn(first, 'action'), false);
});

test('manual quote selection can choose a different quote from the scheduled daily quote', () => {
    const date = '2026-12-27';
    const daily = getDailyQuote(date);
    const nextIndex = daily.dayNumber % QUOTES.length;
    const manual = getQuoteByIndex(nextIndex, date);
    assert.notEqual(manual.quote, daily.quote);
    assert.equal(manual.quoteIndex, nextIndex);
    assert.equal(manual.date, date);
});

test('clearing the retired text rotation stays cleared after a reload', t => {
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

test('manual image tests use unique non-repeating quotes and do not overwrite the scheduled daily image', async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-manual-quote-tests-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const generatedFiles = [];
    const options = {
        dataDir: dir,
        getStatusJidList: async () => ['250700000000@lid', '250711111111@lid'],
        generateActionPoster: async (date, outputPath, posterOptions = {}) => {
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, Buffer.from('fake png'));
            generatedFiles.push({
                date,
                outputPath,
                quoteIndex: posterOptions.quoteIndex,
            });
            return {
                path: outputPath,
                headline: Number.isInteger(posterOptions.quoteIndex)
                    ? 'MANUAL QUOTE ' + posterOptions.quoteIndex
                    : 'SCHEDULED DAILY QUOTE',
                quoteIndex: posterOptions.quoteIndex,
            };
        },
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    };

    const sent = [];
    const sock = makeStatusSocket(sent);
    const firstPublisher = createAutoStatusPublisher(options);
    const scheduled = await firstPublisher.postNow('image', sock, '2026-12-27');
    const firstManual = await firstPublisher.postNow('image', sock, '2026-12-27', { freshQuote: true });
    const secondManual = await firstPublisher.postNow('image', sock, '2026-12-27', { freshQuote: true });

    assert.equal(scheduled.manualTest, false);
    assert.match(generatedFiles[0].outputPath, /daily-quote-2026-12-27\.png$/);
    assert.equal(generatedFiles[0].quoteIndex, undefined);
    assert.notEqual(firstManual.quoteIndex, secondManual.quoteIndex);
    assert.notEqual(generatedFiles[1].outputPath, generatedFiles[0].outputPath);
    assert.notEqual(generatedFiles[2].outputPath, generatedFiles[1].outputPath);
    assert.match(generatedFiles[1].outputPath, /daily-quote-test-/);
    assert.match(generatedFiles[2].outputPath, /daily-quote-test-/);
    assert.ok(fs.existsSync(generatedFiles[0].outputPath), 'scheduled image remains present');

    // Recreate the publisher with the same data directory to verify the pointer survives restarts.
    const restartedPublisher = createAutoStatusPublisher(options);
    const thirdManual = await restartedPublisher.postNow('image', sock, '2026-12-27', { freshQuote: true });
    assert.notEqual(secondManual.quoteIndex, thirdManual.quoteIndex);
    assert.notEqual(generatedFiles[3].outputPath, generatedFiles[2].outputPath);
    assert.equal(sent.length, 4);
    restartedPublisher.stop();
    firstPublisher.stop();
});

test('video remains on its existing schedule and the new image posts at 07:00 without repeating', async t => {
    const poster = async (date, outputPath) => {
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, Buffer.from('fake png'));
        return { path: outputPath, headline: 'BUILD BEFORE YOU SCROLL' };
    };
    const publisher = makePublisher(t, { generateActionPoster: poster });
    const sent = [];
    const sock = makeStatusSocket(sent);

    publisher.saveVideo(Buffer.from('sample video bytes'));
    publisher.attach(sock);

    assert.equal(publisher.getState().videoTime, '06:00');
    assert.equal(publisher.getState().imageTime, '07:00');
    const beforeVideo = await publisher.tick(new Date('2026-12-19T03:59:00.000Z'));
    assert.deepEqual(beforeVideo, []);

    const videoOnly = await publisher.tick(new Date('2026-12-19T04:00:00.000Z'));
    assert.deepEqual(videoOnly, ['video']);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, 'status@broadcast');
    assert.ok(sent[0].content.video.url.endsWith('daily-video.mp4'));
    assert.equal(sent[0].options.broadcast, true);
    assert.deepEqual(sent[0].options.statusJidList, ['250700000000@lid', '250711111111@lid']);

    const imageOnly = await publisher.tick(new Date('2026-12-19T05:00:00.000Z'));
    assert.deepEqual(imageOnly, ['image']);
    assert.equal(sent.length, 2);
    assert.ok(sent[1].content.image.url.endsWith('daily-quote-2026-12-19.png'));
    assert.equal(sent[1].content.mimetype, 'image/png');
    assert.equal(sent[1].content.caption, undefined);

    const duplicate = await publisher.tick(new Date('2026-12-19T05:30:00.000Z'));
    assert.deepEqual(duplicate, []);
    const formerTextTime = await publisher.tick(new Date('2026-12-19T09:00:00.000Z'));
    assert.deepEqual(formerTextTime, []);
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
        generateActionPoster: async (date, outputPath) => {
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, Buffer.from('fake png'));
            return { path: outputPath };
        },
        // Isolate this persistence test from the repository's real fixed video asset.
        assetDir: path.join(dir, 'empty-project-assets'),
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    };
    const first = createAutoStatusPublisher(options);
    const sent = [];
    const sock = makeStatusSocket(sent);
    first.setTime('image', '07:00');
    first.attach(sock);
    await first.tick(new Date('2026-12-19T05:00:00.000Z'));
    first.stop();

    const second = createAutoStatusPublisher(options);
    second.attach(sock);
    const again = await second.tick(new Date('2026-12-19T06:00:00.000Z'));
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
    assert.equal(publisher.getState().imageTime, '07:00');
    assert.equal(publisher.getState().imageEnabled, true);
    assert.equal(publisher.getState().textEnabled, false);
});

test('migrates the retired text schedule to the 07:00 daily quote image', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-autostatus-legacy-texts-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    fs.writeFileSync(path.join(dir, 'auto-status-publisher.json'), JSON.stringify({
        textTime: '19:00',
        textEnabled: true,
        textDefaultsInstalled: true,
        texts: [
            'As this day comes to an end, be thankful for the good moments and the lessons. Good night. 🌙',
            'Small steps still move you forward. Keep going, even when progress feels slow. 🌱',
            'Leave today’s worries behind. Tomorrow is a fresh opportunity to begin again. ✨',
            'May your night be calm, your heart be grateful, and your dreams be filled with hope. 🙏',
            'You did what you could today. Rest well and give tomorrow a fresh start. 🌙',
            'Stay consistent. Every day is another chance to become better than yesterday. 💪',
            'Thank You, God, for today’s blessings. Grant us peace tonight and strength for tomorrow. 🙏',
        ],
    }));
    const publisher = createAutoStatusPublisher({
        dataDir: dir,
        assetDir: path.join(dir, 'empty-assets'),
        setInterval: () => ({ unref() {} }),
        clearInterval: () => {},
        log: () => {},
    });
    const state = publisher.getState();
    assert.equal(state.imageTime, '07:00');
    assert.equal(state.imageEnabled, true);
    assert.equal(state.textEnabled, false);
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
