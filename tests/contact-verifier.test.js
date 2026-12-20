'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    createContactVerifier,
    normalizeResultPhone,
    DEFAULT_BATCH_SIZE,
    MAX_BATCH_SIZE,
} = require('../lib/contact-verifier');

function makeTempVerifier(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-contact-verify-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return createContactVerifier({ filePath: path.join(dir, 'private', 'verification.json') });
}

test('normalizes a WhatsApp verification JID to an E.164 phone number', () => {
    assert.equal(normalizeResultPhone('250788123456@s.whatsapp.net'), '+250788123456');
    assert.equal(normalizeResultPhone('12025550123:4@s.whatsapp.net'), '+12025550123');
    assert.equal(normalizeResultPhone('123456789@lid'), '+123456789');
    assert.equal(normalizeResultPhone('status@broadcast'), null);
});

test('verifies resumable batches and persists progress without storing names', async t => {
    const verifier = makeTempVerifier(t);
    const numbers = ['+250788123456', '+12025550123', '+442071234567'];

    const sock = {
        onWhatsApp: async (...jids) => jids
            .filter(jid => jid.startsWith('250788') || jid.startsWith('44'))
            .map(jid => ({ jid, exists: true })),
        signalRepository: {
            lidMapping: {
                getLIDForPN: async jid => jid.startsWith('250788') ? '998877@lid' : null,
            },
        },
    };

    const first = await verifier.verifyNext(sock, numbers, 2);
    assert.deepEqual(first, {
        processed: 2,
        checked: 2,
        total: 3,
        whatsapp: 1,
        notFound: 1,
        remaining: 1,
        complete: false,
        mapped: 1,
    });

    const second = await verifier.verifyNext(sock, numbers, 2);
    assert.deepEqual(second, {
        processed: 1,
        checked: 3,
        total: 3,
        whatsapp: 2,
        notFound: 1,
        remaining: 0,
        complete: true,
        mapped: 0,
    });

    const restored = createContactVerifier({
        filePath: verifierFilePath(verifier),
    });
    assert.deepEqual(restored.getStatus(numbers), {
        total: 3,
        checked: 3,
        whatsapp: 2,
        notFound: 1,
        remaining: 0,
        complete: true,
        updatedAt: restored.getStatus(numbers).updatedAt,
    });
    assert.equal(global.lidPhoneCache.get('998877@lid'), '250788123456');
    assert.equal(global.lidJidMap.get('998877@lid'), '250788123456@s.whatsapp.net');
});

function verifierFilePath(verifier) {
    return verifier.filePath;
}

test('does not advance when WhatsApp lookup fails', async t => {
    const verifier = makeTempVerifier(t);
    const numbers = ['+250788123456'];
    await assert.rejects(
        verifier.verifyNext({ onWhatsApp: async () => { throw new Error('offline'); } }, numbers),
        /offline/
    );
    assert.equal(verifier.getStatus(numbers).checked, 0);
});

test('requires small bounded batches', async t => {
    const verifier = makeTempVerifier(t);
    const numbers = ['+250788123456'];
    assert.equal(DEFAULT_BATCH_SIZE, 100);
    assert.equal(MAX_BATCH_SIZE, 200);
    await assert.rejects(
        verifier.verifyNext({ onWhatsApp: async () => [] }, numbers, 201),
        /between 1 and 200/
    );
});
