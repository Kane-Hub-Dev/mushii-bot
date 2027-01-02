// mushii.js — MUSHII WhatsApp runtime
const { File: BufferFile } = require('node:buffer');
global.File = BufferFile;

// ── Integrity verification ─────────────────────────────────────────────────
;(function _verify() {
    const _p = require('./package.json');
    const _k = 'MUSHII contributors';
    const _h = Buffer.from(_k).toString('base64');
    const _a = Buffer.from((_p.author||''), 'utf8').toString('base64');
    if (_a !== _h) {
        process.stderr.write('\n\x1b[31m⛔  MUSHII package metadata check failed.\x1b[0m\n\n');
        process.exit(1);
    }
    process.stdout.write('\x1b[32m✅ MUSHII startup check passed.\x1b[0m\n');
})();

// ── Suppress noisy libsignal / Baileys internal console output ─────────────
// libsignal calls console.error() directly on Bad MAC decryption failures.
// libsignal also console.log()s raw SessionEntry objects during retry floods.
// Neither is fatal — we filter them so only bot-level messages appear in logs.
const _origConsoleError = console.error.bind(console);
console.error = (...args) => {
    const msg = args.map(a => (typeof a === 'string' ? a : (a?.message || String(a)))).join(' ');
    if (/bad mac|failed to decrypt|session error/i.test(msg)) return;
    _origConsoleError(...args);
};
// Also filter stdout to catch libsignal session dumps that bypass console.log
// (libsignal may capture console.log by reference before our override)
const _origStdoutWrite = process.stdout.write.bind(process.stdout);
let _stdoutBuf = '';
process.stdout.write = function (chunk, ...rest) {
    _stdoutBuf += (typeof chunk === 'string' ? chunk : chunk.toString('utf8'));
    let nl;
    while ((nl = _stdoutBuf.indexOf('\n')) !== -1) {
        const line = _stdoutBuf.slice(0, nl + 1);
        _stdoutBuf = _stdoutBuf.slice(nl + 1);
        if (/Closing session:|Opening session:|_chains|chainKey|chainType|messageKeys|pendingPreKey|registrationId|currentRatchet|ephemeralKeyPair|lastRemoteEphemeralKey|rootKey|indexInfo|baseKey|privKey|pubKey|remoteIdentityKey|previousCounter|signedKeyId|SessionEntry/.test(line)) continue;
        if (/^\s*closed:\s*-?\d|^\s*used:\s*\d|^\s*created:\s*\d/.test(line)) continue;
        if (/^\{"level":\d+,.*"msg":"/.test(line)) continue;
        _origStdoutWrite(line);
    }
    return true;
};

const baileys = require('@whiskeysockets/baileys');
const {
    makeWASocket,
    useMultiFileAuthState,
    fetchLatestBaileysVersion,
    Browsers,
    DisconnectReason,
    isJidGroup,
    isJidBroadcast,
    isJidStatusBroadcast,
    areJidsSameUser,
    jidNormalizedUser,
    downloadContentFromMessage,
    proto,
    generateMessageIDV2
} = baileys;

const fs = require('fs');
const path = require('path');
const os = require('os');
const express = require('express');
const { createStudioWebRouter } = require('./lib/studio-web');
const QRCode = require('qrcode');
const { createSessionQrRenderer } = require('./lib/session-qr');
const { restoreSessionId } = require('./lib/session-id');
const { createSessionDelivery } = require('./lib/session-delivery');
const { createSessionApi } = require('./lib/session-api');
const P = require('pino');
const { handleMessages } = require('./handler');
const { markPrimarySocket } = require('./lib/socket-authorization');
const { enqueueStatusBroadcast, isIncomingStatusMessage } = require('./lib/statusManager');
const autoStatusPublisher = require('./lib/auto-status-publisher');
const { isDuplicateMessage, rememberMessageIfContent } = require('./lib/message-gate');
const {
    createPrivateMessageCache,
    installPrivateDeletionNotifications,
    isOwnerMessage,
} = require('./lib/deletion-notifications');
const { trackUndecryptableMessage } = require('./lib/session-recovery');
const { initDatabase, getPool } = require('./lib/database');
const { sendWelcomeMessage: deliverWelcomeMessage } = require('./lib/welcome-message');
const { initCallHandler } = require('./plugins/anticall');
const config = require('./config.js');
if (typeof global.antivvEnabled === 'undefined') global.antivvEnabled = config.ANTIVV !== false;
const getOwnerJid = () => `${(config.OWNER_NUMBER || '').replace(/\D/g, '')}@s.whatsapp.net`;
const resolveLidPhone = lid => {
    const normalized = lid.split(':')[0].split('@')[0];
    return global.lidPhoneCache?.get(lid)
        || global.lidPhoneCache?.get(normalized)
        || global.lidPhoneCache?.get(`${normalized}@lid`)
        || global.lidJidMap?.get(lid)
        || global.lidJidMap?.get(`${normalized}@lid`)
        || '';
};
const store = createPrivateMessageCache({
    getOwnerJid,
    resolveLidPhone,
});

// ── Reconnect state — module-level so it persists across connectToWhatsApp() calls ──
let _reconnectCount   = 0;   // how many consecutive failed reconnect attempts
let _isReconnecting   = false; // guard: only one reconnect in flight at a time
let _keepAliveTimer   = null;  // handle for the keep-alive presence interval

function _scheduleReconnect(fn) {
    if (_isReconnecting) {
        logMessage('DEBUG', '[Reconnect] Skipped — reconnect already in progress');
        return;
    }
    _isReconnecting = true;
    _reconnectCount++;
    // Exponential backoff: 3s → 6s → 12s → 24s → ... capped at 5 minutes
    const delay = Math.min(3000 * Math.pow(2, _reconnectCount - 1), 5 * 60 * 1000);
    logMessage('INFO', `[Reconnect] Attempt #${_reconnectCount} in ${Math.round(delay / 1000)}s`);
    setTimeout(() => {
        _isReconnecting = false;
        fn();
    }, delay);
}

function _resetReconnect() {
    _reconnectCount = 0;
    _isReconnecting = false;
}

const prefix = config.PREFIX || '.';
const tempDir = path.join(os.tmpdir(), 'mushii-cache');
const port = process.env.SERVER_PORT || process.env.PORT || 8080;
const pluginsDir = path.join(__dirname, 'plugins');

// ✅ Session paths
const sessionDir = path.join(__dirname, 'session');
const credsPath = path.join(sessionDir, 'creds.json');
let primarySocket = null;
let primaryAuthState = null;
let sessionImportedFromConfig = false;
const sessionPageState = {
    phase: 'starting',
    qrDataUrl: null,
    pairingCode: null,
    accountNumber: null,
    pairingNumber: null,
    connectedAt: null,
    sessionId: null,
    sessionDelivered: false,
    error: null
};

const sessionQrRenderer = createSessionQrRenderer({
    state: sessionPageState,
    toDataUrl: (qr, options) => QRCode.toDataURL(qr, options),
    options: { width: 280, margin: 1, errorCorrectionLevel: 'M' }
});

// ✅ Create session directory if not exists
function createDirIfNotExist(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}
createDirIfNotExist(sessionDir);

// ✅ Restore a native MUSHII Session ID or reuse the existing local auth state.
async function loadSession() {
    try {
        const sid = (config.SESSION_ID || '').trim();
        if (sid && !fs.existsSync(credsPath)) {
            const result = restoreSessionId(sid, sessionDir);
            if (result.restored) {
                sessionImportedFromConfig = true;
                logMessage('SUCCESS', 'MUSHII Session ID restored (' + result.fileCount + ' auth files).');
            } else if (result.reason === 'existing-session') {
                sessionImportedFromConfig = true;
                logMessage('INFO', 'Using the existing WhatsApp session on disk.');
            } else {
                sessionImportedFromConfig = true;
                logMessage('WARN', 'Existing WhatsApp auth files found; import skipped to avoid overwriting them.');
            }
        } else if (fs.existsSync(credsPath)) {
            sessionImportedFromConfig = Boolean(sid);
            logMessage('INFO', 'Using the existing WhatsApp session on disk.');
        } else {
            logMessage('WARN', 'No WhatsApp session found. Open /session to connect using QR or phone pairing.');
        }
    } catch (error) {
        logMessage('ERROR', 'Session restore failed: ' + error.message);
        logMessage('WARN', 'Starting without imported credentials; QR pairing will be available.');
    }
}

const deliverSessionIdToWhatsApp = createSessionDelivery({
    sessionDir,
    getSessionId: () => require('./lib/session-id').createSessionId(sessionDir),
    getState: () => sessionPageState,
    isImportedSession: () => sessionImportedFromConfig,
    pause: ms => new Promise(resolve => setTimeout(resolve, ms)),
    log: message => logMessage('SUCCESS', message)
});

// ✅ Message Logger Setup
const logDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

function getLogFileName() {
    const date = new Date();
    return `messages-${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}.log`;
}

function logMessage(type, message) {
    if (!config.DEBUG && type === 'DEBUG') return;

    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${type}] ${message}\n`;
    console.log(logEntry.trim());
    const logFile = path.join(logDir, getLogFileName());
    try {
        fs.appendFileSync(logFile, logEntry);
    } catch (e) {
        console.error('Failed writing log:', e.message);
    }
}

const globalContextInfo = {};

// ✅ Safe Get User JID
function safeGetUserJid(sock) {
    try {
        return sock.user?.id || null;
    } catch {
        return null;
    }
}

// ✅ Ensure Temp Directory Exists
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
setInterval(() => {
    try {
        fs.readdirSync(tempDir).forEach(file => fs.unlinkSync(path.join(tempDir, file)));
    } catch (e) { /* ignore */ }
}, 5 * 60 * 1000);

// ✅ Load Plugins
let plugins = new Map();
function loadPlugins() {
    if (!fs.existsSync(pluginsDir)) fs.mkdirSync(pluginsDir);
    const files = fs.readdirSync(pluginsDir).filter(file => file.endsWith('.js'));
    plugins.clear();
    for (const file of files) {
        try {
            delete require.cache[require.resolve(path.join(pluginsDir, file))];
            const plugin = require(path.join(pluginsDir, file));
            plugins.set(file.replace('.js', ''), plugin);
        } catch (err) {
            logMessage('ERROR', `Failed loading plugin ${file}: ${err.message}`);
        }
    }
    let totalCmds = 0;
    for (const [, p] of plugins) {
        const mods = Array.isArray(p) ? p : [p];
        for (const m of mods) {
            if (m && m.commands) totalCmds += m.commands.length;
        }
    }
    logMessage('INFO', `✅ Loaded ${plugins.size} plugin files (${totalCmds} commands)`);
}
loadPlugins();

// ✅ Utility helpers
async function downloadAsBuffer(messageObj, typeHint = 'file') {
    try {
        const stream = await downloadContentFromMessage(messageObj, typeHint);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        return buffer;
    } catch (err) {
        logMessage('ERROR', `downloadAsBuffer error: ${err.message}`);
        return null;
    }
}

function isBotMentioned(message, botJid) {
    try {
        const extended = message?.extendedTextMessage;
        if (!extended) return false;
        const mentions = extended.contextInfo?.mentionedJid || [];
        return mentions.includes(botJid);
    } catch (e) {
        return false;
    }
}

// ✅ Generate Config Table
function generateConfigTable() {
    const configs = [
        { name: 'MODE', value: config.MODE },
        { name: 'AUTO_STATUS_SEEN', value: config.AUTO_STATUS_SEEN },
        { name: 'AUTO_STATUS_REACT', value: config.AUTO_STATUS_REACT },
        { name: 'AUTO_STATUS_REPLY', value: config.AUTO_STATUS_REPLY },
        { name: 'AUTO_REACT_NEWSLETTER', value: config.AUTO_REACT_NEWSLETTER },
        { name: 'ANTILINK', value: config.ANTILINK },
        { name: 'ALWAYS_ONLINE', value: config.ALWAYS_ONLINE },
        { name: 'GROUP_COMMANDS', value: config.GROUP_COMMANDS }
    ];

    let table = '╔══════════════════════════╦═══════════╗\n';
    table += '║        Config Name       ║   Value   ║\n';
    table += '╠══════════════════════════╬═══════════╣\n';

    for (const c of configs) {
        const paddedName = c.name.padEnd(24, ' ');
        const paddedValue = String(c.value).padEnd(9, ' ');
        table += `║ ${paddedName} ║ ${paddedValue} ║\n`;
    }

    table += '╚══════════════════════════╩═══════════╝';
    return table;
}

// Daily rotating profile About: honest work, discipline and purpose.
function getKigaliDateKey(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Kigali',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return values.year + values.month + values.day;
}

const PROFILE_ABOUT_QUOTES = Object.freeze([
    '🧱 Discipline over mood. Build what you promised yourself.',
    '🎯 Move with purpose. Let consistent results speak.',
    '⚡ No shortcuts. Honest work, patience and progress.',
    '🌱 Small steps. Strong habits. Real growth.',
    '💼 Stay humble. Keep your word. Finish what you start.',
    '🔥 A serious man turns plans into daily action.',
    '🧭 Character first. Purpose always. Excuses never.',
    '📈 Learn every day. Work with purpose. Earn with integrity.',
    '👑 Quiet confidence. Clear goals. Consistent action.',
    '🚀 Do the work today that your future will thank you for.'
]);

function generateFancyBio(date = new Date()) {
    const day = Number(getKigaliDateKey(date));
    return PROFILE_ABOUT_QUOTES[day % PROFILE_ABOUT_QUOTES.length];
}

// ✅ Welcome Message
async function sendWelcomeMessage(sock) {
    const now = new Date().toLocaleString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi'
    });

    // Count total commands across all plugins
    let totalCmds = 0;
    for (const [, p] of plugins) {
        const ms = Array.isArray(p) ? p : [p];
        for (const m of ms) { if (m && m.commands) totalCmds += m.commands.length; }
    }

    const caption = [
        `⚡ *${(config.BOT_NAME || 'MUSHII').toUpperCase()} — ONLINE*`,
        `✅ Connected and ready`,
        `🧠 Agent: ch.at • Persistent memory`,
        `📦 ${plugins.size} plugins • ${totalCmds} commands`,
        `🔒 Mode: ${(config.MODE || 'public').toUpperCase()} • ${now}`,
        ``,
        `Use \`${prefix}menu\` for commands or say *MUSHII, ...* naturally.`
    ].join('\n');

    await deliverWelcomeMessage(sock, {
        ownerNumber: config.OWNER_NUMBER,
        caption,
        contextInfo: globalContextInfo,
        log: logMessage
    });

}

// ✅ Update Profile About and rotate it once per Kigali day while connected.
let profileBioRotationTimer = null;
let activeProfileBioSocket = null;
let lastProfileBioDate = null;

async function updateProfileStatus(sock) {
    activeProfileBioSocket = sock || activeProfileBioSocket;
    if (!activeProfileBioSocket || typeof activeProfileBioSocket.updateProfileStatus !== 'function') return;
    try {
        const today = getKigaliDateKey();
        const bio = generateFancyBio();
        await activeProfileBioSocket.updateProfileStatus(bio);
        lastProfileBioDate = today;
        logMessage('SUCCESS', `✅ Daily profile About updated: ${bio}`);
    } catch (err) {
        if (/rate.?overlimit|rate.?limit|too.?many/i.test(err.message || '')) {
            logMessage('WARN', 'Profile About update skipped — rate limited; it will retry on the next daily check.');
        } else {
            logMessage('WARN', `Profile About update failed: ${err.message}`);
        }
    }
    if (!profileBioRotationTimer) {
        profileBioRotationTimer = setInterval(() => {
            const today = getKigaliDateKey();
            if (today !== lastProfileBioDate && activeProfileBioSocket) {
                updateProfileStatus(activeProfileBioSocket).catch(() => {});
            }
        }, 60 * 1000);
        if (profileBioRotationTimer && typeof profileBioRotationTimer.unref === 'function') profileBioRotationTimer.unref();
    }
}

// ✅ Connect to WhatsApp (main)
async function connectToWhatsApp() {
    const seenStatusIds = new Set();
    const seenCmdIds = new Set();

    setInterval(() => {
        if (seenCmdIds.size > 5000) seenCmdIds.clear();
        if (seenStatusIds.size > 5000) seenStatusIds.clear();
    }, 10 * 60 * 1000);

    // Use the session directory for multi-file auth state
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

    // Fetch the upstream WhatsApp Web version; fall back to a pinned known-good version.
    let version = [2, 3000, 1035194821];
    try {
        const { version: fetched, isLatest } = await fetchLatestBaileysVersion();
        if (fetched && fetched.length === 3) {
            version = fetched;
            logMessage('INFO', `WA version: ${version.join('.')} (latest: ${isLatest})`);
        }
    } catch (e) { /* ignore — use pinned version */ }
    // Always try the upstream source as the authoritative version
    try {
        const _https = require('https');
        await new Promise((resolve) => {
            _https.get('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/baileys-version.json', (r) => {
                let d = ''; r.on('data', c => d += c);
                r.on('end', () => {
                    try { const parsed = JSON.parse(d); if (Array.isArray(parsed.version)) { version = parsed.version; logMessage('INFO', `WA version (upstream): ${version.join('.')}`); } } catch {}
                    resolve();
                });
            }).on('error', () => resolve()).setTimeout(8000, function() { this.destroy(); resolve(); });
        });
    } catch { /* keep pinned version */ }

    const cryptoOptions = {
        maxSharedKeys: 1000,
        sessionThreshold: 0,
        cache: {
            TRANSACTION: false,
            PRE_KEYS: false
        }
    };

    const sock = makeWASocket({
        logger: P({ level: 'silent' }),
        // Baileys no longer prints QR codes automatically. Keep QR handling in
        // connection.update so deployments can decide how to present it.
        printQRInTerminal: false,
        browser: Browsers.ubuntu('Chrome'),
        auth: state,
        version,
        markOnlineOnConnect: config.ALWAYS_ONLINE,
        syncFullHistory: false,
        generateHighQualityLinkPreview: false,
        getMessage: async (key) => {
            const stored = store.loadMessage(key.remoteJid, key.id);
            return stored?.message || undefined;
        },
        ...cryptoOptions
    });
    primarySocket = sock;
    primaryAuthState = state;
    markPrimarySocket(sock);

    installPrivateDeletionNotifications(
        sock,
        getOwnerJid,
        {
            loadMessage: (jid, id) => store.loadMessage(jid, id),
            deleteMessage: (jid, id) => store.deleteMessage(jid, id),
            isOwnerSender: key => isOwnerMessage(key, getOwnerJid(), resolveLidPhone),
            logError: error => logMessage('ERROR', `Deletion notification failed: ${error.message}`),
        }
    );

    sock.ev.on('messages.update', updates => {
        for (const { key, update } of updates || []) {
            if (update?.pollUpdates?.length && global.pollUpdateHook) {
                try { global.pollUpdateHook(key, update, sock); } catch { /* silent */ }
            }
        }
    });

    // bind the store so store.loadMessage works
    try {
        store.bind(sock.ev);
    } catch (e) {
        logMessage('WARN', `store.bind failed: ${e.message}`);
    }

    // On fully LID-migrated accounts the contact id IS the LID — no phone JID is provided.
    // We keep a map in case partial data arrives via messaging-history.set on other accounts.
    if (!global.lidJidMap) global.lidJidMap = new Map();
    if (!global.lidPhoneCache) global.lidPhoneCache = new Map();
    if (!global.pushNameCache) global.pushNameCache = new Map();
    if (!(global.mushiiStatusContacts instanceof Set)) global.mushiiStatusContacts = new Set();

    // Keep a short-lived in-memory list of known WhatsApp contacts for Status
    // broadcasts. It is not written to disk and is rebuilt from Baileys sync/events.
    function rememberMushiiStatusContact(value) {
        if (typeof value !== 'string') return;
        const match = value.trim().match(/^([^@]+)@(s\.whatsapp\.net|lid)$/);
        if (!match) return;
        const user = match[1].split(':')[0];
        if (!user) return;
        if (global.mushiiStatusContacts.size >= 5000) {
            const oldest = global.mushiiStatusContacts.values().next().value;
            if (oldest) global.mushiiStatusContacts.delete(oldest);
        }
        global.mushiiStatusContacts.add(user + '@' + match[2]);
    }
    let _globalLidMapping;
    try { ({ globalLidMapping: _globalLidMapping } = require('@whiskeysockets/baileys/lib/Utils/lid-mapping')); } catch {}

    const CACHE_DIR_EARLY = path.join(__dirname, 'data');
    const LID_CACHE_EARLY = path.join(CACHE_DIR_EARLY, 'lid-phone-cache.json');
    const NAME_CACHE_EARLY = path.join(CACHE_DIR_EARLY, 'push-names.json');
    const STATUS_CONTACTS_EARLY = path.join(CACHE_DIR_EARLY, 'status-contacts.json');
    try {
        if (fs.existsSync(LID_CACHE_EARLY)) {
            const raw = JSON.parse(fs.readFileSync(LID_CACHE_EARLY, 'utf8'));
            for (const [lid, phone] of Object.entries(raw)) {
                global.lidPhoneCache.set(lid, phone);
                if (_globalLidMapping) _globalLidMapping.set(lid.endsWith('@lid') ? lid : lid + '@lid', phone.endsWith('@s.whatsapp.net') ? phone : phone + '@s.whatsapp.net');
            }
            logMessage('INFO', `[Cache] Early-loaded ${Object.keys(raw).length} LID→phone mappings`);
        }
    } catch {}
    try {
        if (fs.existsSync(NAME_CACHE_EARLY)) {
            const raw = JSON.parse(fs.readFileSync(NAME_CACHE_EARLY, 'utf8'));
            for (const [jid, name] of Object.entries(raw)) global.pushNameCache.set(jid, name);
            logMessage('INFO', `[Cache] Early-loaded ${Object.keys(raw).length} push names`);
        }
    } catch {}
    try {
        if (fs.existsSync(STATUS_CONTACTS_EARLY)) {
            const raw = JSON.parse(fs.readFileSync(STATUS_CONTACTS_EARLY, 'utf8'));
            if (Array.isArray(raw)) {
                for (const jid of raw) rememberMushiiStatusContact(jid);
                logMessage('INFO', `[AutoStatus] Restored ${global.mushiiStatusContacts.size} synced contacts`);
            }
        }
    } catch {}

    function atomicWriteJson(filePath, data) {
        const tmp = filePath + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(data));
        fs.renameSync(tmp, filePath);
    }

    function flushCachesToDisk() {
        try {
            fs.mkdirSync(CACHE_DIR_EARLY, { recursive: true });
            const lidObj = {}; global.lidPhoneCache.forEach((v, k) => { lidObj[k] = v; });
            atomicWriteJson(LID_CACHE_EARLY, lidObj);
            const nameObj = {}; global.pushNameCache.forEach((v, k) => { nameObj[k] = v; });
            atomicWriteJson(NAME_CACHE_EARLY, nameObj);
            atomicWriteJson(STATUS_CONTACTS_EARLY, [...global.mushiiStatusContacts]);
        } catch (e) { logMessage('WARN', `[Cache] flush error: ${e.message}`); }
    }

    let _cacheTimerEarly = null;
    function scheduleCacheSave() {
        if (_cacheTimerEarly) return;
        _cacheTimerEarly = setTimeout(() => {
            _cacheTimerEarly = null;
            flushCachesToDisk();
        }, 30000);
    }

    if (!global._signalHandlersRegistered) {
        global._signalHandlersRegistered = true;
        process.once('SIGINT', () => { flushCachesToDisk(); process.exit(0); });
        process.once('SIGTERM', () => { flushCachesToDisk(); process.exit(0); });
    }

    const normalizeContactJid = value => {
        if (typeof value !== 'string') return null;
        const match = value.trim().match(/^([^@]+)@(s\.whatsapp\.net|lid)$/);
        if (!match) return null;
        const user = match[1].split(':')[0];
        return user ? user + '@' + match[2] : null;
    };

    const trackContacts = (contacts, source) => {
        let mapped = 0;
        let added = 0;
        for (const c of contacts) {
            // Baileys 7 Contact shape:
            // id may be a LID with phoneNumber, or a PN with lid.
            const id = normalizeContactJid(c.id);
            const lidField = normalizeContactJid(c.lid);
            const phoneField = normalizeContactJid(c.phoneNumber);
            const contactLid = id?.endsWith('@lid') ? id : lidField;
            const contactPn = id?.endsWith('@s.whatsapp.net') ? id : phoneField;

            if (contactLid && contactPn) {
                global.lidJidMap.set(contactLid, contactPn);
                if (_globalLidMapping) {
                    try {
                        _globalLidMapping.set(contactLid, contactPn);
                    } catch {}
                }
                const normLid = contactLid.split('@')[0];
                const phone = contactPn.split('@')[0].replace(/:/g, '').replace(/\D/g, '');
                if (normLid && phone && phone.length >= 7) {
                    global.lidPhoneCache.set(normLid, phone);
                    global.lidPhoneCache.set(normLid + '@lid', phone);
                    global.lidPhoneCache.set(contactLid, phone);
                }
                mapped++;
            }

            const preferredJid = contactLid || id || contactPn || phoneField;
            const before = global.mushiiStatusContacts.size;
            rememberMushiiStatusContact(preferredJid);
            if (contactLid) rememberMushiiStatusContact(contactLid);
            if (!contactLid && contactPn) rememberMushiiStatusContact(contactPn);
            if (global.mushiiStatusContacts.size > before) added++;

            if (c.name || c.notify || c.pushName || c.verifiedName) {
                const name = c.name || c.notify || c.pushName || c.verifiedName;
                if (id) global.pushNameCache.set(id, name);
                if (contactLid) global.pushNameCache.set(contactLid, name);
            }
        }

        if (contacts.length > 0) {
            logMessage('INFO', `[AutoStatus] ${source}: received ${contacts.length}, cached ${global.mushiiStatusContacts.size} contacts (+${added}); LID mappings ${mapped}`);
            scheduleCacheSave();
        }
    };
    sock.ev.on('contacts.upsert', c => trackContacts(c, 'contacts.upsert'));
    sock.ev.on('contacts.update', c => trackContacts(c, 'contacts.update'));
    sock.ev.on('messaging-history.set', ({ contacts }) => {
        if (contacts?.length) trackContacts(contacts, 'messaging-history.set');
    });

    sock.ev.on('message-receipt.update', updates => {
        let newViews = 0;
        for (const { key, receipt } of updates || []) {
            if (autoStatusPublisher.recordStatusViewReceipt(key, receipt)) newViews++;
        }
        if (newViews > 0) {
            const stats = autoStatusPublisher.getStatusViewStats();
            logMessage('INFO', `[AutoStatus] Received ${newViews} new Status view receipt(s); latest view count ${stats?.viewerCount || 0}`);
        }
    });

    // keep handler's setup in place if your handler requires connection hooks
    try {
        const { setupConnectionHandlers } = require('./handler');
        if (typeof setupConnectionHandlers === 'function') setupConnectionHandlers(sock);
    } catch (e) {
        logMessage('DEBUG', 'No setupConnectionHandlers exported from handler (ok).');
    }

    // connection update
    sock.ev.on('connection.update', async update => {
        const { connection, lastDisconnect, qr } = update;

        // QR code received — log it so the user knows to scan
        if (qr) {
            void sessionQrRenderer.render(qr);
            logMessage('INFO', 'MUSHII QR code is ready on the protected /session page.');
        }

        if (connection === 'close') {
            sessionQrRenderer.invalidate();
            sessionPageState.phase = 'disconnected';
            sessionPageState.qrDataUrl = null;
            sessionPageState.pairingCode = null;
            sessionPageState.pairingNumber = null;
            // Stop the keep-alive ping for this socket — a new one starts on reconnect
            if (_keepAliveTimer) { clearInterval(_keepAliveTimer); _keepAliveTimer = null; }
            autoStatusPublisher.detach(sock);

            const statusCode = lastDisconnect?.error?.output?.statusCode;
            const reason     = lastDisconnect?.error?.message || '';
            logMessage('WARN', `Connection closed: ${statusCode || 'Unknown'}${reason ? ` (${reason})` : ''}`);

            if (statusCode === DisconnectReason.loggedOut) {
                // 401 — session explicitly invalidated by WhatsApp; must re-pair
                logMessage('WARN', '⚠️ Session logged out by WhatsApp. Clearing session and reconnecting with QR...');
                _resetReconnect();
                try {
                    const files = fs.readdirSync(sessionDir);
                    for (const f of files) {
                        try { fs.unlinkSync(path.join(sessionDir, f)); } catch {}
                    }
                    logMessage('INFO', '🗑️ Old session files cleared.');
                } catch (e) {
                    logMessage('WARN', `Could not clear session: ${e.message}`);
                }
                _scheduleReconnect(() => connectToWhatsApp());
            } else if (statusCode === 440) {
                // 440 = replaced — another instance connected with the same session.
                // Hard wait 90s to avoid a thrash loop between two running instances.
                logMessage('WARN', '⚠️ Session conflict (440): another instance is using this session. Waiting 90s...');
                _resetReconnect();
                setTimeout(() => connectToWhatsApp(), 90000);
            } else if (statusCode === 408 || statusCode === 503 || statusCode === 500) {
                // 408 = connection timeout, 503/500 = WhatsApp server errors
                // Use exponential backoff — these happen when WA rate-limits reconnects
                logMessage('INFO', `[Reconnect] Server-side disconnect (${statusCode}) — backing off`);
                _scheduleReconnect(() => connectToWhatsApp());
            } else {
                // All other codes: standard backoff reconnect
                logMessage('INFO', 'Reconnecting with backoff...');
                _scheduleReconnect(() => connectToWhatsApp());
            }
        } else if (connection === 'open') {
            sessionQrRenderer.invalidate();
            sessionPageState.phase = 'connected';
            sessionPageState.qrDataUrl = null;
            sessionPageState.pairingCode = null;
            sessionPageState.pairingNumber = null;
            sessionPageState.connectedAt = new Date().toISOString();
            sessionPageState.error = null;
            // Reset backoff counters — we have a stable connection
            _resetReconnect();
            logMessage('SUCCESS', '✅ Connected to WhatsApp');

            // ── Keep-alive: send a presence update every 45s to prevent 408 timeouts ──
            if (_keepAliveTimer) clearInterval(_keepAliveTimer);
            _keepAliveTimer = setInterval(async () => {
                try {
                    await sock.sendPresenceUpdate('available');
                } catch { /* ignore — reconnect handles real disconnects */ }
            }, 45 * 1000);

            // Store bot JID, phone number, and LID globally.
            // In full-LID groups WhatsApp hides phone numbers entirely — the only
            // identifier for the bot's own account is sock.user.lid, so we store
            // it here to use as the definitive owner check in handler.js.
            global.botJid = sock.user.id;
            autoStatusPublisher.attach(sock);
            sessionPageState.accountNumber = String(sock.user.id || '').split('@')[0].replace(/:\d+$/, '').replace(/\D/g, '');
            const rawNum = sock.user.id.includes(':')
                ? sock.user.id.split(':')[0]
                : sock.user.id.split('@')[0];
            global.botNum = rawNum;
            // Strip any device suffix from the LID  e.g. "271476913610986:7@lid" → "271476913610986@lid"
            const rawLid = sock.user.lid || sock.user.id || '';
            global.botLid = rawLid.includes(':')
                ? rawLid.split(':')[0] + '@' + (rawLid.split('@')[1] || 'lid')
                : rawLid;
            logMessage('INFO', `Bot LID: ${global.botLid || '(none)'}`);

            // Only fall back to the bot's own number when OWNER_NUMBER is not
            // explicitly configured — preserves the real owner's number when the
            // bot runs as a separate WhatsApp account.
            if (!process.env.OWNER_NUMBER) {
                config.OWNER_NUMBER = rawNum;
                logMessage('INFO', `Owner number defaulted to bot number: ${rawNum}`);
            } else {
                logMessage('INFO', `Owner: ${config.OWNER_NUMBER} | Bot number: ${rawNum}`);
            }

            // Update profile & send welcome
            await updateProfileStatus(sock);
            await sendWelcomeMessage(sock);
            deliverSessionIdToWhatsApp(sock).catch(error => {
                sessionPageState.error = 'WhatsApp connected, but the Session ID could not be delivered.';
                logMessage('WARN', 'Session ID delivery failed for the connected WhatsApp account.');
            });

            // ── Anti-Call handler ──────────────────────────────────────────────
            if (config.ANTICALL !== false) {
                const ownerJidForCall = `${config.OWNER_NUMBER.replace(/\D/g, '')}@s.whatsapp.net`;
                initCallHandler(sock, ownerJidForCall);
            }

            // ── Restore approved sub-bots that have saved sessions ────────────
            setTimeout(async () => {
                try {
                    const { restoreSubBots } = require('./lib/subbot');
                    await restoreSubBots(sock);
                } catch (e) {
                    logMessage('WARN', `Sub-bot restore failed: ${e.message}`);
                }
            }, 10000);

            // ── Lend expiry checker — runs every hour ─────────────────────────
            const _runLendExpiry = async () => {
                try {
                    if (typeof global._lendExpiryCheck === 'function') {
                        const n = await global._lendExpiryCheck(sock);
                        if (n) logMessage('INFO', `[LendExpiry] Stopped ${n} expired sub-bot(s)`);
                    }
                } catch (e) {
                    logMessage('WARN', `[LendExpiry] Check failed: ${e.message}`);
                }
            };
            setTimeout(_runLendExpiry, 15000);                   // first run 15s after connect
            setInterval(_runLendExpiry, 60 * 60 * 1000);         // then every hour

        }
    });

    sock.ev.on('creds.update', saveCreds);

    // Capture LID ↔ phone mapping delivered by WhatsApp on connect.
    // Baileys 6.17.16+ stores this in creds automatically; this listener
    // also writes it into our in-memory lidPhoneCache for safeSend fallback.
    sock.ev.on('messaging-history.set', ({ contacts }) => {
        if (!Array.isArray(contacts)) return;
        for (const c of contacts) {
            const lid   = c.id?.endsWith('@lid') ? c.id : null;
            const phone = c.phoneNumber || c.notify || null;
            if (lid && phone) {
                const phoneDigits = String(phone).replace(/\D/g, '');
                if (phoneDigits.length >= 7) {
                    global.lidPhoneCache = global.lidPhoneCache || new Map();
                    global.lidPhoneCache.set(lid.split('@')[0], `${phoneDigits}@s.whatsapp.net`);
                }
            }
        }
    });

    // Track group activity without retaining message content.
    sock.ev.on('messages.upsert', ({ messages }) => {
        if (!Array.isArray(messages)) return;

        for (const m of messages) {
            if (!m.message || !m.key.id) continue;

            // Do not add group-message senders to the Status audience.
            // Audience membership comes only from contacts/history sync events.
            const rawParticipant = m.key.participant || m.key.remoteJid || '';
            const isPhoneJid = rawParticipant.endsWith('@s.whatsapp.net');
            const senderPhone = isPhoneJid ? rawParticipant.split('@')[0] : '';

            // ── Group message activity tracker ────────────────────────────────
            const remoteJid = m.key.remoteJid || '';
            if (remoteJid.endsWith('@g.us') && senderPhone && !m.key.fromMe) {
                if (!global.groupMsgMap) global.groupMsgMap = new Map();
                if (!global.groupMsgMap.has(remoteJid)) global.groupMsgMap.set(remoteJid, new Map());
                const gMap = global.groupMsgMap.get(remoteJid);
                gMap.set(senderPhone, (gMap.get(senderPhone) || 0) + 1);
            }
        }
    });

    // ✅ Group participant events: anti-demote, welcome, goodbye
    sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
        try {
            // ── Join/Leave activity log for .joinlog ──────────────────────────
            if (['add', 'remove', 'leave'].includes(action)) {
                for (const p of participants) {
                    const num = p.split('@')[0];
                    if (typeof global.pushGroupJoinLog === 'function') {
                        global.pushGroupJoinLog(id, { action, num, ts: Date.now() });
                    }
                }
            }

            // --- Anti-Demote ---
            if (action === 'demote' && global.antiDemoteGroups?.has(id)) {
                logMessage('INFO', `Anti-Demote triggered in ${id}: re-promoting ${participants.join(', ')}`);
                await sock.groupParticipantsUpdate(id, participants, 'promote');
            }
        } catch (err) {
            logMessage('WARN', `Group-participants event error: ${err.message}`);
        }
    });

    // Status saver dir
    const statusSaverDir = path.join(__dirname, 'status_saver');
    if (!fs.existsSync(statusSaverDir)) fs.mkdirSync(statusSaverDir, { recursive: true });

    async function saveMedia(message, msgType, sockLocal, caption) {
        try {
            const mediaContent = message?.message?.[msgType];
            if (!mediaContent) throw new Error('Status media payload is missing');

            // Pass the original WAMessage key so Baileys can request a fresh
            // upload when WhatsApp's original media URL has expired.
            const buffer = await baileys.downloadMediaMessage(
                message,
                'buffer',
                {},
                { reuploadRequest: sockLocal.updateMediaMessage }
            );
            if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
                throw new Error('Downloaded status media is empty');
            }

            const extMap = {
                imageMessage: 'jpg',
                videoMessage: 'mp4',
                audioMessage: 'ogg'
            };

            const filename = `${Date.now()}.${extMap[msgType]}`;
            const filePath = path.join(statusSaverDir, filename);
            fs.writeFileSync(filePath, buffer);

            const selfJid = sockLocal.user.id.includes(':') ? `${sockLocal.user.id.split(':')[0]}@s.whatsapp.net` : sockLocal.user.id;

            await sockLocal.sendMessage(selfJid, {
                [msgType.replace('Message', '')]: { url: filePath },
                caption: caption,
                mimetype: message.message[msgType].mimetype
            });
            return true;
        } catch (error) {
            logMessage('ERROR', `Media Save Error: ${error.message}`);
            return false;
        }
    }

    function unwrapStatus(msg) {
        const inner = msg.message || {};
        const msgType = Object.keys(inner)[0] || '';
        return { inner, msgType };
    }

    const MAX_LID_CACHE  = 2000;
    const MAX_NAME_CACHE = 3000;

    function cacheLidPhone(lid, phone) {
        if (!lid || !phone) return;
        const normLid = lid.split(':')[0].split('@')[0];
        const normPhone = phone.split('@')[0].replace(/:/g, '').replace(/\D/g, '');
        if (!normLid || !normPhone || normPhone.length < 7) return;
        if (global.lidPhoneCache.size >= MAX_LID_CACHE) {
            const firstKey = global.lidPhoneCache.keys().next().value;
            global.lidPhoneCache.delete(firstKey);
        }
        global.lidPhoneCache.set(normLid, normPhone);
        global.lidPhoneCache.set(normLid + '@lid', normPhone);
        if (_globalLidMapping) _globalLidMapping.set(normLid + '@lid', normPhone + '@s.whatsapp.net');
        scheduleCacheSave();
    }

    function cachePushName(jid, name) {
        if (!jid || !name) return;
        if (global.pushNameCache.size >= MAX_NAME_CACHE) {
            const firstKey = global.pushNameCache.keys().next().value;
            global.pushNameCache.delete(firstKey);
        }
        global.pushNameCache.set(jid, name);
        const norm = jid.split(':')[0];
        if (norm !== jid) {
            if (jid.includes('@lid')) global.pushNameCache.set(norm + '@lid', name);
            else if (jid.includes('@s.whatsapp.net')) global.pushNameCache.set(norm + '@s.whatsapp.net', name);
        }
        scheduleCacheSave();
    }

    // === ONE consolidated messages.upsert handler for statuses, newsletters and commands ===
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        try {
            if (!Array.isArray(messages) || messages.length === 0) return;

            for (let m of messages) {
                const remoteJid = m.key?.remoteJid || '';
                const isStatusEvent = isIncomingStatusMessage(m);

                // ── Raw arrival log (always on, before any filter) ──────────────
                if (!isStatusEvent && remoteJid && remoteJid !== 'status@broadcast') {
                    const _who  = (m.key.participant || remoteJid).split('@')[0];
                    const _chat = remoteJid.endsWith('@g.us') ? `group:${remoteJid.split('@')[0]}` : `dm:${remoteJid.split('@')[0]}`;
                    const hasText = Boolean(m.message?.conversation || m.message?.extendedTextMessage?.text);
                    logMessage('MSG', `📨 from=+${_who}  chat=${_chat}${hasText ? '  (text redacted)' : '  (no text/media)'}`);
                }

                if (m.pushName) {
                    if (m.key?.participant) {
                        cachePushName(m.key.participant, m.pushName);
                    } else if (remoteJid) {
                        cachePushName(remoteJid, m.pushName);
                        if (m.key?.senderPn) {
                            cachePushName(m.key.senderPn, m.pushName);
                            cacheLidPhone(remoteJid, m.key.senderPn);
                        }
                    }
                }
                if (m.key?.senderLid && m.key?.senderPn) {
                    cacheLidPhone(m.key.senderLid, m.key.senderPn);
                }

                // ---- Personal and group Status updates. Baileys 7.2.x can
                // deliver them as top-level <status> stanzas with statusKind,
                // where key.remoteJid is not necessarily status@broadcast.
                // Queue view/react work so it cannot stall ordinary message upserts.
                if (isStatusEvent) {
                    void enqueueStatusBroadcast(sock, m, saveMedia);
                    continue;
                }

                // ── Muted-member enforcement: delete messages from muted users ───────
                if (remoteJid.endsWith('@g.us') && !m.key.fromMe && m.key.participant) {
                    const mutedSet = global.groupMutedMembers?.get(remoteJid);
                    if (mutedSet?.has(m.key.participant)) {
                        try {
                            await sock.sendMessage(remoteJid, { delete: m.key });
                        } catch { /* ignore */ }
                        continue;
                    }
                }

                // ── Anti-Flood enforcement ────────────────────────────────────────────
                if (remoteJid.endsWith('@g.us') && !m.key.fromMe && m.key.participant) {
                    const isFlooding = global.antifloodTrack?.(remoteJid, m.key.participant);
                    if (isFlooding) {
                        try {
                            const floodGs = global.antifloodSettings?.get(remoteJid);
                            if (floodGs?.enabled) {
                                const num = m.key.participant.split('@')[0];
                                await sock.sendMessage(remoteJid, {
                                    text: `⚠️ @${num} has been removed for flooding.`,
                                    mentions: [m.key.participant],
                                });
                                await sock.groupParticipantsUpdate(remoteJid, [m.key.participant], 'remove');
                            }
                        } catch { /* ignore */ }
                    }
                }

                // Compute timestamp first — used by both the stale-message and type filters.
                const msgTs = (m.messageTimestamp || 0) * 1000;

                // Skip messages older than 5 minutes to avoid re-processing a very stale
                // backlog on reconnect. 30 s was too short — on Heroku / slow-start
                // environments the bot takes >30 s to come online and messages sent
                // during that window were silently dropped. The dedup set below already
                // prevents the same message being processed twice.
                if (msgTs && (Date.now() - msgTs) > 5 * 60 * 1000) continue;

                // Process all messages that passed the 5-min stale check, regardless of
                // type.  WhatsApp Business, multi-device, and the owner's own commands
                // from their linked phone all arrive as type='append', not 'notify'.
                // Filtering by type here silently drops them.  The 5-min stale check
                // above + the dedup set below are the correct guards against replaying
                // old history on reconnect.
                // (No isRecent / isNotify filter — stale check + dedup is enough.)

                // Dedup: only check (not record) here — we record AFTER confirming content.
                // Recording before the !m.message check poisons the dedup set: an empty
                // stub delivery (no text/media) would lock the ID, then the real delivery
                // (with text) would be silently dropped as a "duplicate". This was the
                // root cause of LID users' commands never reaching the handler.
                const cmdMsgId = m.key.id;
                if (isDuplicateMessage(m, seenCmdIds)) continue;
                // (seenCmdIds.add is deferred — see below after content is confirmed)

                // ── LID session auto-heal ────────────────────────────────────────────
                // When a fromMe LID message fails to decrypt (messageStubType=CIPHERTEXT=2),
                // the Signal session for that sub-device is missing. assertSessions() was
                // called earlier with the @s.whatsapp.net JID format and got not-acceptable
                // (so the device got blacklisted in that format). Re-try with the native
                // @lid format — WhatsApp does provide prekeys for @lid addresses, which
                // establishes the session so FUTURE messages from that sub-device decrypt.
                if (!m.message && m.messageStubType === 2 /* CIPHERTEXT */) {
                    const senderLid = m.key?.senderLid
                        || (m.key?.remoteJid?.endsWith('@lid') ? m.key.remoteJid : null);
                    if (senderLid && typeof sock.assertSessions === 'function') {
                        sock.assertSessions([senderLid], false).catch(() => {});
                    }
                    // Track undecryptable messages for diagnostics. Do not delete
                    // Signal session files here: a single bad/stale sender session
                    // must not destroy the account's encryption state. The previous
                    // reset-after-10 behavior caused "No sessions" errors and made
                    // every other contact stop decrypting until the account was
                    // paired again.
                    const recoveryState = trackUndecryptableMessage(
                        { count: global._nullMsgCount || 0 },
                        count => logMessage('WARN', `[Session] ${count} undecryptable messages — keeping existing keys and continuing; the affected sender session will be retried.`)
                    );
                    global._nullMsgCount = recoveryState.count;
                } else if (m.message) {
                    // Reset counter as soon as a message decrypts successfully
                    global._nullMsgCount = 0;
                }

                // ---- For other messages: newsletter / broadcast / group / private commands
                // For fromMe stub messages (multi-device sync), try recovering content from store
                if (!m.message) {
                    if (m.key.fromMe) {
                        const _stored = store.loadMessage(m.key.remoteJid, m.key.id);
                        if (_stored?.message) m = { ...m, message: _stored.message };
                        else continue;
                    } else {
                        // No content — skip but do NOT add to seenCmdIds so the real
                        // delivery (with text) is processed when it arrives.
                        continue;
                    }
                }

                // Content confirmed — now lock this ID so we don't process it twice.
                rememberMessageIfContent(m, seenCmdIds);

                // Use m.key.remoteJid as-is — never remap @lid to @s.whatsapp.net.
                // @s.whatsapp.net = regular WA DM, @lid = Business/privacy DM, @g.us = group.
                // handleMessages and safeSend both accept all three suffix types.
                const sender = m.key.remoteJid;
                const isGroupMsg = sender.endsWith('@g.us');
                const isLidDm = sender.endsWith('@lid');
                const isNewsletter = sender.endsWith('@newsletter');
                const isBroadcast = isJidBroadcast(sender) || isJidStatusBroadcast(sender);

                // --- Newsletter messages — autofollow + react then skip
                if (isNewsletter) {
                    if (process.uptime() > 25) {
                        const nlJid    = m.key.remoteJid;
                        // server_id is required for newsletterReactMessage
                        const serverId = m.key.server_id || m.key.id;

                        // React using the correct newsletter API (not sendMessage)
                        if (serverId) {
                            const reactEmoji = config.AUTO_REACT_NEWSLETTER
                                ? (['🤖','🔥','💫','❤️','👍','💯','✨','👏','😎'])[Math.floor(Math.random() * 9)]
                                : null;
                            if (reactEmoji) {
                                try {
                                    await sock.newsletterReactMessage(nlJid, serverId, reactEmoji);
                                    logMessage('INFO', `Reacted ${reactEmoji} to newsletter ${nlJid} msg ${serverId}`);
                                } catch (e) {
                                    logMessage('WARN', `Newsletter react failed: ${e.message}`);
                                }
                            }
                        }
                    }
                    continue;
                }

                logMessage('MESSAGE', `New ${isGroupMsg ? 'group' : isLidDm ? 'lid-dm' : isBroadcast ? 'broadcast' : 'private'} message from ${sender}`);

                // Delegate all command dispatch to handler.js
                // (handles prefix check, permissions, group admin, run() API)
                if (config.READ_MESSAGE) {
                    try { await sock.readMessages([m.key]); } catch (e) { /* ignore */ }
                }
                await handleMessages(sock, m);
            }
        } catch (err) {
            logMessage('ERROR', `messages.upsert consolidated handler error: ${err.stack || err.message}`);
        }
    });

    return sock;
}

// ✅ Express Web API
const app = express();
// Trust one TLS-terminating reverse proxy only when explicitly enabled by the host.
if (process.env.STUDIO_TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(express.static(path.join(__dirname, 'smm')));
app.get('/', (req, res) => {
    const html = path.join(__dirname, 'smm', 'dashboard.html');
    if (fs.existsSync(html)) return res.sendFile(html);
    res.send(`<h2>✅ ${config.BOT_NAME} is Running!</h2>`);
});
app.get('/health', (req, res) => res.json({ status: 'ok', bot: config.BOT_NAME, time: new Date().toISOString() }));
app.get('/studio', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(__dirname, 'smm', 'studio.html'));
});
app.use('/api/studio', express.json({ limit: '16kb' }), createStudioWebRouter({ express, getPool }));
app.get('/ping', (req, res) => res.send('pong'));
app.use(express.json({ limit: '2kb' }));
const sessionApi = createSessionApi({
    getToken: () => process.env.SESSION_PAGE_TOKEN,
    getState: () => sessionPageState,
    getSocket: () => primarySocket,
    getAuthState: () => primaryAuthState,
    log: message => logMessage('INFO', message)
});

app.get('/session', (req, res) => {
    res.sendFile(path.join(__dirname, 'smm', 'session.html'));
});

app.get('/api/session/status', sessionApi.authorize, sessionApi.status);
app.post('/api/session/pair', sessionApi.authorize, sessionApi.pair);

// ✅ GitHub API Proxy — server-side to avoid browser rate-limit 403s
// Cache responses for 5 minutes to stay well within GitHub's rate limits
const _ghCache = new Map();
const GH_CACHE_TTL = 5 * 60 * 1000;
const GH_OWNER = 'Kane-Hub-Dev';
const GH_REPO  = 'mushii-bot';

async function ghFetch(endpoint) {
    const now = Date.now();
    const cached = _ghCache.get(endpoint);
    if (cached && now - cached.ts < GH_CACHE_TTL) return { ok: true, data: cached.data };

    const https = require('https');
    const token = process.env.GITHUB_TOKEN || '';
    const headers = { 'User-Agent': 'MUSHII-Bot', 'Accept': 'application/vnd.github+json' };
    if (token) headers['Authorization'] = `token ${token}`;

    return new Promise((resolve) => {
        const opts = { hostname: 'api.github.com', path: endpoint, headers, timeout: 10000 };
        const req = https.get(opts, r => {
            let body = '';
            r.on('data', d => body += d);
            r.on('end', () => {
                try {
                    if (r.statusCode === 202) { resolve({ ok: false, reason: 'generating' }); return; }
                    if (r.statusCode === 403 || r.statusCode === 429) { resolve({ ok: false, reason: 'rate_limit' }); return; }
                    if (r.statusCode >= 400) { resolve({ ok: false, reason: `gh_${r.statusCode}` }); return; }
                    const parsed = JSON.parse(body);
                    _ghCache.set(endpoint, { ts: Date.now(), data: parsed });
                    resolve({ ok: true, data: parsed });
                } catch(e) { resolve({ ok: false, reason: 'parse_error' }); }
            });
        });
        req.on('error', () => resolve({ ok: false, reason: 'network' }));
        req.on('timeout', () => { req.destroy(); resolve({ ok: false, reason: 'timeout' }); });
    });
}

app.get('/api/repo', async (req, res) => {
    const result = await ghFetch(`/repos/${GH_OWNER}/${GH_REPO}`);
    if (result.ok) return res.json(result.data);
    res.json({ _error: result.reason, name: GH_REPO, stargazers_count: null, forks_count: null, open_issues_count: null });
});

app.get('/api/developer', async (req, res) => {
    const result = await ghFetch(`/users/${GH_OWNER}`);
    if (result.ok) return res.json(result.data);
    res.json({ _error: result.reason, login: GH_OWNER, name: 'MUSHII', bio: '', followers: null, public_repos: null, avatar_url: '' });
});

app.get('/api/commits', async (req, res) => {
    const result = await ghFetch(`/repos/${GH_OWNER}/${GH_REPO}/stats/commit_activity`);
    if (result.ok) return res.json(result.data || []);
    res.json([]);
});

app.get('/api/plugins', (req, res) => {
    try {
        const dir = path.join(__dirname, 'plugins');
        const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
        res.json(files.map(f => ({ name: f.replace('.js',''), path: `plugins/${f}`, type: 'file' })));
    } catch(e) { res.status(500).json({ error: e.message }); }
});

function startHttpServer(retryCount = 0) {
    const httpServer = app.listen(port, () => {
        logMessage('INFO', `🌐 Server running on port ${port}`);
        logMessage('INFO', `📊 Dashboard available at http://localhost:${port}`);

        // ── Heroku keep-alive self-ping ───────────────────────────────────────
        const keepAliveUrl = process.env.APP_URL || process.env.HEROKU_APP_DEFAULT_DOMAIN_NAME
            ? `https://${process.env.HEROKU_APP_DEFAULT_DOMAIN_NAME}/ping`
            : null;

        if (keepAliveUrl || process.env.APP_URL) {
            const pingUrl = process.env.APP_URL
                ? `${process.env.APP_URL.replace(/\/$/, '')}/ping`
                : keepAliveUrl;
            const https = require('https');
            const http  = require('http');
            const pinger = pingUrl.startsWith('https') ? https : http;

            setInterval(() => {
                try {
                    pinger.get(pingUrl, (res) => {
                        logMessage('DEBUG', `[KeepAlive] pinged ${pingUrl} → ${res.statusCode}`);
                    }).on('error', (e) => {
                        logMessage('WARN', `[KeepAlive] ping failed: ${e.message}`);
                    });
                } catch (e) { /* ignore */ }
            }, 25 * 60 * 1000);

            logMessage('INFO', `🔄 Heroku keep-alive enabled → ${pingUrl}`);
        }
    });

    httpServer.on('error', (err) => {
        if (err.code === 'EADDRINUSE' && retryCount < 10) {
            const delay = (retryCount + 1) * 2000;
            logMessage('WARN', `⚠️ Port ${port} in use — retrying in ${delay / 1000}s (attempt ${retryCount + 1}/10)…`);
            setTimeout(() => startHttpServer(retryCount + 1), delay);
        } else if (err.code === 'EADDRINUSE') {
            logMessage('ERROR', `Port ${port} still in use after 10 retries — dashboard offline`);
        } else {
            logMessage('ERROR', `HTTP server error: ${err.message}`);
        }
    });
}

startHttpServer();

// ✅ Error handling
process.on('uncaughtException', (err) => {
    const msg = err.message || '';
    // Bad MAC = Signal decryption failure from stale session keys on ephemeral filesystems
    // (e.g. Heroku). Non-fatal — never reconnect for this.
    if (/bad mac/i.test(msg)) {
        try { logMessage('DEBUG', `[Signal] Bad MAC on decrypt (stale session key) — skipping`); } catch (_) {}
        return;
    }
    // EADDRINUSE = port already held by previous process during restart.
    // The HTTP server handled it gracefully; bot continues without dashboard.
    if (err.code === 'EADDRINUSE' || /EADDRINUSE|address already in use/i.test(msg)) {
        try { logMessage('WARN', `⚠️ Port in use (EADDRINUSE) — bot continues without dashboard`); } catch (_) {}
        return;
    }
    try {
        logMessage('CRITICAL', `Uncaught Exception: ${err.stack || err.message}`);
    } catch (_) {}
    setTimeout(() => {
        connectToWhatsApp().catch(e => {
            try { logMessage('CRITICAL', `Reconnect failed: ${e.message}`); } catch (_) {}
        });
    }, 5000);
});
process.on('unhandledRejection', (reason, promise) => {
    const msg = String(reason?.message || reason || '');
    if (/bad mac/i.test(msg)) {
        try { logMessage('DEBUG', `[Signal] Bad MAC rejection (stale session key) — skipping`); } catch (_) {}
        return;
    }
    try {
        logMessage('WARN', `Unhandled Rejection: ${reason}`);
    } catch (_) {}
});

// ✅ Boot Bot
(async () => {
    try {
        logMessage('INFO', 'Booting MUSHII...');

        // Database is optional: users can run the bot without Postgres.
        // When configured, it initializes encrypted user/chat/developer storage
        // in the background and never prevents WhatsApp from connecting.
        initDatabase().catch(error => logMessage('WARN', `Database unavailable: ${error.message}`));

        // ── Load sudo users from disk ───────────────────────────────────────
        try {
            const sudoPath = require('path').join(__dirname, 'data', 'sudo.json');
            if (require('fs').existsSync(sudoPath)) {
                const sudoList = JSON.parse(require('fs').readFileSync(sudoPath, 'utf8'));
                global.sudoUsers = new Set(Array.isArray(sudoList) ? sudoList : []);
                logMessage('INFO', `Loaded ${global.sudoUsers.size} sudo user(s)`);
            } else {
                global.sudoUsers = new Set();
            }
        } catch (e) {
            global.sudoUsers = new Set();
            logMessage('WARN', `Could not load sudo list: ${e.message}`);
        }

        // loadSession is called ONCE here at startup.
        // connectToWhatsApp() and all reconnects reuse the saved state on disk.
        await loadSession();
        await connectToWhatsApp();
    } catch (e) {
        logMessage('CRITICAL', `Bot Init Failed: ${e.stack || e.message}`);
        setTimeout(() => connectToWhatsApp(), 5000);
    }
})();
