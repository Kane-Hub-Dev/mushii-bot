'use strict';

function normalizePhoneNumber(value, defaultCountryCode = '250') {
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    let raw = String(value).trim().replace(/^tel:/i, '');
    raw = raw.replace(/(?:;ext=|\\bext\\.?|\\bx)\\s*\\d+.*$/i, '');
    const explicitInternational = raw.startsWith('+') || raw.startsWith('00');
    let digits = raw.replace(/\\D/g, '');
    if (!digits) return null;

    if (digits.startsWith('00')) {
        digits = digits.slice(2);
    } else if (!explicitInternational && defaultCountryCode === '250') {
        // Rwanda local mobile/landline formats: 07XXXXXXXX or 7XXXXXXXX.
        if (/^0[0-9]{9}$/.test(digits)) digits = '250' + digits.slice(1);
        else if (/^7[0-9]{8}$/.test(digits)) digits = '250' + digits;
        else if (digits.length < 11 || digits.length > 15) return null;
    } else if (!explicitInternational && (digits.length < 11 || digits.length > 15)) {
        return null;
    }

    if (!/^[1-9][0-9]{6,14}$/.test(digits)) return null;
    return '+' + digits;
}

function parseVCardContacts(input, options = {}) {
    const text = Buffer.isBuffer(input) ? input.toString('utf8') : String(input || '');
    const source = text.replace(/^\\uFEFF/, '').replace(/\\r\\n?/g, '\\n');
    const unfolded = [];

    for (const line of source.split('\\n')) {
        if (/^[ \\t]/.test(line) && unfolded.length > 0) {
            unfolded[unfolded.length - 1] += line.slice(1);
        } else {
            unfolded.push(line);
        }
    }

    const numbers = new Set();
    let cards = 0;
    let phoneFields = 0;
    let skipped = 0;

    for (const line of unfolded) {
        if (/^BEGIN:VCARD\\s*$/i.test(line.trim())) cards++;
        const colon = line.indexOf(':');
        if (colon < 0) continue;
        const property = line.slice(0, colon).trim();
        const propertyName = property.split(';')[0].split('.').pop().toUpperCase();
        if (propertyName !== 'TEL') continue;

        phoneFields++;
        const normalized = normalizePhoneNumber(line.slice(colon + 1), options.defaultCountryCode || '250');
        if (normalized) numbers.add(normalized);
        else skipped++;
    }

    return {
        numbers: [...numbers],
        cards,
        phoneFields,
        skipped,
        unique: numbers.size,
    };
}

module.exports = { normalizePhoneNumber, parseVCardContacts };
