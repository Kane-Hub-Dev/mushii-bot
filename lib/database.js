'use strict';

const crypto = require('crypto');
const config = require('../config');

let Pool;
try { ({ Pool } = require('pg')); } catch { Pool = null; }

const DEFAULT_DEVELOPERS = [
];

let pool;
let initialized = false;
let initPromise;

function databaseUrl() {
    return process.env.DATABASE_URL || config.DATABASE_URL || '';
}

function getPool() {
    if (pool || !Pool || !databaseUrl()) return pool;
    pool = new Pool({ connectionString: databaseUrl(), max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 8000, ssl: { rejectUnauthorized: false } });
    pool.on('error', error => console.warn(`[Database] pool error: ${error.message}`));
    return pool;
}

function encryptionKey() {
    const source = process.env.DATABASE_ENCRYPTION_KEY || process.env.SESSION_ID || config.SESSION_ID || process.env.OWNER_NUMBER || config.OWNER_NUMBER || 'mushii-local-key';
    return crypto.createHash('sha256').update(String(source)).digest();
}

function encrypt(value) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

function decryptWithKey(value, key) {
    try {
        const [ivRaw, tagRaw, dataRaw] = String(value).split('.');
        if (!ivRaw || !tagRaw || !dataRaw) return null;
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivRaw, 'base64url'));
        decipher.setAuthTag(Buffer.from(tagRaw, 'base64url'));
        return Buffer.concat([decipher.update(Buffer.from(dataRaw, 'base64url')), decipher.final()]).toString('utf8');
    } catch { return null; }
}

function decrypt(value) {
    const current = decryptWithKey(value, encryptionKey());
    if (current !== null) return current;
    // Read existing values written by earlier MUSHII builds using the legacy fallback key.
    const legacyKey = crypto.createHash('sha256').update('silva-local-key').digest();
    return decryptWithKey(value, legacyKey);
}

function developerList() {
    return DEFAULT_DEVELOPERS;
}

async function query(text, values = []) {
    const db = getPool();
    if (!db) return null;
    try { return await db.query(text, values); } catch (error) {
        console.warn(`[Database] query failed: ${error.message}`);
        return null;
    }
}

async function initDatabase() {
    if (initialized) return true;
    if (initPromise) return initPromise;
    if (!getPool()) return false;
    initPromise = (async () => {
        const db = getPool();
        // Preserve existing records while moving legacy table names to MUSHII.
        const schemaSql = [
            "DO $$",
            "BEGIN",
            "    IF to_regclass('mushii_users') IS NULL AND to_regclass('silva_users') IS NOT NULL THEN",
            "        ALTER TABLE silva_users RENAME TO mushii_users;",
            "    END IF;",
            "    IF to_regclass('mushii_agent_chats') IS NULL AND to_regclass('silva_agent_chats') IS NOT NULL THEN",
            "        ALTER TABLE silva_agent_chats RENAME TO mushii_agent_chats;",
            "    END IF;",
            "    IF to_regclass('mushii_developers') IS NULL AND to_regclass('silva_developers') IS NOT NULL THEN",
            "        ALTER TABLE silva_developers RENAME TO mushii_developers;",
            "    END IF;",
            "    IF to_regclass('mushii_agent_chats_jid_created_idx') IS NULL AND to_regclass('silva_agent_chats_jid_created_idx') IS NOT NULL THEN",
            "        ALTER INDEX silva_agent_chats_jid_created_idx RENAME TO mushii_agent_chats_jid_created_idx;",
            "    END IF;",
            "END $$;",
            "CREATE TABLE IF NOT EXISTS mushii_users (",
            "    jid TEXT PRIMARY KEY, phone TEXT, display_name TEXT,",
            "    is_group BOOLEAN NOT NULL DEFAULT FALSE,",
            "    first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
            "    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
            "    message_count BIGINT NOT NULL DEFAULT 0,",
            "    metadata JSONB NOT NULL DEFAULT '{}'::jsonb",
            ");",
            "CREATE TABLE IF NOT EXISTS mushii_agent_chats (",
            "    id BIGSERIAL PRIMARY KEY, jid TEXT NOT NULL,",
            "    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'memory')),",
            "    content_encrypted TEXT NOT NULL,",
            "    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
            ");",
            "CREATE INDEX IF NOT EXISTS mushii_agent_chats_jid_created_idx ON mushii_agent_chats (jid, created_at DESC);",
            "CREATE TABLE IF NOT EXISTS mushii_developers (",
            "    phone TEXT PRIMARY KEY, profile_encrypted TEXT NOT NULL,",
            "    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),",
            "    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
            ");"
        ].join('\n');
        await db.query(schemaSql);
        for (const developer of developerList()) {
            await db.query(`
                INSERT INTO mushii_developers (phone, profile_encrypted)
                VALUES ($1, $2)
                ON CONFLICT (phone) DO UPDATE SET profile_encrypted = EXCLUDED.profile_encrypted, updated_at = NOW()
            `, [developer.phone, encrypt(JSON.stringify(developer))]);
        }
        initialized = true;
        console.log(`[Database] encrypted Postgres storage ready (${developerList().length} developer contacts)`);
        return true;
    })().catch(error => {
        console.warn(`[Database] initialization skipped: ${error.message}`);
        return false;
    });
    return initPromise;
}

function phoneFromJid(jid) {
    return String(jid || '').split('@')[0].replace(/\D/g, '') || null;
}

function recordUser({ jid, displayName = '', isGroup = false, metadata = {} }) {
    if (!jid) return Promise.resolve(false);
    return initDatabase().then(ready => ready ? query(`
        INSERT INTO mushii_users (jid, phone, display_name, is_group, metadata)
        VALUES ($1, $2, $3, $4, $5::jsonb)
        ON CONFLICT (jid) DO UPDATE SET
            display_name = COALESCE(NULLIF(EXCLUDED.display_name, ''), mushii_users.display_name),
            last_seen = NOW(), message_count = mushii_users.message_count + 1,
            metadata = mushii_users.metadata || EXCLUDED.metadata
    `, [jid, phoneFromJid(jid), String(displayName).slice(0, 120), Boolean(isGroup), JSON.stringify(metadata)]) : null).then(() => true).catch(() => false);
}

function recordAgentMessage({ jid, role, content }) {
    if (!jid || !['user', 'assistant', 'memory'].includes(role) || !content) return Promise.resolve(false);
    return initDatabase().then(ready => ready ? query('INSERT INTO mushii_agent_chats (jid, role, content_encrypted) VALUES ($1, $2, $3)', [jid, role, encrypt(String(content).slice(0, 4000))]) : null).then(() => true).catch(() => false);
}

async function getDevelopers() {
    if (!await initDatabase()) return developerList();
    const result = await query('SELECT phone, profile_encrypted FROM mushii_developers ORDER BY phone');
    const decrypted = (result?.rows || []).map(row => { try { return JSON.parse(decrypt(row.profile_encrypted)); } catch { return null; } }).filter(Boolean);
    return decrypted.length ? decrypted : developerList();
}

module.exports = { initDatabase, getPool, recordUser, recordAgentMessage, getDevelopers, encrypt, decrypt, developerList };
