'use strict';

/**
 * Persistent metadata store for owner-managed WhatsApp accounts.
 *
 * This store deliberately does not read, move, import, or delete the primary
 * session/ directory or the existing data/subbots/ lending sessions.
 * Authentication material is owned by a later account-session implementation.
 */
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const DEFAULT_ROOT = path.join(__dirname, '../data/accounts');
const REGISTRY_VERSION = 1;
const ACCOUNT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NUMBER_RE = /^\d{7,15}$/;
const DEFAULT_ACCOUNT_SETTINGS = Object.freeze({
    autoView: false,
    autoLike: false,
    autoStatusReply: false,
    autoStatusPublisher: false,
    autoAwayReply: false,
    autoReadPrivateMessages: false
});
const ACCOUNT_SETTING_KEYS = Object.freeze(Object.keys(DEFAULT_ACCOUNT_SETTINGS));
function validateAccountSettings(value, { partial = false } = {}) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Account settings must be an object.');
    if (Object.keys(value).some(key => !ACCOUNT_SETTING_KEYS.includes(key))) throw new TypeError('Account settings contain an unsupported field.');
    const settings = partial ? {} : { ...DEFAULT_ACCOUNT_SETTINGS };
    for (const [key, setting] of Object.entries(value)) {
        if (typeof setting !== 'boolean') throw new TypeError('Account setting ' + key + ' must be true or false.');
        settings[key] = setting;
    }
    return settings;
}

function emptyRegistry() {
    return { version: REGISTRY_VERSION, accounts: [] };
}

function validateLabel(value) {
    const label = String(value || '').trim();
    if (!label || label.length > 40 || label === '.' || label === '..' || /[\\/\r\n\0]/.test(label)) {
        throw new TypeError('Account label must contain 1–40 printable characters.');
    }
    return label;
}

function validateNumber(value) {
    const number = String(value || '').replace(/\D/g, '');
    if (!NUMBER_RE.test(number)) {
        throw new TypeError('WhatsApp number must contain 7–15 digits, including country code.');
    }
    return number;
}

function validateAccountId(value) {
    if (typeof value !== 'string' || !ACCOUNT_ID_RE.test(value)) {
        throw new TypeError('Invalid managed account ID.');
    }
    return value.toLowerCase();
}

function validateRegistry(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)
        || value.version !== REGISTRY_VERSION || !Array.isArray(value.accounts)) {
        throw new Error('Managed account registry has an unsupported or invalid format; refusing to overwrite it.');
    }

    const seenIds = new Set();
    const seenNumbers = new Set();
    for (const account of value.accounts) {
        if (!account || typeof account !== 'object' || Array.isArray(account)) {
            throw new Error('Managed account registry contains an invalid entry.');
        }
        const allowedFields = new Set(['id', 'label', 'number', 'status', 'createdAt', 'updatedAt']);
        if (Object.keys(account).some(key => !allowedFields.has(key))) {
            throw new Error('Managed account registry contains an unsupported field; refusing to rewrite it.');
        }
        account.id = validateAccountId(account.id);
        account.label = validateLabel(account.label);
        account.number = validateNumber(account.number);
        if (seenIds.has(account.id) || seenNumbers.has(account.number)) {
            throw new Error('Managed account registry contains duplicate IDs or numbers.');
        }
        seenIds.add(account.id);
        seenNumbers.add(account.number);
        if (!['disconnected', 'connecting', 'connected', 'stopping', 'stopped', 'error'].includes(account.status)) {
            throw new Error('Managed account registry contains an invalid connection status.');
        }
        if (!Number.isFinite(account.createdAt) || !Number.isFinite(account.updatedAt)) {
            throw new Error('Managed account registry contains invalid timestamps.');
        }
    }
    return value;
}

class AccountStore {
    constructor({ rootDir = DEFAULT_ROOT } = {}) {
        this.rootDir = path.resolve(rootDir);
        this.registryPath = path.join(this.rootDir, 'registry.json');
        this._writeQueue = Promise.resolve();
    }

    load() {
        if (!fs.existsSync(this.registryPath)) return emptyRegistry();
        let parsed;
        try {
            parsed = JSON.parse(fs.readFileSync(this.registryPath, 'utf8'));
        } catch (error) {
            throw new Error('Managed account registry cannot be read; refusing to replace it: ' + error.message);
        }
        return validateRegistry(parsed);
    }

    _write(registry) {
        const safe = validateRegistry({
            version: registry.version,
            accounts: registry.accounts.map(account => ({ ...account }))
        });
        fs.mkdirSync(this.rootDir, { recursive: true, mode: 0o700 });
        const tempPath = path.join(this.rootDir, '.registry-' + randomUUID() + '.tmp');
        let fd;
        try {
            fd = fs.openSync(tempPath, 'wx', 0o600);
            fs.writeFileSync(fd, JSON.stringify(safe, null, 2) + '\n', 'utf8');
            fs.fsyncSync(fd);
            fs.closeSync(fd);
            fd = undefined;
            fs.renameSync(tempPath, this.registryPath);
        } catch (error) {
            if (fd !== undefined) {
                try { fs.closeSync(fd); } catch { /* preserve original error */ }
            }
            try { fs.unlinkSync(tempPath); } catch { /* no temp file remains */ }
            throw error;
        }
        return safe;
    }

    _mutate(mutator) {
        const operation = this._writeQueue.then(() => {
            const registry = this.load();
            const result = mutator(registry);
            this._write(registry);
            return result;
        });
        this._writeQueue = operation.catch(() => {});
        return operation;
    }

    async create({ label, number }) {
        const cleanLabel = validateLabel(label);
        const cleanNumber = validateNumber(number);
        return this._mutate(registry => {
            if (registry.accounts.some(account => account.number === cleanNumber)) {
                throw new Error('This WhatsApp number is already registered in MUSHII accounts.');
            }
            const now = Date.now();
            const account = {
                id: randomUUID(),
                label: cleanLabel,
                number: cleanNumber,
                status: 'disconnected',
                createdAt: now,
                updatedAt: now
            };
            registry.accounts.push(account);
            return { ...account };
        });
    }

    async update(id, patch) {
        const accountId = validateAccountId(id);
        const allowed = new Set(['label', 'status']);
        for (const key of Object.keys(patch || {})) {
            if (!allowed.has(key)) throw new TypeError('Unsupported account metadata field: ' + key);
        }
        return this._mutate(registry => {
            const account = registry.accounts.find(item => item.id === accountId);
            if (!account) throw new Error('Managed account not found.');
            if (Object.prototype.hasOwnProperty.call(patch, 'label')) account.label = validateLabel(patch.label);
            if (Object.prototype.hasOwnProperty.call(patch, 'status')) {
                if (!['disconnected', 'connecting', 'connected', 'stopping', 'stopped', 'error'].includes(patch.status)) {
                    throw new TypeError('Invalid managed account status.');
                }
                account.status = patch.status;
            }
            account.updatedAt = Date.now();
            return { ...account };
        });
    }

    async remove(id) {
        const accountId = validateAccountId(id);
        return this._mutate(registry => {
            const index = registry.accounts.findIndex(item => item.id === accountId);
            if (index < 0) return false;
            registry.accounts.splice(index, 1);
            return true;
        });
    }

    get(id) {
        const accountId = validateAccountId(id);
        const account = this.load().accounts.find(item => item.id === accountId);
        return account ? { ...account } : null;
    }

    list() {
        return this.load().accounts.map(account => ({ ...account }));
    }

    accountDir(id) {
        return path.join(this.rootDir, validateAccountId(id));
    }

    settingsPath(id) { return path.join(this.accountDir(id), 'settings.json'); }

    getSettings(id) {
        const accountId = validateAccountId(id);
        const file = this.settingsPath(accountId);
        if (!fs.existsSync(file)) return { ...DEFAULT_ACCOUNT_SETTINGS };
        let parsed;
        try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); }
        catch (error) { throw new Error('Managed account settings cannot be read; refusing to replace them: ' + error.message); }
        return validateAccountSettings(parsed);
    }

    async updateSettings(id, patch) {
        const accountId = validateAccountId(id);
        const safePatch = validateAccountSettings(patch, { partial: true });
        if (!Object.keys(safePatch).length) throw new TypeError('At least one account setting is required.');
        const operation = this._writeQueue.then(() => {
            if (!this.get(accountId)) throw new Error('Managed account not found.');
            const next = { ...this.getSettings(accountId), ...safePatch };
            const directory = this.accountDir(accountId);
            fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
            const file = this.settingsPath(accountId);
            const temporary = path.join(directory, '.settings-' + randomUUID() + '.tmp');
            let fd;
            try {
                fd = fs.openSync(temporary, 'wx', 0o600);
                fs.writeFileSync(fd, JSON.stringify(next, null, 2) + '\n', 'utf8');
                fs.fsyncSync(fd);
                fs.closeSync(fd); fd = undefined;
                fs.renameSync(temporary, file);
            } catch (error) {
                if (fd !== undefined) { try { fs.closeSync(fd); } catch {} }
                try { fs.unlinkSync(temporary); } catch {}
                throw error;
            }
            return { ...next };
        });
        this._writeQueue = operation.catch(() => {});
        return operation;
    }

    authDir(id) { return path.join(this.accountDir(id), 'auth'); }
}

module.exports = {
    AccountStore,
    ACCOUNT_ID_RE,
    validateAccountId,
    validateLabel,
    validateNumber,
    validateRegistry,
    DEFAULT_ACCOUNT_SETTINGS,
    validateAccountSettings
};
