'use strict';

/**
 * Runtime lifecycle coordinator for owner-managed accounts.
 *
 * The session factory is injected so this layer can be tested without creating
 * WhatsApp sockets. The primary socket and lending sub-bots are not managed
 * here. No hardcoded account-count limit is applied.
 */
const fs = require('fs');
const path = require('path');
const { AccountStore } = require('./account-store');

class AccountManager {
    constructor({ store = new AccountStore(), createSession, maxConcurrentStarts = 1, minStartIntervalMs = 0 } = {}) {
        if (typeof createSession !== 'function') {
            throw new TypeError('AccountManager requires an account session factory.');
        }
        if (!Number.isInteger(maxConcurrentStarts) || maxConcurrentStarts < 1) {
            throw new TypeError('maxConcurrentStarts must be a positive integer.');
        }
        if (!Number.isFinite(minStartIntervalMs) || minStartIntervalMs < 0) {
            throw new TypeError('minStartIntervalMs must be a non-negative number.');
        }
        this.store = store;
        this.createSession = createSession;
        this.maxConcurrentStarts = maxConcurrentStarts;
        this.minStartIntervalMs = minStartIntervalMs;
        this._lastStartAt = 0;
        this._startTimer = null;
        this.sessions = new Map();
        this.pending = new Map();
        this._startQueue = [];
        this._activeStarts = 0;
        this._closed = false;
    }

    list() {
        return this.store.list().map(account => ({
            ...account,
            runtime: this.sessions.has(account.id) ? 'loaded' : 'not-loaded'
        }));
    }

    get(id) {
        const account = this.store.get(id);
        if (!account) return null;
        return { ...account, runtime: this.sessions.has(account.id) ? 'loaded' : 'not-loaded' };
    }

    getSettings(id) {
        if (!this.store.get(id)) return null;
        return this.store.getSettings(id);
    }

    async updateSettings(id, patch) {
        if (!this.store.get(id)) throw new Error('Managed account not found.');
        return this.store.updateSettings(id, patch);
    }

    async add({ label, number }) {
        if (this._closed) throw new Error('Account manager is shutting down.');
        return this.store.create({ label, number });
    }

    async connect(id, options = {}) {
        if (this._closed) throw new Error('Account manager is shutting down.');
        const account = this.store.get(id);
        if (!account) throw new Error('Managed account not found.');
        const existing = this.sessions.get(account.id);
        if (existing) return existing.promise;
        const inFlight = this.pending.get(account.id);
        if (inFlight) return inFlight;

        const queued = new Promise((resolve, reject) => {
            this._startQueue.push({ account, options, resolve, reject });
            this._drainStartQueue();
        });
        this.pending.set(account.id, queued);
        queued.finally(() => this.pending.delete(account.id)).catch(() => {});
        return queued;
    }

    _drainStartQueue() {
        if (this._closed || this._activeStarts >= this.maxConcurrentStarts || !this._startQueue.length) return;
        const wait = Math.max(0, this.minStartIntervalMs - (Date.now() - this._lastStartAt));
        if (wait > 0) {
            if (!this._startTimer) {
                this._startTimer = setTimeout(() => {
                    this._startTimer = null;
                    this._drainStartQueue();
                }, wait);
                this._startTimer.unref?.();
            }
            return;
        }
        const job = this._startQueue.shift();
        this._activeStarts++;
        this._lastStartAt = Date.now();
        this._startOne(job).finally(() => {
            this._activeStarts--;
            this._drainStartQueue();
        });
    }

    async _startOne({ account, options, resolve, reject }) {
        try {
            await this.store.update(account.id, { status: 'connecting' });
            const session = await this.createSession({
                account: { ...account },
                authDir: this.store.authDir(account.id),
                accountDir: this.store.accountDir(account.id),
                settingsStore: this.store,
                options,
                onStatus: (status, error) => {
                    const mapped = status === 'connected' ? 'connected'
                        : status === 'error' || status === 'logged_out' ? 'error'
                        : status === 'disconnected' ? 'disconnected' : null;
                    if (mapped) {
                        return this.store.update(account.id, { status: mapped }).catch(updateError => {
                            console.error('[AccountManager] Could not persist account status:', updateError.message);
                        });
                    }
                    if (error) console.error('[AccountManager] Account transport event:', error.message || error);
                }
            });
            if (!session || typeof session.stop !== 'function') {
                throw new TypeError('Account session factory must return an object with stop().');
            }
            const entry = { session, promise: Promise.resolve(session) };
            this.sessions.set(account.id, entry);
            // The transport reports connected only after Baileys emits connection=open.
            resolve(session);
        } catch (error) {
            try { await this.store.update(account.id, { status: 'error' }); } catch { /* retain startup error */ }
            reject(error);
        }
    }

    async stop(id) {
        const accountId = String(id || '').toLowerCase();
        const inFlight = this.pending.get(accountId);
        if (inFlight) {
            try { await inFlight; } catch { /* failed starts have no live session to stop */ }
        }
        const account = this.store.get(accountId);
        if (!account) return false;
        const entry = this.sessions.get(accountId);
        if (!entry) {
            if (account.status !== 'stopped') await this.store.update(accountId, { status: 'stopped' });
            return true;
        }

        await this.store.update(accountId, { status: 'stopping' });
        try {
            await entry.session.stop();
        } finally {
            this.sessions.delete(accountId);
            await this.store.update(accountId, { status: 'stopped' });
        }
        return true;
    }

    async restart(id, options = {}) {
        const accountId = String(id || '').toLowerCase();
        if (!this.store.get(accountId)) throw new Error('Managed account not found.');
        await this.stop(accountId);
        return this.connect(accountId, options);
    }

    async restoreSaved() {
        if (this._closed) throw new Error('Account manager is shutting down.');
        const restored = [];
        for (const account of this.store.list()) {
            if (account.status === 'error' || account.status === 'stopped') continue;
            const credsPath = path.join(this.store.authDir(account.id), 'creds.json');
            if (!fs.existsSync(credsPath)) continue;
            try {
                await this.connect(account.id);
                restored.push(account.id);
            } catch (error) {
                console.error('[AccountManager] Saved account restore failed:', error.message);
            }
        }
        return restored;
    }

    async remove(id) {
        const accountId = String(id || '').toLowerCase();
        const account = this.store.get(accountId);
        if (!account) return false;
        await this.stop(accountId);
        // Phase A removes metadata only. Auth deletion is intentionally not
        // implemented until an explicit, separately confirmed removal flow.
        return this.store.remove(accountId);
    }

    async shutdown() {
        this._closed = true;
        if (this._startTimer) clearTimeout(this._startTimer);
        this._startTimer = null;
        const queued = this._startQueue.splice(0);
        for (const job of queued) job.reject(new Error('Account manager is shutting down.'));
        await Promise.allSettled([...this.pending.values()]);
        this.pending.clear();
        const ids = [...this.sessions.keys()];
        const results = await Promise.allSettled(ids.map(id => this.stop(id)));
        return results;
    }
}

module.exports = { AccountManager };
