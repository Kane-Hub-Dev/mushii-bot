'use strict';

const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

const CHANNELS = new Set(['sike-systems', 'sike-cinema', 'kane-decoding']);
const STATUSES = new Set(['INTAKE', 'ACTIVE', 'WAITING_FOR_CREATOR', 'BLOCKED', 'PAUSED', 'REVIEW', 'COMPLETED', 'CANCELLED']);
const PRIORITIES = new Set(['LOW', 'NORMAL', 'HIGH', 'URGENT']);
const STAGES = new Set(['IDEA', 'RESEARCH', 'OUTLINE', 'SCRIPT', 'SCRIPT_APPROVAL', 'VOICE', 'SRT', 'SCENES', 'EDITING', 'QUALITY_CONTROL', 'OWNER_APPROVAL', 'PUBLISHING_RECORDED']);
const COOKIE_NAME = 'mushii_studio_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const OWNER_ID = 'primary-owner';

function hashToken(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}
function safeEqualHex(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || !/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) return false;
  return crypto.timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}
function parsePasswordHash(encoded) {
  const parts = String(encoded || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt' || parts[1] !== '16384' || parts[2] !== '8' || parts[3] !== '1') return null;
  try {
    const salt = Buffer.from(parts[4], 'base64url');
    const digest = Buffer.from(parts[5], 'base64url');
    if (salt.length !== 16 || digest.length !== 64) return null;
    return { salt, digest };
  } catch { return null; }
}
async function createPasswordHash(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 1024) {
    throw new Error('Owner password must contain 12–1024 characters.');
  }
  const salt = crypto.randomBytes(16);
  const digest = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return 'scrypt$16384$8$1$' + salt.toString('base64url') + '$' + digest.toString('base64url');
}
async function verifyPassword(password, encoded) {
  if (typeof password !== 'string' || password.length > 1024) return false;
  const parsed = parsePasswordHash(encoded);
  if (!parsed) return false;
  const actual = await scrypt(password, parsed.salt, parsed.digest.length, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return crypto.timingSafeEqual(actual, parsed.digest);
}
function cleanText(value, label, max, required = false) {
  if (value === undefined || value === null) {
    if (required) throw new Error(label + ' is required.');
    return '';
  }
  if (typeof value !== 'string') throw new TypeError(label + ' must be text.');
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (required && !text) throw new Error(label + ' is required.');
  if (text.length > max) throw new Error(label + ' must be ' + max + ' characters or fewer.');
  return text;
}
function normalizeProjectInput(input, partial = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Project data must be an object.');
  const result = {};
  if (!partial || Object.hasOwn(input, 'channelId')) {
    const channelId = cleanText(input.channelId, 'Channel', 40, !partial).toLowerCase();
    if (channelId && !CHANNELS.has(channelId)) throw new Error('Unknown channel.');
    if (channelId) result.channelId = channelId;
  }
  if (!partial || Object.hasOwn(input, 'title')) result.title = cleanText(input.title, 'Project title', 160, !partial);
  if (!partial || Object.hasOwn(input, 'description')) result.description = cleanText(input.description, 'Description', 4000);
  if (!partial || Object.hasOwn(input, 'priority')) {
    const priority = cleanText(input.priority || 'NORMAL', 'Priority', 20).toUpperCase();
    if (!PRIORITIES.has(priority)) throw new Error('Invalid priority.');
    result.priority = priority;
  }
  if (!partial || Object.hasOwn(input, 'targetDate')) {
    const targetDate = cleanText(input.targetDate, 'Target date', 10);
    if (targetDate && (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || new Date(targetDate + 'T00:00:00Z').toISOString().slice(0, 10) !== targetDate)) {
      throw new Error('Target date must be a valid YYYY-MM-DD date.');
    }
    result.targetDate = targetDate || null;
  }
  if (partial && Object.hasOwn(input, 'status')) {
    const status = cleanText(input.status, 'Status', 40).toUpperCase();
    if (!STATUSES.has(status)) throw new Error('Invalid project status.');
    result.status = status;
  }
  if (partial && Object.hasOwn(input, 'currentStage')) {
    const currentStage = cleanText(input.currentStage, 'Current stage', 40).toUpperCase();
    if (!STAGES.has(currentStage)) throw new Error('Invalid project stage.');
    result.currentStage = currentStage;
  }
  return result;
}
function readCookie(header, name) {
  const prefix = name + '=';
  for (const item of String(header || '').split(';')) {
    const part = item.trim();
    if (part.startsWith(prefix)) { try { return decodeURIComponent(part.slice(prefix.length)); } catch { return ''; } }
  }
  return '';
}
function isSecureRequest(req) { return Boolean(req && (req.secure || req.socket?.encrypted)); }
function requestIsSameOrigin(req) {
  const origin = req.get('origin');
  const host = req.get('host');
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === host.toLowerCase();
  } catch { return false; }
}
function setSessionCookie(res, token, maxAgeSeconds) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', COOKIE_NAME + '=' + encodeURIComponent(token) + '; Path=/api/studio; HttpOnly; SameSite=Strict; Max-Age=' + maxAgeSeconds + secure);
}
function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', COOKIE_NAME + '=; Path=/api/studio; HttpOnly; SameSite=Strict; Max-Age=0' + secure);
}
function createStudioWebRouter({ express, getPool, env = process.env, now = () => Date.now() } = {}) {
  if (!express || typeof express.Router !== 'function' || typeof getPool !== 'function') throw new TypeError('Express and PostgreSQL pool access are required.');
  const router = express.Router();
  let schemaPromise = null;
  const loginAttempts = new Map();

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    next();
  });

  async function ensureSchema() {
    const pool = getPool();
    if (!pool) throw new Error('STUDIO_DATABASE_UNAVAILABLE');
    if (!schemaPromise) {
      const sql = [
        'CREATE TABLE IF NOT EXISTS mushii_studio_sessions (token_hash TEXT PRIMARY KEY, csrf_hash TEXT NOT NULL, owner_id TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL);',
        'CREATE INDEX IF NOT EXISTS mushii_studio_sessions_expiry_idx ON mushii_studio_sessions(expires_at);',
        "CREATE TABLE IF NOT EXISTS mushii_studio_projects (project_id UUID PRIMARY KEY, owner_id TEXT NOT NULL, channel_id TEXT NOT NULL CHECK (channel_id IN ('sike-systems','sike-cinema','kane-decoding')), title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'INTAKE', priority TEXT NOT NULL DEFAULT 'NORMAL', current_stage TEXT NOT NULL DEFAULT 'IDEA', target_date DATE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());",
        'CREATE INDEX IF NOT EXISTS mushii_studio_projects_owner_updated_idx ON mushii_studio_projects(owner_id, updated_at DESC);',
        "CREATE TABLE IF NOT EXISTS mushii_studio_project_events (event_id BIGSERIAL PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, owner_id TEXT NOT NULL, event_type TEXT NOT NULL, details JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());"
      ].join('\n');
      schemaPromise = pool.query(sql).catch(error => { schemaPromise = null; throw error; });
    }
    await schemaPromise;
    return pool;
  }

  async function withTransaction(pool, operation) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch {}
      throw error;
    } finally {
      client.release();
    }
  }

  function ownerAuth(req, res, next) {
    (async () => {
      const token = readCookie(req.headers.cookie, COOKIE_NAME);
      if (!token || token.length > 200) return res.status(401).json({ error: 'Sign in to access your private studio.' });
      const pool = await ensureSchema();
      const result = await pool.query(
        'SELECT token_hash, csrf_hash, expires_at FROM mushii_studio_sessions WHERE token_hash=$1 AND owner_id=$2 AND expires_at>NOW()',
        [hashToken(token), OWNER_ID]
      );
      if (!result.rows.length) {
        clearSessionCookie(res);
        return res.status(401).json({ error: 'Your studio session has expired. Sign in again.' });
      }
      req.studioSession = result.rows[0];
      req.studioPool = pool;
      next();
    })().catch(() => res.status(503).json({ error: 'Private studio storage is unavailable.' }));
  }
  function csrfGuard(req, res, next) {
    if (!requestIsSameOrigin(req)) return res.status(403).json({ error: 'Request origin rejected.' });
    const supplied = req.get('x-studio-csrf') || '';
    if (!safeEqualHex(hashToken(supplied), req.studioSession.csrf_hash)) return res.status(403).json({ error: 'Studio security token is invalid. Refresh and try again.' });
    next();
  }
  function rateLimited(req) {
    const key = String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 100);
    const time = now();
    const existing = loginAttempts.get(key) || { count: 0, resetAt: time + 15 * 60 * 1000 };
    if (time > existing.resetAt) { existing.count = 0; existing.resetAt = time + 15 * 60 * 1000; }
    existing.count += 1;
    loginAttempts.set(key, existing);
    if (loginAttempts.size > 1000) {
      for (const [ip, item] of loginAttempts) if (time > item.resetAt) loginAttempts.delete(ip);
    }
    return existing.count > 5;
  }

  router.get('/health', async (req, res) => {
    const configured = Boolean(env.STUDIO_OWNER_PASSWORD_HASH);
    let database = 'not_configured';
    const pool = getPool();
    if (pool) {
      try { await pool.query('SELECT 1'); database = 'ready'; }
      catch { database = 'unavailable'; }
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: configured && database === 'ready' ? 'ready' : 'setup_required',
      authentication: configured ? 'configured' : 'not_configured',
      database,
      workspace: 'MUSHII Studio · private single-owner workspace'
    });
  });

  router.post('/login', async (req, res) => {
    if (env.NODE_ENV === 'production' && !isSecureRequest(req)) {
      return res.status(403).json({ error: 'Secure HTTPS is required before owner sign-in.' });
    }
    if (!requestIsSameOrigin(req)) return res.status(403).json({ error: 'Request origin rejected.' });
    if (rateLimited(req)) return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' });
    const password = req.body && req.body.password;
    if (typeof password !== 'string' || password.length > 1024) return res.status(400).json({ error: 'Enter your owner password.' });
    if (!env.STUDIO_OWNER_PASSWORD_HASH) return res.status(503).json({ error: 'Owner sign-in is not configured on the server yet.' });
    try {
      if (!await verifyPassword(password, env.STUDIO_OWNER_PASSWORD_HASH)) return res.status(401).json({ error: 'The password is not correct.' });
      const pool = await ensureSchema();
      const token = crypto.randomBytes(32).toString('hex');
      const csrfToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(now() + SESSION_TTL_MS).toISOString();
      await pool.query(
        'INSERT INTO mushii_studio_sessions(token_hash,csrf_hash,owner_id,expires_at) VALUES($1,$2,$3,$4)',
        [hashToken(token), hashToken(csrfToken), OWNER_ID, expiresAt]
      );
      setSessionCookie(res, token, Math.floor(SESSION_TTL_MS / 1000));
      loginAttempts.delete(String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 100));
      return res.json({ authenticated: true, csrfToken, owner: 'primary-owner', expiresAt });
    } catch (error) {
      return res.status(503).json({ error: error.message === 'STUDIO_DATABASE_UNAVAILABLE' ? 'Private studio database is not configured.' : 'Private studio sign-in is temporarily unavailable.' });
    }
  });

  router.get('/session', ownerAuth, async (req, res) => {
    const csrfToken = crypto.randomBytes(32).toString('hex');
    try {
      await req.studioPool.query('UPDATE mushii_studio_sessions SET csrf_hash=$1 WHERE token_hash=$2', [hashToken(csrfToken), req.studioSession.token_hash]);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ authenticated: true, owner: 'primary-owner', csrfToken, expiresAt: req.studioSession.expires_at });
    } catch { res.status(503).json({ error: 'Could not refresh studio security state.' }); }
  });

  router.post('/logout', ownerAuth, csrfGuard, async (req, res) => {
    try {
      await req.studioPool.query('DELETE FROM mushii_studio_sessions WHERE token_hash=$1', [req.studioSession.token_hash]);
      clearSessionCookie(res);
      res.json({ authenticated: false });
    } catch { res.status(503).json({ error: 'Could not end the studio session.' }); }
  });

  router.get('/projects', ownerAuth, async (req, res) => {
    const channel = req.query.channel ? String(req.query.channel).toLowerCase() : '';
    if (channel && !CHANNELS.has(channel)) return res.status(400).json({ error: 'Unknown channel filter.' });
    try {
      const values = [OWNER_ID];
      let sql = 'SELECT project_id,channel_id,title,description,status,priority,current_stage,target_date,created_at,updated_at FROM mushii_studio_projects WHERE owner_id=$1';
      if (channel) { values.push(channel); sql += ' AND channel_id=$2'; }
      sql += ' ORDER BY updated_at DESC LIMIT 100';
      const result = await req.studioPool.query(sql, values);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ projects: result.rows });
    } catch { res.status(503).json({ error: 'Could not load your projects.' }); }
  });

  router.post('/projects', ownerAuth, csrfGuard, async (req, res) => {
    let project;
    try { project = normalizeProjectInput(req.body); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const projectId = crypto.randomUUID();
      const inserted = await withTransaction(req.studioPool, async client => {
        const row = await client.query(
          "INSERT INTO mushii_studio_projects(project_id,owner_id,channel_id,title,description,status,priority,current_stage,target_date) VALUES($1,$2,$3,$4,$5,'INTAKE',$6,'IDEA',$7) RETURNING project_id,channel_id,title,description,status,priority,current_stage,target_date,created_at,updated_at",
          [projectId, OWNER_ID, project.channelId, project.title, project.description, project.priority, project.targetDate]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'PROJECT_CREATED', JSON.stringify({ channelId: project.channelId, title: project.title })]
        );
        return row.rows[0];
      });
      res.status(201).json({ project: inserted });
    } catch { res.status(503).json({ error: 'Project could not be saved. Check the private database connection.' }); }
  });

  router.patch('/projects/:projectId', ownerAuth, csrfGuard, async (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.projectId)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    let changes;
    try { changes = normalizeProjectInput(req.body, true); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const allowed = { title: 'title', description: 'description', priority: 'priority', targetDate: 'target_date', status: 'status', currentStage: 'current_stage' };
    const entries = Object.entries(changes).filter(([key]) => allowed[key]);
    if (!entries.length) return res.status(400).json({ error: 'No supported project changes were provided.' });
    try {
      const values = entries.map(([, value]) => value);
      const assignments = entries.map(([key], index) => allowed[key] + '=
    } catch { res.status(503).json({ error: 'Project could not be updated.' }); }
  });

  router.get('/projects/:projectId/events', ownerAuth, async (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.projectId)) return res.status(400).json({ error: 'Invalid project ID.' });
    try {
      const result = await req.studioPool.query(
        'SELECT e.event_id,e.event_type,e.details,e.created_at FROM mushii_studio_project_events e INNER JOIN mushii_studio_projects p ON p.project_id=e.project_id WHERE e.project_id=$1 AND p.owner_id=$2 ORDER BY e.created_at DESC LIMIT 100',
        [req.params.projectId, OWNER_ID]
      );
      res.json({ events: result.rows });
    } catch { res.status(503).json({ error: 'Could not load project history.' }); }
  });

  return router;
}

module.exports = {
  CHANNELS, STATUSES, PRIORITIES, STAGES, COOKIE_NAME, SESSION_TTL_MS,
  hashToken, safeEqualHex, createPasswordHash, verifyPassword,
  normalizeProjectInput, requestIsSameOrigin, isSecureRequest, createStudioWebRouter
};
 + (index + 1));
      values.push(req.params.projectId, OWNER_ID);
      const updated = await withTransaction(req.studioPool, async client => {
        const result = await client.query(
          'UPDATE mushii_studio_projects SET ' + assignments.join(',') + ',updated_at=NOW() WHERE project_id=
    } catch { res.status(503).json({ error: 'Project could not be updated.' }); }
  });

  router.get('/projects/:projectId/events', ownerAuth, async (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.projectId)) return res.status(400).json({ error: 'Invalid project ID.' });
    try {
      const result = await req.studioPool.query(
        'SELECT e.event_id,e.event_type,e.details,e.created_at FROM mushii_studio_project_events e INNER JOIN mushii_studio_projects p ON p.project_id=e.project_id WHERE e.project_id=$1 AND p.owner_id=$2 ORDER BY e.created_at DESC LIMIT 100',
        [req.params.projectId, OWNER_ID]
      );
      res.json({ events: result.rows });
    } catch { res.status(503).json({ error: 'Could not load project history.' }); }
  });

  return router;
}

module.exports = {
  CHANNELS, STATUSES, PRIORITIES, STAGES, COOKIE_NAME, SESSION_TTL_MS,
  hashToken, safeEqualHex, createPasswordHash, verifyPassword,
  normalizeProjectInput, requestIsSameOrigin, isSecureRequest, createStudioWebRouter
};
 + (values.length - 1) + ' AND owner_id=
    } catch { res.status(503).json({ error: 'Project could not be updated.' }); }
  });

  router.get('/projects/:projectId/events', ownerAuth, async (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.projectId)) return res.status(400).json({ error: 'Invalid project ID.' });
    try {
      const result = await req.studioPool.query(
        'SELECT e.event_id,e.event_type,e.details,e.created_at FROM mushii_studio_project_events e INNER JOIN mushii_studio_projects p ON p.project_id=e.project_id WHERE e.project_id=$1 AND p.owner_id=$2 ORDER BY e.created_at DESC LIMIT 100',
        [req.params.projectId, OWNER_ID]
      );
      res.json({ events: result.rows });
    } catch { res.status(503).json({ error: 'Could not load project history.' }); }
  });

  return router;
}

module.exports = {
  CHANNELS, STATUSES, PRIORITIES, STAGES, COOKIE_NAME, SESSION_TTL_MS,
  hashToken, safeEqualHex, createPasswordHash, verifyPassword,
  normalizeProjectInput, requestIsSameOrigin, isSecureRequest, createStudioWebRouter
};
 + values.length +
          ' RETURNING project_id,channel_id,title,description,status,priority,current_stage,target_date,created_at,updated_at',
          values
        );
        if (!result.rows.length) return null;
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [req.params.projectId, OWNER_ID, 'PROJECT_UPDATED', JSON.stringify(changes)]
        );
        return result.rows[0];
      });
      if (!updated) return res.status(404).json({ error: 'Project not found.' });
      res.json({ project: updated });
    } catch { res.status(503).json({ error: 'Project could not be updated.' }); }
  });

  router.get('/projects/:projectId/events', ownerAuth, async (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.projectId)) return res.status(400).json({ error: 'Invalid project ID.' });
    try {
      const result = await req.studioPool.query(
        'SELECT e.event_id,e.event_type,e.details,e.created_at FROM mushii_studio_project_events e INNER JOIN mushii_studio_projects p ON p.project_id=e.project_id WHERE e.project_id=$1 AND p.owner_id=$2 ORDER BY e.created_at DESC LIMIT 100',
        [req.params.projectId, OWNER_ID]
      );
      res.json({ events: result.rows });
    } catch { res.status(503).json({ error: 'Could not load project history.' }); }
  });

  return router;
}

module.exports = {
  CHANNELS, STATUSES, PRIORITIES, STAGES, COOKIE_NAME, SESSION_TTL_MS,
  hashToken, safeEqualHex, createPasswordHash, verifyPassword,
  normalizeProjectInput, requestIsSameOrigin, isSecureRequest, createStudioWebRouter
};
