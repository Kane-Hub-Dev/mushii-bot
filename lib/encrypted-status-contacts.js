'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { normalizePhoneNumber } = require('./vcard-contacts');

const ENVELOPE_VERSION = 1;
const ENVELOPE_ALGORITHM = 'aes-256-gcm';
const MAX_CONTACTS = 10_000;
const MAX_ENCRYPTED_FILE_BYTES = 512 * 1024;
const DEFAULT_ENCRYPTED_CONTACTS_PATH = path.join(
    __dirname,
    '..',
    'assets',
    'private',
    'status-contacts.enc.json'
);

function normalizePhoneNumbers(values) {
    if (!Array.isArray(values)) {
        throw new Error('Encrypted contacts must contain a JSON array.');
    }
    if (values.length > MAX_CONTACTS) {
        throw new Error('Encrypted contacts exceed the configured safety limit.');
    }

    const unique = new Set();
    for (const value of values) {
        if (typeof value !== 'string') {
            throw new Error('Encrypted contacts contain an invalid phone-number value.');
        }
        const normalized = normalizePhoneNumber(value);
        if (!normalized) {
            throw new Error('Encrypted contacts contain an invalid phone number.');
        }
        unique.add(normalized);
    }
    return [...unique];
}

function decodeEncryptionKey(value) {
    if (Buffer.isBuffer(value)) {
        if (value.length !== 32) throw new Error('The encryption key must be 32 bytes.');
        return value;
    }
    if (typeof value !== 'string' || !/^[0-9a-fA-F]{64}$/.test(value.trim())) {
        throw new Error('MUSHII_CONTACTS_KEY must be exactly 64 hexadecimal characters.');
    }
    return Buffer.from(value.trim(), 'hex');
}

function decodeBase64(value, fieldName) {
    if (typeof value !== 'string' || value.length === 0
        || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
        throw new Error('Encrypted contact file has an invalid ' + fieldName + ' field.');
    }
    const decoded = Buffer.from(value, 'base64');
    if (decoded.toString('base64') !== value) {
        throw new Error('Encrypted contact file has an invalid ' + fieldName + ' field.');
    }
    return decoded;
}

function encryptPhoneNumbers(values, options = {}) {
    const numbers = normalizePhoneNumbers(values);
    const key = options.key ? decodeEncryptionKey(options.key) : crypto.randomBytes(32);
    const iv = options.iv ? Buffer.from(options.iv) : crypto.randomBytes(12);
    if (iv.length !== 12) throw new Error('AES-256-GCM requires a 12-byte IV.');

    const cipher = crypto.createCipheriv(ENVELOPE_ALGORITHM, key, iv);
    const ciphertext = Buffer.concat([
        cipher.update(Buffer.from(JSON.stringify(numbers), 'utf8')),
        cipher.final(),
    ]);
    const envelope = {
        version: ENVELOPE_VERSION,
        algorithm: ENVELOPE_ALGORITHM,
        iv: iv.toString('base64'),
        authTag: cipher.getAuthTag().toString('base64'),
        ciphertext: ciphertext.toString('base64'),
    };

    return { envelope, key, numbers };
}

function decryptPhoneNumbers(envelope, keyValue) {
    const key = decodeEncryptionKey(keyValue);
    if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)
        || envelope.version !== ENVELOPE_VERSION
        || envelope.algorithm !== ENVELOPE_ALGORITHM) {
        throw new Error('Encrypted contact file format is not supported.');
    }

    const iv = decodeBase64(envelope.iv, 'IV');
    const authTag = decodeBase64(envelope.authTag, 'authentication tag');
    const ciphertext = decodeBase64(envelope.ciphertext, 'ciphertext');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
        throw new Error('Encrypted contact file has invalid cryptographic fields.');
    }

    let plaintext;
    try {
        const decipher = crypto.createDecipheriv(ENVELOPE_ALGORITHM, key, iv);
        decipher.setAuthTag(authTag);
        plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
        // Do not expose cryptographic internals or secret material in logs.
        throw new Error('Encrypted contact payload authentication failed.');
    }

    let values;
    try {
        values = JSON.parse(plaintext.toString('utf8'));
    } catch {
        throw new Error('Encrypted contact payload is not valid JSON.');
    }
    return normalizePhoneNumbers(values);
}

function loadEncryptedStatusContacts(options = {}) {
    const filePath = options.filePath || DEFAULT_ENCRYPTED_CONTACTS_PATH;
    const keyValue = options.key ?? process.env.MUSHII_CONTACTS_KEY;

    if (typeof keyValue !== 'string' || !keyValue.trim()) {
        return { status: 'missing-key', numbers: [] };
    }

    let fileContents;
    try {
        const stats = fs.statSync(filePath);
        if (!stats.isFile() || stats.size <= 0 || stats.size > MAX_ENCRYPTED_FILE_BYTES) {
            return { status: 'invalid', numbers: [] };
        }
        fileContents = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
        if (error && error.code === 'ENOENT') {
            return { status: 'missing-file', numbers: [] };
        }
        return { status: 'invalid', numbers: [] };
    }

    try {
        const envelope = JSON.parse(fileContents);
        return {
            status: 'loaded',
            numbers: decryptPhoneNumbers(envelope, keyValue),
        };
    } catch {
        return { status: 'invalid', numbers: [] };
    }
}

module.exports = {
    DEFAULT_ENCRYPTED_CONTACTS_PATH,
    ENVELOPE_ALGORITHM,
    ENVELOPE_VERSION,
    MAX_CONTACTS,
    decryptPhoneNumbers,
    encryptPhoneNumbers,
    loadEncryptedStatusContacts,
    normalizePhoneNumbers,
};
