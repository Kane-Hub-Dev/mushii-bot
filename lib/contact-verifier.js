'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { normalizePhoneNumber } = require('./vcard-contacts');

const DEFAULT_BATCH_SIZE = 100;
const MAX_BATCH_SIZE = 200;

function normalizeResultPhone(jid) {
    if (typeof jid !== 'string') return null;
    const user = jid.trim().split('@')[0].split(':')[0].replace(/^\+/, '');
    return normalizePhoneNumber('+' + user);
}

function emptyState(fingerprint = '', total = 0) {
    return {
        version: 1,
        fingerprint,
        total,
        cursor: 0,
        whatsappNumbers: [],
        notFoundNumbers: [],
        updatedAt: null,
        completedAt: null,
    };
}

function createContactVerifier(options = {}) {
    const filePath = options.filePath || path.join(__dirname, '..', 'data', 'private', 'contacts-verification.json');

    function readState() {
        try {
            const value = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            if (!value || value.version !== 1 || !Number.isInteger(value.cursor)) return emptyState();
            return {
                ...emptyState(),
                ...value,
                whatsappNumbers: Array.isArray(value.whatsappNumbers) ? value.whatsappNumbers : [],
                notFoundNumbers: Array.isArray(value.notFoundNumbers) ? value.notFoundNumbers : [],
            };
        } catch {
            return emptyState();
        }
    }

    function writeState(state) {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        const temporary = filePath + '.' + process.pid + '.tmp';
        fs.writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n', 'utf8');
        fs.renameSync(temporary, filePath);
    }

    function normalizeContacts(numbers) {
        if (!Array.isArray(numbers)) throw new Error('Imported contacts must be provided as a list.');
        const unique = new Set();
        for (const value of numbers) {
            const normalized = normalizePhoneNumber(value);
            if (normalized) unique.add(normalized);
        }
        return [...unique];
    }

    function getFingerprint(numbers) {
        return createHash('sha256').update(numbers.join('\n')).digest('hex');
    }

    function getStatus(numbers) {
        const contacts = normalizeContacts(numbers);
        const fingerprint = getFingerprint(contacts);
        let state = readState();
        if (state.fingerprint !== fingerprint || state.total !== contacts.length) {
            state = emptyState(fingerprint, contacts.length);
        }
        return {
            total: contacts.length,
            checked: Math.min(state.cursor, contacts.length),
            whatsapp: state.whatsappNumbers.length,
            notFound: state.notFoundNumbers.length,
            remaining: Math.max(0, contacts.length - Math.min(state.cursor, contacts.length)),
            complete: contacts.length > 0 && state.cursor >= contacts.length,
            updatedAt: state.updatedAt,
        };
    }

    function reset(numbers) {
        const contacts = normalizeContacts(numbers);
        const state = emptyState(getFingerprint(contacts), contacts.length);
        writeState(state);
        return getStatus(contacts);
    }

    async function verifyNext(sock, numbers, requestedBatchSize = DEFAULT_BATCH_SIZE) {
        const contacts = normalizeContacts(numbers);
        if (contacts.length === 0) throw new Error('There are no imported VCF contacts to verify.');
        if (!sock || typeof sock.onWhatsApp !== 'function') {
            throw new Error('This connected Baileys socket does not expose onWhatsApp(). MUSHII cannot verify contacts with this runtime.');
        }

        const batchSize = Number(requestedBatchSize);
        if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
            throw new Error('Choose a verification batch between 1 and ' + MAX_BATCH_SIZE + ' contacts.');
        }

        const fingerprint = getFingerprint(contacts);
        let state = readState();
        if (state.fingerprint !== fingerprint || state.total !== contacts.length) {
            state = emptyState(fingerprint, contacts.length);
        }
        if (state.cursor >= contacts.length) {
            return {
                processed: 0,
                checked: contacts.length,
                total: contacts.length,
                whatsapp: state.whatsappNumbers.length,
                notFound: state.notFoundNumbers.length,
                remaining: 0,
                complete: true,
                mapped: 0,
            };
        }

        const batch = contacts.slice(state.cursor, state.cursor + batchSize);
        const jids = batch.map(number => number.slice(1) + '@s.whatsapp.net');
        const response = await sock.onWhatsApp(...jids);
        if (!Array.isArray(response)) {
            throw new Error('WhatsApp did not return a valid verification result. Progress was not changed; try again later.');
        }

        const batchSet = new Set(batch);
        const found = new Set();
        const explicitlyMissing = new Set();
        for (const item of response) {
            const number = normalizeResultPhone(item?.jid);
            if (!number || !batchSet.has(number)) continue;
            if (item.exists === true) found.add(number);
            else if (item.exists === false) explicitlyMissing.add(number);
        }

        const whatsappNumbers = new Set(state.whatsappNumbers);
        const notFoundNumbers = new Set(state.notFoundNumbers);
        let mapped = 0;

        for (const number of batch) {
            if (found.has(number)) {
                whatsappNumbers.add(number);
                notFoundNumbers.delete(number);

                // Populate MUSHII's existing Baileys LID caches when the
                // socket already knows the verified PN -> LID mapping.
                const pnJid = number.slice(1) + '@s.whatsapp.net';
                try {
                    const lidValue = await sock.signalRepository?.lidMapping?.getLIDForPN?.(pnJid);
                    if (typeof lidValue === 'string' && lidValue) {
                        const lid = lidValue.includes('@') ? lidValue : lidValue + '@lid';
                        const digits = number.slice(1);
                        if (!(global.lidPhoneCache instanceof Map)) global.lidPhoneCache = new Map();
                        if (!(global.lidJidMap instanceof Map)) global.lidJidMap = new Map();
                        global.lidPhoneCache.set(lid, digits);
                        global.lidPhoneCache.set(lid.split('@')[0], digits);
                        global.lidJidMap.set(lid, pnJid);
                        mapped++;
                    }
                } catch {
                    // Existence verification remains valid even when LID mapping is not available yet.
                }
            } else {
                // Baileys' onWhatsApp helper may omit contacts not returned by
                // WhatsApp's directory. Keep this as "not found", not proof
                // that the number can never register for WhatsApp.
                notFoundNumbers.add(number);
                whatsappNumbers.delete(number);
            }
        }

        state = {
            ...state,
            fingerprint,
            total: contacts.length,
            cursor: state.cursor + batch.length,
            whatsappNumbers: [...whatsappNumbers],
            notFoundNumbers: [...notFoundNumbers],
            updatedAt: new Date().toISOString(),
            completedAt: state.cursor + batch.length >= contacts.length ? new Date().toISOString() : null,
        };
        writeState(state);

        return {
            processed: batch.length,
            checked: state.cursor,
            total: contacts.length,
            whatsapp: whatsappNumbers.size,
            notFound: notFoundNumbers.size,
            remaining: Math.max(0, contacts.length - state.cursor),
            complete: state.cursor >= contacts.length,
            mapped,
        };
    }

    return {
        getStatus,
        reset,
        verifyNext,
        filePath,
        DEFAULT_BATCH_SIZE,
        MAX_BATCH_SIZE,
    };
}

module.exports = {
    createContactVerifier,
    DEFAULT_BATCH_SIZE,
    MAX_BATCH_SIZE,
    normalizeResultPhone,
};
