'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
    encodePhoneNumbers,
    decryptPhoneNumbers,
    loadEncryptedContacts,
} = require('../lib/encrypted-contacts');
const { parseVCardContacts } = require('../lib/vcard-contacts');

const SAMPLE_NUMBERS = ['+250788123456', '+12025550123'];

test('decrypts an encrypted contact list with the correct key', () => {
    const encrypted = encodePhoneNumbers(SAMPLE_NUMBERS);
    assert.deepEqual(decryptPhoneNumbers(encrypted.envelope, encrypted.keyHex), SAMPLE_NUMBERS);
});

test('rejects a wrong AES-256-GCM key', () => {
    const encrypted = encodePhoneNumbers(SAMPLE_NUMBERS);
    const wrongKey = encodePhoneNumbers(['+250788000001']).keyHex;
    assert.throws(() => decryptPhoneNumbers(encrypted.envelope, wrongKey));
});

test('rejects a modified encrypted file/ciphertext', () => {
    const encrypted = encodePhoneNumbers(SAMPLE_NUMBERS);
    const modified = { ...encrypted.envelope };
    const bytes = Buffer.from(modified.ciphertext, 'base64');
    bytes[0] ^= 0x01;
    modified.ciphertext = bytes.toString('base64');
    assert.throws(() => decryptPhoneNumbers(modified, encrypted.keyHex));
});

test('normalizes and removes duplicate phone numbers before encryption', () => {
    const encrypted = encodePhoneNumbers(['0788 123 456', '+250788123456', '+1 (202) 555-0123']);
    assert.equal(encrypted.count, 2);
    assert.deepEqual(decryptPhoneNumbers(encrypted.envelope, encrypted.keyHex), SAMPLE_NUMBERS);
});

test('VCF names and other fields never enter encrypted plaintext or envelope', () => {
    const vcf = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'FN:DO NOT STORE THIS CONTACT NAME',
        'ORG:Private Organization',
        'EMAIL:private@example.invalid',
        'TEL;TYPE=CELL:+250 788 123 456',
        'TEL;TYPE=HOME:0788-123-456',
        'END:VCARD',
        'BEGIN:VCARD',
        'VERSION:3.0',
        'FN:Another Private Name',
        'TEL;TYPE=CELL:+1-202-555-0123',
        'END:VCARD',
    ].join('\r\n');
    const parsed = parseVCardContacts(vcf);
    const encrypted = encodePhoneNumbers(parsed.numbers);
    const serialized = JSON.stringify(encrypted.envelope);
    assert.equal(parsed.numbers.length, 2);
    assert.equal(serialized.includes('DO NOT STORE THIS CONTACT NAME'), false);
    assert.equal(serialized.includes('Another Private Name'), false);
    assert.equal(serialized.includes('private@example.invalid'), false);
    assert.equal(serialized.includes('+250788123456'), false);
    assert.deepEqual(decryptPhoneNumbers(encrypted.envelope, encrypted.keyHex), SAMPLE_NUMBERS);
});

test('normal startup behavior is safe when encrypted file or key is missing', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-encrypted-contacts-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const filePath = path.join(root, 'status-contacts.enc.json');
    assert.deepEqual(loadEncryptedContacts({ filePath, key: 'a'.repeat(64) }), {
        status: 'missing-file', numbers: [],
    });

    const encrypted = encodePhoneNumbers(SAMPLE_NUMBERS);
    fs.writeFileSync(filePath, JSON.stringify(encrypted.envelope));
    assert.deepEqual(loadEncryptedContacts({ filePath, key: '' }), {
        status: 'missing-key', numbers: [],
    });
    assert.equal(loadEncryptedContacts({ filePath, key: encrypted.keyHex }).status, 'loaded');
});

test('normal startup safely rejects a wrong key without returning numbers', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-encrypted-contacts-wrong-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const filePath = path.join(root, 'status-contacts.enc.json');
    const encrypted = encodePhoneNumbers(SAMPLE_NUMBERS);
    fs.writeFileSync(filePath, JSON.stringify(encrypted.envelope));
    assert.deepEqual(loadEncryptedContacts({
        filePath,
        key: encodePhoneNumbers(['+250788000001']).keyHex,
    }), {
        status: 'invalid', numbers: [],
    });
});

test('encrypted numbers can be merged into the existing imported-contact set without replacing it', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-encrypted-merge-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const filePath = path.join(root, 'status-contacts.enc.json');
    const encrypted = encodePhoneNumbers(SAMPLE_NUMBERS);
    fs.writeFileSync(filePath, JSON.stringify(encrypted.envelope));

    const loaded = loadEncryptedContacts({ filePath, key: encrypted.keyHex });
    assert.equal(loaded.status, 'loaded');
    const existingImports = new Set(['+250788000001']);
    for (const number of loaded.numbers) existingImports.add(number);
    assert.deepEqual([...existingImports].sort(), [
        '+12025550123',
        '+250788000001',
        '+250788123456',
    ]);
});
