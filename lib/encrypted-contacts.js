'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');
const { normalizePhoneNumber } = require('./vcard-contacts');

const ALGORITHM = 'aes-256-gcm';
const VERSION = 1;
const IV_BYTES = 12;
const KEY_BYTES = 32;
const AUTH_TAG_BYTES = 16;
const MAX_CONTACTS = 10_000;
const MAX_ENCRYPTED_FILE_BYTES = 2 * 1024 * 1024;
const AAD = Buffer.from('MUSHII_STATUS_CONTACTS_V1', 'utf8');

function parseKey(keyHex) {
    if (typeof keyHex !== 'string' || !/^[a-f0-9]{64}$/i.test(keyHex.trim())) {
        throw new Error('MUSHII_CONTACTS_KEY must be exactly 64 hexadecimal characters.');
    }
    const key = Buffer.from(keyHex.trim(), 'hex');
    if (key.length !== KEY_BYTES) throw new Error('Invalid contact encryption key.');
    return key;
}

function normalizeUniqueNumbers(values, requireCanonical = false) {
    if (!Array.isArray(values)) throw new Error('Encrypted contacts must contain a JSON array.');
    if (values.length > MAX_CONTACTS) throw new Error('Encrypted contact list exceeds the safety limit.');

    const unique = new Set();
    for (const value of values) {
        if (typeof value !== 'string') throw new Error('Encrypted contact list contains an invalid entry.');
        const normalized = normalizePhoneNumber(value);
        if (!normalized || (requireCanonical && normalized !== value)) {
            throw new Error('Encrypted contact list contains an invalid or non-normalized phone number.');
        }
        unique.add(normalized);
    }
    return [...unique];
}

function encodePhoneNumbers(numbers) {
    const uniqueNumbers = normalizeUniqueNumbers(numbers);
    if (uniqueNumbers.length === 0) throw new Error('No valid phone numbers were provided.');

    const key = crypto.randomBytes(KEY_BYTES);
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    cipher.setAAD(AAD);
    const plaintext = Buffer.from(JSON.stringify(uniqueNumbers), 'utf8');
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
        envelope: {
            version: VERSION,
            algorithm: ALGORITHM,
            iv: iv.toString('base64'),
            authTag: authTag.toString('base64'),
            ciphertext: ciphertext.toString('base64'),
        },
        keyHex: key.toString('hex'),
        count: uniqueNumbers.length,
    };
}

function decodeBase64(value, fieldName, expectedLength) {
    if (typeof value !== 'string' || value.length === 0
        || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
        throw new Error(`Encrypted contact ${fieldName} is malformed.`);
    }
    const decoded = Buffer.from(value, 'base64');
    if (decoded.toString('base64') !== value) throw new Error(`Encrypted contact ${fieldName} is malformed.`);
    if (expectedLength !== undefined && decoded.length !== expectedLength) {
        throw new Error(`Encrypted contact ${fieldName} has an invalid length.`);
    }
    return decoded;
}

function decryptPhoneNumbers(envelope, keyHex) {
    if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)
        || envelope.version !== VERSION || envelope.algorithm !== ALGORITHM) {
        throw new Error('Unsupported encrypted contact file format.');
    }

    const key = parseKey(keyHex);
    const iv = decodeBase64(envelope.iv, 'IV', IV_BYTES);
    const authTag = decodeBase64(envelope.authTag, 'authentication tag', AUTH_TAG_BYTES);
    const ciphertext = decodeBase64(envelope.ciphertext, 'ciphertext');
    if (ciphertext.length === 0 || ciphertext.length > MAX_ENCRYPTED_FILE_BYTES) {
        throw new Error('Encrypted contact ciphertext has an invalid size.');
    }

    // final() performs the AES-GCM authentication-tag verification. No bytes
    // are returned to the caller until this succeeds.
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAAD(AAD);
    decipher.setAuthTag(authTag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    let parsed;
    try {
        parsed = JSON.parse(plaintext.toString('utf8'));
    } catch {
        throw new Error('Authenticated contact payload is not valid JSON.');
    }
    return normalizeUniqueNumbers(parsed, true);
}

function loadEncryptedContacts({ filePath, key } = {}) {
    if (!filePath || !fs.existsSync(filePath)) return { status: 'missing-file', numbers: [] };
    if (typeof key !== 'string' || !key.trim()) return { status: 'missing-key', numbers: [] };

    try {
        const stats = fs.statSync(filePath);
        if (!stats.isFile() || stats.size <= 0 || stats.size > MAX_ENCRYPTED_FILE_BYTES) {
            return { status: 'invalid', numbers: [] };
        }
        const envelope = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return { status: 'loaded', numbers: decryptPhoneNumbers(envelope, key) };
    } catch {
        // Never expose cryptographic or file errors to normal application logs.
        return { status: 'invalid', numbers: [] };
    }
}

module.exports = {
    ALGORITHM,
    VERSION,
    encodePhoneNumbers,
    decryptPhoneNumbers,
    loadEncryptedContacts,
};