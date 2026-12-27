'use strict';

/**
 * Independent Baileys transport for a MUSHII-managed account.
 *
 * This module owns only the auth directory supplied by AccountManager.
 * It never reads or mutates session/ or data/subbots/.
 * Incoming messages use the shared dispatcher, which applies a conservative
 * account-safe plugin allowlist until the remaining globals are isolated.
 */
const fs = require('fs');
const path = require('path');
const P = require('pino');
const {
    makeWASocket,
    useMultiFileAuthState,
    fetchLatestBaileysVersion,
    Browsers,
    DisconnectReason
} = require('@whiskeysockets/baileys');
const { markManagedAccountSocket } = require('./socket-authorization');
const { attachAccountMessageHandler } = require('./account-message-handler');

class AccountSession {
    constructor({ account, authDir, accountDir, settingsStore, onQr, onPairingCode, onStatus, logger } = {}) {
        if (!account?.id || !authDir) throw new TypeError('Account and isolated authDir are required.');
        this.account = { ...account };
        this.authDir = path.resolve(authDir);
        this.accountDir = path.resolve(accountDir || path.dirname(this.authDir));
        this.settingsStore = settingsStore || null;
        const { AccountContactStore } = require('./account-contact-store');
        const { createAutoStatusPublisher } = require('./auto-status-publisher');
        const { createAutoReply } = require('./auto-reply');
        this.accountContactStore = new AccountContactStore({
            rootDir: path.join(this.accountDir, 'status-contact-cache')
        });
        this.statusPublisher = createAutoStatusPublisher({
            isolated: true,
            dataDir: this.accountDir,
            assetDir: path.join(this.accountDir, 'auto-status-assets'),
            getKnownContacts: () => this.accountContactStore.contacts,
            getLidPhoneCache: () => this.accountContactStore.lidPhoneCache,
            getLidJidMap: () => this.accountContactStore.lidJidMap,
            onLidMapping: (lid, phone) => this.accountContactStore.rememberLidPhone(lid, phone),
            onAudienceStats: stats => { this.statusAudienceStats = stats; },
            onStatusPost: () => {},
            enabled: () => {
                try { return Boolean(this.settingsStore?.getSettings(this.account.id)?.autoStatusPublisher); }
                catch { return false; }
            },
            log: message => {
                if (typeof this.logger.info === 'function') this.logger.info({ accountId: this.account.id }, message);
            }
        });
        this.awayReplyService = createAutoReply({
            filePath: path.join(this.accountDir, 'away-mode.json'),
            isEnabled: () => {
                try { return Boolean(this.settingsStore?.getSettings(this.account.id)?.autoAwayReply); }
                catch { return false; }
            }
        });
        this.detachContactHandlers = null;
        this.onQr = typeof onQr === 'function' ? onQr : () => {};
        this.onPairingCode = typeof onPairingCode === 'function' ? onPairingCode : () => {};
        this.onStatus = typeof onStatus === 'function' ? onStatus : () => {};
        this.logger = logger || P({ level: 'silent' });
        this.sock = null;
        this.stopped = false;
        this.started = false;
        this.reconnectTimer = null;
        this.reconnectAttempts = 0;
        this.startPromise = null;
        this.detachMessageHandler = null;
        this.detachStatusHandler = null;
        this.detachAutoReadHandler = null;
    }

    async start({ pairingNumber } = {}) {
        if (this.started) return this;
        if (this.startPromise) return this.startPromise;
        this.startPromise = this._open({ pairingNumber });
        try {
            await this.startPromise;
            this.started = true;
            return this;
        } catch (error) {
            this.startPromise = null;
            throw error;
        }
    }

    async _open({ pairingNumber } = {}) {
        if (this.stopped) throw new Error('Account session has been stopped.');
        fs.mkdirSync(this.authDir, { recursive: true, mode: 0o700 });
        const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
        const { version } = await fetchLatestBaileysVersion();
        if (this.stopped) return;
        const number = pairingNumber ? String(pairingNumber).replace(/\D/g, '') : '';
        if (pairingNumber && !/^\d{7,15}$/.test(number)) {
            throw new TypeError('Pairing number must contain 7–15 digits including country code.');
        }

        const sock = makeWASocket({
            logger: this.logger,
            printQRInTerminal: false,
            browser: Browsers.macOS('Safari'),
            auth: state,
            version,
            markOnlineOnConnect: false,
            syncFullHistory: false,
            generateHighQualityLinkPreview: false
        });
        this.sock = sock;
        markManagedAccountSocket(sock, this.account.id);
        // Managed passive services and contact mappings remain attached to this account socket.
        sock.__mushiiAwayReplyService = this.awayReplyService;
        sock.__mushiiAccountContactStore = this.accountContactStore;
        sock.ev.on('creds.update', saveCreds);
        this.detachContactHandlers = this.accountContactStore.attach(sock);
        this.detachMessageHandler = attachAccountMessageHandler(sock, {
            handleMessages: (receivingSocket, message) => require('../handler').handleMessages(receivingSocket, message),
            onError: error => {
                if (typeof this.logger.warn === 'function') this.logger.warn({ error: error?.message || 'unknown' }, 'Managed-account message dispatch failed.');
            }
        });
        if (this.settingsStore) {
            const { attachAccountAutoReadHandler } = require('./account-auto-read');
            this.detachAutoReadHandler = attachAccountAutoReadHandler(sock, {
                isEnabled: () => this.settingsStore.getSettings(this.account.id).autoReadPrivateMessages,
                onError: error => {
                    if (typeof this.logger.warn === 'function') {
                        this.logger.warn({ accountId: this.account.id, error: error?.message || 'unknown' }, 'Managed-account AutoRead failed.');
                    }
                }
            });
        }
        if (this.settingsStore) {
            const { attachAccountStatusHandler } = require('./account-status-handler');
            this.detachStatusHandler = attachAccountStatusHandler(sock, {
                getSettings: () => this.settingsStore.getSettings(this.account.id),
                onError: error => {
                    if (typeof this.logger.warn === 'function') this.logger.warn({ error: error?.message || 'unknown' }, 'Managed-account Status automation failed.');
                }
            });
        }
        sock.ev.on('connection.update', update => this._onConnectionUpdate(sock, update));

        if (number && !state.creds.registered) {
            // Baileys requires the socket to initialize before requesting a code.
            setTimeout(async () => {
                if (this.stopped || this.sock !== sock || state.creds.registered) return;
                try {
                    const code = await sock.requestPairingCode(number);
                    if (!this.stopped && this.sock === sock) this.onPairingCode(code, this.account);
                } catch (error) {
                    this.onStatus('error', error);
                }
            }, 1500);
        }
    }

    _onConnectionUpdate(sock, update) {
        if (this.sock !== sock || this.stopped) return;
        if (update.qr) {
            try { this.onQr(update.qr, this.account); } catch (error) {
                this.onStatus('error', error);
            }
        }
        if (update.connection === 'open') {
            this.reconnectAttempts = 0;
            this.statusPublisher.attach(sock);
            this.onStatus('connected');
            return;
        }
        if (update.connection !== 'close') return;

        this.statusPublisher.detach(sock);
        if (this.detachContactHandlers) {
            this.detachContactHandlers();
            this.detachContactHandlers = null;
        }
        if (this.detachMessageHandler) {
            this.detachMessageHandler();
            this.detachMessageHandler = null;
        }
        if (this.detachStatusHandler) {
            this.detachStatusHandler();
            this.detachStatusHandler = null;
        }
        if (this.detachAutoReadHandler) {
            this.detachAutoReadHandler();
            this.detachAutoReadHandler = null;
        }
        const code = update.lastDisconnect?.error?.output?.statusCode;
        if (code === DisconnectReason.loggedOut) {
            this.onStatus('logged_out');
            return; // Never delete auth automatically; preserve it for owner review.
        }
        this.onStatus('disconnected', update.lastDisconnect?.error);
        this._scheduleReconnect();
    }

    _scheduleReconnect() {
        if (this.stopped || this.reconnectTimer) return;
        this.reconnectAttempts += 1;
        const delay = Math.min(5000 * (2 ** Math.min(this.reconnectAttempts - 1, 6)), 300000);
        this.reconnectTimer = setTimeout(async () => {
            this.reconnectTimer = null;
            if (this.stopped) return;
            try {
                const old = this.sock;
                this.statusPublisher.detach(old);
                if (this.detachContactHandlers) {
                    this.detachContactHandlers();
                    this.detachContactHandlers = null;
                }
                this.sock = null;
                if (this.detachMessageHandler) {
                    this.detachMessageHandler();
                    this.detachMessageHandler = null;
                }
                if (this.detachStatusHandler) {
                    this.detachStatusHandler();
                    this.detachStatusHandler = null;
                }
                if (this.detachAutoReadHandler) {
                    this.detachAutoReadHandler();
                    this.detachAutoReadHandler = null;
                }
                try { old?.end(undefined); } catch { /* old transport is already closed */ }
                await this._open({});
            } catch (error) {
                this.onStatus('error', error);
                this._scheduleReconnect();
            }
        }, delay);
        this.reconnectTimer.unref?.();
    }

    async stop() {
        this.stopped = true;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
        const sock = this.sock;
        this.sock = null;
        this.statusPublisher.stop();
        if (this.detachContactHandlers) {
            this.detachContactHandlers();
            this.detachContactHandlers = null;
        }
        if (this.detachMessageHandler) {
            this.detachMessageHandler();
            this.detachMessageHandler = null;
        }
        if (this.detachStatusHandler) {
            this.detachStatusHandler();
            this.detachStatusHandler = null;
        }
        if (this.detachAutoReadHandler) {
            this.detachAutoReadHandler();
            this.detachAutoReadHandler = null;
        }
        if (sock) {
            try { sock.end(undefined); } catch { /* transport may already be closed */ }
        }
        await this.onStatus('disconnected');
        return true;
    }
}

function createAccountSession(options) {
    const session = new AccountSession(options);
    return session.start(options?.pairingNumber ? { pairingNumber: options.pairingNumber } : {});
}

module.exports = { AccountSession, createAccountSession };
