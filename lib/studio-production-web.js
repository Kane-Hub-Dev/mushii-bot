'use strict';

const crypto = require('node:crypto');
const path = require('node:path');
const { parseSrt, generateSceneDraft, buildCapCutCsv } = require('./studio-srt');
const { compareTranscriptToScript } = require('./studio-transcript-audit');
const fs = require('node:fs');
const {
  MAX_AUDIO_BYTES, storeAudio, removeStoredAudio, getStoredAudioPath
} = require('./studio-audio-storage');
const { normalizeResearchSource, normalizeSourceStatus, cleanText } = require('./studio-research');

const COOKIE_NAME = 'mushii_studio_session';
const OWNER_ID = 'primary-owner';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EDITABLE_SCENE_FIELDS = {
  visualDescription: { column: 'visualDescription', max: 1600 },
  shotType: { column: 'shotType', max: 160 },
  cameraDirection: { column: 'cameraDirection', max: 1200 },
  motion: { column: 'motion', max: 1200 },
  textOverlay: { column: 'textOverlay', max: 500 },
  soundDesign: { column: 'soundDesign', max: 800 },
  transitionHint: { column: 'transitionHint', max: 600 },
  editingNotes: { column: 'editingNotes', max: 1200 }
};

function hashToken(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}
function readCookie(header) {
  for (const item of String(header || '').split(';')) {
    const part = item.trim();
    if (part.startsWith(COOKIE_NAME + '=')) {
      try { return decodeURIComponent(part.slice(COOKIE_NAME.length + 1)); } catch { return ''; }
    }
  }
  return '';
}
function safeHashMatch(token, savedHash) {
  if (typeof token !== 'string' || token.length > 200 || !/^[a-f0-9]{64}$/i.test(String(savedHash || ''))) return false;
  const actual = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(savedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
function sameOrigin(req) {
  const origin = req.get('origin');
  const host = req.get('host');
  if (!origin || !host) return false;
  try { return new URL(origin).host.toLowerCase() === host.toLowerCase(); }
  catch { return false; }
}
function cleanField(value, name, max) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new TypeError(name + ' must be text.');
  const result = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();
  if (result.length > max) throw new Error(name + ' must be ' + max + ' characters or fewer.');
  return result;
}
function requireUuid(value, label) {
  if (!UUID_RE.test(String(value || ''))) throw new Error('Invalid ' + label + '.');
  return String(value);
}
function createStudioProductionRouter({ express, getPool, env = process.env } = {}) {
  if (!express || typeof express.Router !== 'function' || typeof getPool !== 'function') {
    throw new TypeError('Express and PostgreSQL pool access are required.');
  }
  const router = express.Router();
  let schemaPromise = null;

  async function ensureSchema() {
    const pool = getPool();
    if (!pool) throw new Error('Studio database is unavailable.');
    if (!schemaPromise) {
      const sql = [
        "CREATE TABLE IF NOT EXISTS mushii_studio_scripts (script_id UUID PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, owner_id TEXT NOT NULL, version INTEGER NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, word_count INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','LOCKED')), locked_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(project_id, version));",
        'CREATE INDEX IF NOT EXISTS mushii_studio_scripts_latest_idx ON mushii_studio_scripts(owner_id, project_id, version DESC);',
        'CREATE TABLE IF NOT EXISTS mushii_studio_srt_documents (document_id UUID PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, owner_id TEXT NOT NULL, script_id UUID NOT NULL REFERENCES mushii_studio_scripts(script_id) ON DELETE RESTRICT, source_filename TEXT NOT NULL, raw_content TEXT NOT NULL, cue_data JSONB NOT NULL, cue_count INTEGER NOT NULL, duration_ms BIGINT NOT NULL, parser_version TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());',
        'ALTER TABLE mushii_studio_srt_documents ADD COLUMN IF NOT EXISTS script_id UUID REFERENCES mushii_studio_scripts(script_id) ON DELETE RESTRICT;',
        'CREATE INDEX IF NOT EXISTS mushii_studio_srt_project_idx ON mushii_studio_srt_documents(owner_id, project_id, created_at DESC);',
        "CREATE TABLE IF NOT EXISTS mushii_studio_scene_plans (plan_id UUID PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, document_id UUID NOT NULL REFERENCES mushii_studio_srt_documents(document_id) ON DELETE CASCADE, owner_id TEXT NOT NULL, version INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED')), scenes JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(project_id, version));",
        'CREATE INDEX IF NOT EXISTS mushii_studio_scene_plans_latest_idx ON mushii_studio_scene_plans(owner_id, project_id, version DESC);',
        'CREATE TABLE IF NOT EXISTS mushii_studio_transcript_audits (audit_id UUID PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, document_id UUID NOT NULL REFERENCES mushii_studio_srt_documents(document_id) ON DELETE CASCADE, script_id UUID NOT NULL REFERENCES mushii_studio_scripts(script_id) ON DELETE RESTRICT, owner_id TEXT NOT NULL, report JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());',
        'CREATE INDEX IF NOT EXISTS mushii_studio_transcript_audits_latest_idx ON mushii_studio_transcript_audits(owner_id, project_id, created_at DESC);',
        'CREATE TABLE IF NOT EXISTS mushii_studio_audio_assets (audio_id UUID PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, document_id UUID NOT NULL REFERENCES mushii_studio_srt_documents(document_id) ON DELETE RESTRICT, script_id UUID NOT NULL REFERENCES mushii_studio_scripts(script_id) ON DELETE RESTRICT, owner_id TEXT NOT NULL, storage_key TEXT NOT NULL UNIQUE, original_filename TEXT NOT NULL, mime_type TEXT NOT NULL, byte_size BIGINT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());',
        'CREATE INDEX IF NOT EXISTS mushii_studio_audio_assets_latest_idx ON mushii_studio_audio_assets(owner_id, project_id, created_at DESC);',
        'CREATE TABLE IF NOT EXISTS mushii_studio_research_sources (source_id UUID PRIMARY KEY, project_id UUID NOT NULL REFERENCES mushii_studio_projects(project_id) ON DELETE CASCADE, owner_id TEXT NOT NULL, title TEXT NOT NULL, source_url TEXT NOT NULL, publisher TEXT NOT NULL DEFAULT \'\', publication_date DATE, evidence_type TEXT NOT NULL DEFAULT \'OTHER\' CHECK (evidence_type IN (\'PRIMARY\',\'SECONDARY\',\'DATASET\',\'OTHER\')), claim_note TEXT NOT NULL DEFAULT \'\', status TEXT NOT NULL DEFAULT \'UNVERIFIED\' CHECK (status IN (\'UNVERIFIED\',\'VERIFIED\',\'DISPUTED\',\'ARCHIVED\')), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());',
        'CREATE INDEX IF NOT EXISTS mushii_studio_research_sources_project_idx ON mushii_studio_research_sources(owner_id, project_id, created_at DESC);'
      ].join('\n');
      schemaPromise = pool.query(sql).catch(error => { schemaPromise = null; throw error; });
    }
    await schemaPromise;
    return pool;
  }

  async function ownerAuth(req, res, next) {
    try {
      const token = readCookie(req.headers.cookie);
      if (!token || token.length > 200) return res.status(401).json({ error: 'Sign in to access your private production room.' });
      const pool = await ensureSchema();
      const result = await pool.query(
        'SELECT token_hash, csrf_hash FROM mushii_studio_sessions WHERE token_hash=$1 AND owner_id=$2 AND expires_at>NOW()',
        [hashToken(token), OWNER_ID]
      );
      if (!result.rows.length) return res.status(401).json({ error: 'Your studio session has expired. Sign in again.' });
      req.studioProduction = { pool, session: result.rows[0] };
      next();
    } catch {
      res.status(503).json({ error: 'Private production storage is unavailable.' });
    }
  }

  function csrfGuard(req, res, next) {
    if (!sameOrigin(req)) return res.status(403).json({ error: 'Request origin rejected.' });
    const supplied = req.get('x-studio-csrf') || '';
    if (!safeHashMatch(supplied, req.studioProduction.session.csrf_hash)) {
      return res.status(403).json({ error: 'Studio security token is invalid. Refresh and try again.' });
    }
    next();
  }

  async function withTransaction(pool, callback) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch {}
      throw error;
    } finally {
      client.release();
    }
  }

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });


  router.get('/projects/:projectId/script', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const latest = await req.studioProduction.pool.query(
        'SELECT script_id,project_id,version,title,content,word_count,status,locked_at,created_at,updated_at FROM mushii_studio_scripts WHERE project_id=$1 AND owner_id=$2 ORDER BY version DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      const versions = await req.studioProduction.pool.query(
        'SELECT script_id,version,title,word_count,status,locked_at,created_at,updated_at FROM mushii_studio_scripts WHERE project_id=$1 AND owner_id=$2 ORDER BY version DESC LIMIT 50',
        [projectId, OWNER_ID]
      );
      res.json({ script: latest.rows[0] || null, versions: versions.rows });
    } catch {
      res.status(503).json({ error: 'Could not load this project script.' });
    }
  });

  router.post('/projects/:projectId/script', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    let title, content;
    try {
      title = cleanField(req.body && req.body.title, 'Script title', 160);
      content = cleanField(req.body && req.body.content, 'Script content', 100000);
      if (!title) throw new Error('Script title is required.');
      if (content.length < 20) throw new Error('Add at least 20 characters of narration before saving a script.');
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    const wordCount = content.split(/\s+/).filter(Boolean).length;

    try {
      const script = await withTransaction(req.studioProduction.pool, async client => {
        const project = await client.query(
          'SELECT project_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!project.rows.length) return null;
        const versionResult = await client.query(
          'SELECT COALESCE(MAX(version),0)+1 AS next_version FROM mushii_studio_scripts WHERE project_id=$1 AND owner_id=$2',
          [projectId, OWNER_ID]
        );
        const version = Number(versionResult.rows[0].next_version);
        const scriptId = crypto.randomUUID();
        const inserted = await client.query(
          "INSERT INTO mushii_studio_scripts(script_id,project_id,owner_id,version,title,content,word_count,status) VALUES($1,$2,$3,$4,$5,$6,$7,'DRAFT') RETURNING script_id,project_id,version,title,content,word_count,status,locked_at,created_at,updated_at",
          [scriptId, projectId, OWNER_ID, version, title, content, wordCount]
        );
        await client.query("UPDATE mushii_studio_projects SET current_stage='SCRIPT',updated_at=NOW() WHERE project_id=$1 AND owner_id=$2", [projectId, OWNER_ID]);
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'SCRIPT_VERSION_SAVED', JSON.stringify({ scriptId, version, title, wordCount })]
        );
        return inserted.rows[0];
      });
      if (!script) return res.status(404).json({ error: 'Project not found.' });
      res.status(201).json({ script });
    } catch {
      res.status(503).json({ error: 'Script version could not be saved.' });
    }
  });

  router.post('/scripts/:scriptId/lock', ownerAuth, csrfGuard, async (req, res) => {
    let scriptId;
    try { scriptId = requireUuid(req.params.scriptId, 'script ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const selected = await client.query(
          'SELECT script_id,project_id,version,content,status FROM mushii_studio_scripts WHERE script_id=$1 AND owner_id=$2 FOR UPDATE',
          [scriptId, OWNER_ID]
        );
        if (!selected.rows.length) return { missing: true };
        const script = selected.rows[0];
        if (script.status === 'LOCKED') return { script };
        const projectLock = await client.query('SELECT project_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE', [script.project_id, OWNER_ID]);
        if (!projectLock.rows.length) return { missing: true };
        const latest = await client.query(
          'SELECT MAX(version) AS latest_version FROM mushii_studio_scripts WHERE project_id=$1 AND owner_id=$2',
          [script.project_id, OWNER_ID]
        );
        if (Number(latest.rows[0].latest_version) !== Number(script.version)) return { outdated: true };
        if (String(script.content || '').trim().length < 20) return { empty: true };
        const locked = await client.query(
          "UPDATE mushii_studio_scripts SET status='LOCKED',locked_at=NOW(),updated_at=NOW() WHERE script_id=$1 AND owner_id=$2 RETURNING script_id,project_id,version,title,content,word_count,status,locked_at,created_at,updated_at",
          [scriptId, OWNER_ID]
        );
        await client.query("UPDATE mushii_studio_projects SET current_stage='VOICE',updated_at=NOW() WHERE project_id=$1 AND owner_id=$2", [script.project_id, OWNER_ID]);
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [script.project_id, OWNER_ID, 'SCRIPT_LOCKED', JSON.stringify({ scriptId, version: script.version })]
        );
        return { script: locked.rows[0] };
      });
      if (result.missing) return res.status(404).json({ error: 'Script version not found.' });
      if (result.outdated) return res.status(409).json({ error: 'Only the latest script version can be locked. Open the latest version first.' });
      if (result.empty) return res.status(400).json({ error: 'Script content is too short to lock.' });
      res.json({ script: result.script });
    } catch {
      res.status(503).json({ error: 'Script could not be locked.' });
    }
  });

  router.get('/projects/:projectId/srt', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT d.document_id,d.script_id,s.version AS script_version,s.title AS script_title,d.source_filename,d.cue_data,d.cue_count,d.duration_ms,d.parser_version,d.created_at FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_projects p ON p.project_id=d.project_id LEFT JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND p.owner_id=$2 ORDER BY d.created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ document: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest SRT document.' });
    }
  });

  router.post('/projects/:projectId/srt', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }

    const body = req.body || {};
    if (typeof body.content !== 'string') return res.status(400).json({ error: 'Choose an SRT file to upload.' });
    let parsed;
    let filename;
    try {
      const rawName = cleanField(body.filename, 'Filename', 255).replace(/\\/g, '/').split('/').pop();
      filename = rawName || 'narration.srt';
      if (!/\.srt$/i.test(filename)) throw new Error('Upload a .srt subtitle file.');
      parsed = parseSrt(body.content);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    try {
      const document = await withTransaction(req.studioProduction.pool, async client => {
        const project = await client.query(
          'SELECT project_id,channel_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!project.rows.length) return null;
        const lockedScriptResult = await client.query(
          "SELECT script_id,version,title,status FROM mushii_studio_scripts WHERE project_id=$1 AND owner_id=$2 ORDER BY version DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!lockedScriptResult.rows.length || lockedScriptResult.rows[0].status !== 'LOCKED') return { needsScriptApproval: true };
        const lockedScript = lockedScriptResult.rows[0];
        const documentId = crypto.randomUUID();
        const inserted = await client.query(
          'INSERT INTO mushii_studio_srt_documents(document_id,project_id,owner_id,script_id,source_filename,raw_content,cue_data,cue_count,duration_ms,parser_version) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10) RETURNING document_id,script_id,source_filename,cue_data,cue_count,duration_ms,parser_version,created_at',
          [documentId, projectId, OWNER_ID, lockedScript.script_id, filename, body.content, JSON.stringify(parsed.cues), parsed.cueCount, parsed.durationMs, parsed.parserVersion]
        );
        await client.query("UPDATE mushii_studio_projects SET current_stage='SRT',updated_at=NOW() WHERE project_id=$1 AND owner_id=$2", [projectId, OWNER_ID]);
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'SRT_IMPORTED', JSON.stringify({ documentId, filename, cueCount: parsed.cueCount, durationMs: parsed.durationMs })]
        );
        return inserted.rows[0];
      });
      if (!document) return res.status(404).json({ error: 'Project not found in your private studio.' });
      if (document.needsScriptApproval) return res.status(409).json({ error: 'Lock your approved script before importing its narration SRT.' });
      res.status(201).json({ document });
    } catch {
      res.status(503).json({ error: 'SRT could not be saved to private project storage.' });
    }
  });



  const rawAudioParser = typeof express.raw === 'function'
    ? express.raw({ type: () => true, limit: MAX_AUDIO_BYTES })
    : (req, res, next) => next();


  router.get('/projects/:projectId/research', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT source_id,project_id,title,source_url,publisher,publication_date,evidence_type,claim_note,status,created_at,updated_at FROM mushii_studio_research_sources WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 200',
        [projectId, OWNER_ID]
      );
      res.json({ sources: result.rows });
    } catch {
      res.status(503).json({ error: 'Could not load this project research library.' });
    }
  });

  router.post('/projects/:projectId/research', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    let source;
    try { source = normalizeResearchSource(req.body || {}); }
    catch (error) { return res.status(400).json({ error: error.message }); }

    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const project = await client.query(
          'SELECT project_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!project.rows.length) return null;
        const sourceId = crypto.randomUUID();
        const inserted = await client.query(
          "INSERT INTO mushii_studio_research_sources(source_id,project_id,owner_id,title,source_url,publisher,publication_date,evidence_type,claim_note,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'UNVERIFIED') RETURNING source_id,project_id,title,source_url,publisher,publication_date,evidence_type,claim_note,status,created_at,updated_at",
          [sourceId, projectId, OWNER_ID, source.title, source.sourceUrl, source.publisher, source.publicationDate, source.evidenceType, source.claimNote]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'RESEARCH_SOURCE_ADDED', JSON.stringify({ sourceId, title: source.title, evidenceType: source.evidenceType })]
        );
        return inserted.rows[0];
      });
      if (!result) return res.status(404).json({ error: 'Project not found.' });
      res.status(201).json({ source: result });
    } catch {
      res.status(503).json({ error: 'Research source could not be saved.' });
    }
  });

  router.patch('/research/:sourceId', ownerAuth, csrfGuard, async (req, res) => {
    if (!UUID_RE.test(String(req.params.sourceId || ''))) return res.status(400).json({ error: 'Invalid research source ID.' });
    const body = req.body || {};
    const assignments = [];
    const values = [req.params.sourceId, OWNER_ID];
    try {
      if (Object.hasOwn(body, 'status')) {
        values.push(normalizeSourceStatus(body.status));
        assignments.push('status=
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT audio_id,project_id,document_id,script_id,original_filename,mime_type,byte_size,created_at FROM mushii_studio_audio_assets WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ audio: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest private narration audio.' });
    }
  });

  router.post('/projects/:projectId/audio', ownerAuth, csrfGuard, rawAudioParser, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }

    const filename = req.query && req.query.filename;
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Choose a non-empty narration audio file.' });
    }
    if (req.body.length > MAX_AUDIO_BYTES) return res.status(413).json({ error: 'Audio file exceeds the 100 MB upload limit.' });

    let stored = null;
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const project = await client.query(
          'SELECT project_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!project.rows.length) return { missingProject: true };
        const source = await client.query(
          "SELECT d.document_id,d.script_id,s.status AS script_status,s.version AS script_version,(SELECT MAX(s2.version) FROM mushii_studio_scripts s2 WHERE s2.project_id=d.project_id AND s2.owner_id=$2) AS latest_script_version FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND s.owner_id=$2 ORDER BY d.created_at DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!source.rows.length || source.rows[0].script_status !== 'LOCKED' ||
            Number(source.rows[0].script_version) !== Number(source.rows[0].latest_script_version)) return { missingNarration: true };
        const linked = source.rows[0];
        const audioId = crypto.randomUUID();
        stored = await storeAudio({
          buffer: req.body,
          filename,
          storageDir: env.STUDIO_STORAGE_DIR,
          audioId
        });
        const inserted = await client.query(
          'INSERT INTO mushii_studio_audio_assets(audio_id,project_id,document_id,script_id,owner_id,storage_key,original_filename,mime_type,byte_size) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING audio_id,project_id,document_id,script_id,original_filename,mime_type,byte_size,created_at',
          [audioId, projectId, linked.document_id, linked.script_id, OWNER_ID, stored.storageKey, stored.originalFilename, stored.mimeType, stored.byteSize]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'NARRATION_AUDIO_IMPORTED', JSON.stringify({ audioId, documentId: linked.document_id, scriptId: linked.script_id, filename: stored.originalFilename, byteSize: stored.byteSize })]
        );
        return { audio: inserted.rows[0] };
      });
      if (result.missingProject) return res.status(404).json({ error: 'Project not found.' });
      if (result.missingNarration) return res.status(409).json({ error: 'Import an SRT linked to your locked script before uploading its narration audio.' });
      res.status(201).json({ audio: result.audio });
    } catch (error) {
      if (stored) {
        await removeStoredAudio({ storageKey: stored.storageKey, storageDir: env.STUDIO_STORAGE_DIR }).catch(() => {});
      }
      const message = String(error && error.message || '');
      if (/STUDIO_STORAGE_DIR|persistent private volume|outside the application repository/.test(message)) {
        return res.status(503).json({ error: message });
      }
      if (/audio filename|Supported audio formats|does not match|non-empty audio|100 MB/.test(message)) {
        return res.status(400).json({ error: message });
      }
      res.status(503).json({ error: 'Private narration audio could not be saved.' });
    }
  });

  router.get('/audio/:audioId/play', ownerAuth, async (req, res) => {
    if (!UUID_RE.test(String(req.params.audioId || ''))) return res.status(400).json({ error: 'Invalid audio ID.' });
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT storage_key,original_filename,mime_type,byte_size FROM mushii_studio_audio_assets WHERE audio_id=$1 AND owner_id=$2',
        [req.params.audioId, OWNER_ID]
      );
      if (!result.rows.length) return res.status(404).json({ error: 'Narration audio was not found.' });
      const audio = result.rows[0];
      const absolutePath = await getStoredAudioPath({ storageKey: audio.storage_key, storageDir: env.STUDIO_STORAGE_DIR });
      const stat = await fs.promises.stat(absolutePath);
      const size = stat.size;
      let start = 0;
      let end = Math.max(0, size - 1);
      let status = 200;

      const range = req.headers.range;
      if (range) {
        const match = String(range).match(/^bytes=(\d*)-(\d*)$/);
        if (!match || (!match[1] && !match[2])) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return res.status(416).end();
        }
        if (!match[1]) {
          const suffix = Number(match[2]);
          if (!Number.isSafeInteger(suffix) || suffix <= 0) {
            res.setHeader('Content-Range', 'bytes */' + size);
            return res.status(416).end();
          }
          start = Math.max(0, size - suffix);
        } else {
          start = Number(match[1]);
          end = match[2] ? Number(match[2]) : end;
        }
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return res.status(416).end();
        }
        end = Math.min(end, size - 1);
        status = 206;
        res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
      }

      res.status(status);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', audio.mime_type);
      res.setHeader('Content-Length', String(end - start + 1));
      res.setHeader('Content-Disposition', 'inline; filename="' + String(audio.original_filename || 'narration-audio').replace(/["\\\\\\r\\n]/g, '_') + '"');
      const stream = fs.createReadStream(absolutePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) res.status(404).end();
        else res.destroy();
      });
      stream.pipe(res);
    } catch {
      res.status(503).json({ error: 'Private narration audio is unavailable.' });
    }
  });

  router.get('/projects/:projectId/srt/audit', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT audit_id,document_id,script_id,report,created_at FROM mushii_studio_transcript_audits WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ audit: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest narration text check.' });
    }
  });

  router.post('/projects/:projectId/srt/audit', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const latest = await client.query(
          "SELECT d.document_id,d.script_id,d.cue_data,s.version AS script_version,s.title AS script_title,s.content AS script_content FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_projects p ON p.project_id=d.project_id INNER JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND p.owner_id=$2 AND s.owner_id=$2 AND s.status='LOCKED' ORDER BY d.created_at DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!latest.rows.length) return { missing: true };
        const source = latest.rows[0];
        const transcript = (Array.isArray(source.cue_data) ? source.cue_data : JSON.parse(source.cue_data)).map(cue => cue.text).join(' ');
        const report = compareTranscriptToScript(source.script_content, transcript);
        report.scriptVersion = Number(source.script_version);
        report.scriptTitle = source.script_title;
        const auditId = crypto.randomUUID();
        const inserted = await client.query(
          'INSERT INTO mushii_studio_transcript_audits(audit_id,project_id,document_id,script_id,owner_id,report) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING audit_id,document_id,script_id,report,created_at',
          [auditId, projectId, source.document_id, source.script_id, OWNER_ID, JSON.stringify(report)]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'NARRATION_TEXT_AUDITED', JSON.stringify({ auditId, documentId: source.document_id, scriptId: source.script_id, status: report.status, similarityPercent: report.similarityPercent })]
        );
        return inserted.rows[0];
      });
      if (result.missing) return res.status(409).json({ error: 'Import an SRT linked to your locked script before checking narration text.' });
      res.status(201).json({ audit: result });
    } catch {
      res.status(503).json({ error: 'Narration text check could not be completed.' });
    }
  });

  router.post('/projects/:projectId/scene-plans', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const requestedDocumentId = req.body && req.body.documentId;
    if (requestedDocumentId && !UUID_RE.test(String(requestedDocumentId))) return res.status(400).json({ error: 'Invalid SRT document ID.' });

    try {
      const plan = await withTransaction(req.studioProduction.pool, async client => {
        const projectResult = await client.query(
          'SELECT project_id,channel_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!projectResult.rows.length) return { missing: 'project' };
        const project = projectResult.rows[0];
        const documentResult = requestedDocumentId
          ? await client.query('SELECT document_id,cue_data FROM mushii_studio_srt_documents WHERE document_id=$1 AND project_id=$2 AND owner_id=$3', [requestedDocumentId, projectId, OWNER_ID])
          : await client.query('SELECT document_id,cue_data FROM mushii_studio_srt_documents WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1', [projectId, OWNER_ID]);
        if (!documentResult.rows.length) return { missing: 'srt' };
        const document = documentResult.rows[0];
        const scenes = generateSceneDraft(document.cue_data, project.channel_id);
        const versionResult = await client.query('SELECT COALESCE(MAX(version),0)+1 AS next_version FROM mushii_studio_scene_plans WHERE project_id=$1 AND owner_id=$2', [projectId, OWNER_ID]);
        const version = Number(versionResult.rows[0].next_version);
        const planId = crypto.randomUUID();
        const inserted = await client.query(
          "INSERT INTO mushii_studio_scene_plans(plan_id,project_id,document_id,owner_id,version,revision,status,scenes) VALUES($1,$2,$3,$4,$5,1,'DRAFT',$6::jsonb) RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [planId, projectId, document.document_id, OWNER_ID, version, JSON.stringify(scenes)]
        );
        await client.query("UPDATE mushii_studio_projects SET current_stage='SCENES',updated_at=NOW() WHERE project_id=$1 AND owner_id=$2", [projectId, OWNER_ID]);
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'SCENE_PLAN_CREATED', JSON.stringify({ planId, documentId: document.document_id, version, sceneCount: scenes.length, source: 'deterministic-srt-grouping' })]
        );
        return inserted.rows[0];
      });
      if (plan.missing === 'project') return res.status(404).json({ error: 'Project not found.' });
      if (plan.missing === 'srt') return res.status(409).json({ error: 'Import your narration SRT before creating scenes.' });
      res.status(201).json({ plan });
    } catch (error) {
      res.status(400).json({ error: error.message || 'Scene draft could not be created.' });
    }
  });

  router.get('/projects/:projectId/scene-plans/latest', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT s.plan_id,s.project_id,s.document_id,s.version,s.revision,s.status,s.scenes,s.created_at,s.updated_at FROM mushii_studio_scene_plans s INNER JOIN mushii_studio_projects p ON p.project_id=s.project_id WHERE s.project_id=$1 AND s.owner_id=$2 AND p.owner_id=$2 ORDER BY s.version DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ plan: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest scene plan.' });
    }
  });

  router.patch('/scene-plans/:planId/scenes/:sceneIndex', ownerAuth, csrfGuard, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const sceneIndex = Number(req.params.sceneIndex);
    if (!Number.isInteger(sceneIndex) || sceneIndex < 1 || sceneIndex > 5000) return res.status(400).json({ error: 'Invalid scene number.' });
    const body = req.body || {};
    const edits = {};
    try {
      for (const [key, spec] of Object.entries(EDITABLE_SCENE_FIELDS)) {
        if (Object.hasOwn(body, key)) edits[key] = cleanField(body[key], key, spec.max);
      }
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    if (!Object.keys(edits).length) return res.status(400).json({ error: 'No supported scene edits were provided.' });

    try {
      const updated = await withTransaction(req.studioProduction.pool, async client => {
        const selected = await client.query(
          'SELECT plan_id,project_id,scenes,status FROM mushii_studio_scene_plans WHERE plan_id=$1 AND owner_id=$2 FOR UPDATE',
          [planId, OWNER_ID]
        );
        if (!selected.rows.length) return { missing: true };
        const plan = selected.rows[0];
        const scenes = Array.isArray(plan.scenes) ? plan.scenes : JSON.parse(plan.scenes);
        const scene = scenes.find(item => Number(item.sceneIndex) === sceneIndex);
        if (!scene) return { missingScene: true };
        Object.assign(scene, edits);
        const saved = await client.query(
          "UPDATE mushii_studio_scene_plans SET scenes=$1::jsonb,revision=revision+1,status='DRAFT',updated_at=NOW() WHERE plan_id=$2 AND owner_id=$3 RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [JSON.stringify(scenes), planId, OWNER_ID]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [plan.project_id, OWNER_ID, 'SCENE_EDITED', JSON.stringify({ planId, sceneIndex, fields: Object.keys(edits) })]
        );
        return { plan: saved.rows[0] };
      });
      if (updated.missing) return res.status(404).json({ error: 'Scene plan not found.' });
      if (updated.missingScene) return res.status(404).json({ error: 'Scene number not found.' });
      res.json({ plan: updated.plan });
    } catch {
      res.status(503).json({ error: 'Scene changes could not be saved.' });
    }
  });

  router.post('/scene-plans/:planId/approve', ownerAuth, csrfGuard, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const updated = await client.query(
          "UPDATE mushii_studio_scene_plans SET status='APPROVED',updated_at=NOW() WHERE plan_id=$1 AND owner_id=$2 RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [planId, OWNER_ID]
        );
        if (!updated.rows.length) return null;
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [updated.rows[0].project_id, OWNER_ID, 'SCENE_PLAN_APPROVED', JSON.stringify({ planId, version: updated.rows[0].version, revision: updated.rows[0].revision })]
        );
        return updated.rows[0];
      });
      if (!result) return res.status(404).json({ error: 'Scene plan not found.' });
      res.json({ plan: result });
    } catch {
      res.status(503).json({ error: 'Scene plan could not be approved.' });
    }
  });

  router.get('/scene-plans/:planId/capcut.csv', ownerAuth, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT scenes FROM mushii_studio_scene_plans WHERE plan_id=$1 AND owner_id=$2',
        [planId, OWNER_ID]
      );
      if (!result.rows.length) return res.status(404).json({ error: 'Scene plan not found.' });
      const csv = buildCapCutCsv(result.rows[0].scenes);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mushii-capcut-edit-sheet.csv"');
      res.send(csv);
    } catch {
      res.status(503).json({ error: 'CapCut edit sheet could not be exported.' });
    }
  });

  return router;
}

module.exports = { createStudioProductionRouter, OWNER_ID, COOKIE_NAME };
 + values.length);
      }
      if (Object.hasOwn(body, 'claimNote')) {
        values.push(cleanText(body.claimNote, 'Claim note', 4000, false));
        assignments.push('claim_note=
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT audio_id,project_id,document_id,script_id,original_filename,mime_type,byte_size,created_at FROM mushii_studio_audio_assets WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ audio: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest private narration audio.' });
    }
  });

  router.post('/projects/:projectId/audio', ownerAuth, csrfGuard, rawAudioParser, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }

    const filename = req.query && req.query.filename;
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Choose a non-empty narration audio file.' });
    }
    if (req.body.length > MAX_AUDIO_BYTES) return res.status(413).json({ error: 'Audio file exceeds the 100 MB upload limit.' });

    let stored = null;
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const project = await client.query(
          'SELECT project_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!project.rows.length) return { missingProject: true };
        const source = await client.query(
          "SELECT d.document_id,d.script_id,s.status AS script_status,s.version AS script_version,(SELECT MAX(s2.version) FROM mushii_studio_scripts s2 WHERE s2.project_id=d.project_id AND s2.owner_id=$2) AS latest_script_version FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND s.owner_id=$2 ORDER BY d.created_at DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!source.rows.length || source.rows[0].script_status !== 'LOCKED' ||
            Number(source.rows[0].script_version) !== Number(source.rows[0].latest_script_version)) return { missingNarration: true };
        const linked = source.rows[0];
        const audioId = crypto.randomUUID();
        stored = await storeAudio({
          buffer: req.body,
          filename,
          storageDir: env.STUDIO_STORAGE_DIR,
          audioId
        });
        const inserted = await client.query(
          'INSERT INTO mushii_studio_audio_assets(audio_id,project_id,document_id,script_id,owner_id,storage_key,original_filename,mime_type,byte_size) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING audio_id,project_id,document_id,script_id,original_filename,mime_type,byte_size,created_at',
          [audioId, projectId, linked.document_id, linked.script_id, OWNER_ID, stored.storageKey, stored.originalFilename, stored.mimeType, stored.byteSize]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'NARRATION_AUDIO_IMPORTED', JSON.stringify({ audioId, documentId: linked.document_id, scriptId: linked.script_id, filename: stored.originalFilename, byteSize: stored.byteSize })]
        );
        return { audio: inserted.rows[0] };
      });
      if (result.missingProject) return res.status(404).json({ error: 'Project not found.' });
      if (result.missingNarration) return res.status(409).json({ error: 'Import an SRT linked to your locked script before uploading its narration audio.' });
      res.status(201).json({ audio: result.audio });
    } catch (error) {
      if (stored) {
        await removeStoredAudio({ storageKey: stored.storageKey, storageDir: env.STUDIO_STORAGE_DIR }).catch(() => {});
      }
      const message = String(error && error.message || '');
      if (/STUDIO_STORAGE_DIR|persistent private volume|outside the application repository/.test(message)) {
        return res.status(503).json({ error: message });
      }
      if (/audio filename|Supported audio formats|does not match|non-empty audio|100 MB/.test(message)) {
        return res.status(400).json({ error: message });
      }
      res.status(503).json({ error: 'Private narration audio could not be saved.' });
    }
  });

  router.get('/audio/:audioId/play', ownerAuth, async (req, res) => {
    if (!UUID_RE.test(String(req.params.audioId || ''))) return res.status(400).json({ error: 'Invalid audio ID.' });
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT storage_key,original_filename,mime_type,byte_size FROM mushii_studio_audio_assets WHERE audio_id=$1 AND owner_id=$2',
        [req.params.audioId, OWNER_ID]
      );
      if (!result.rows.length) return res.status(404).json({ error: 'Narration audio was not found.' });
      const audio = result.rows[0];
      const absolutePath = await getStoredAudioPath({ storageKey: audio.storage_key, storageDir: env.STUDIO_STORAGE_DIR });
      const stat = await fs.promises.stat(absolutePath);
      const size = stat.size;
      let start = 0;
      let end = Math.max(0, size - 1);
      let status = 200;

      const range = req.headers.range;
      if (range) {
        const match = String(range).match(/^bytes=(\d*)-(\d*)$/);
        if (!match || (!match[1] && !match[2])) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return res.status(416).end();
        }
        if (!match[1]) {
          const suffix = Number(match[2]);
          if (!Number.isSafeInteger(suffix) || suffix <= 0) {
            res.setHeader('Content-Range', 'bytes */' + size);
            return res.status(416).end();
          }
          start = Math.max(0, size - suffix);
        } else {
          start = Number(match[1]);
          end = match[2] ? Number(match[2]) : end;
        }
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return res.status(416).end();
        }
        end = Math.min(end, size - 1);
        status = 206;
        res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
      }

      res.status(status);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', audio.mime_type);
      res.setHeader('Content-Length', String(end - start + 1));
      res.setHeader('Content-Disposition', 'inline; filename="' + String(audio.original_filename || 'narration-audio').replace(/["\\\\\\r\\n]/g, '_') + '"');
      const stream = fs.createReadStream(absolutePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) res.status(404).end();
        else res.destroy();
      });
      stream.pipe(res);
    } catch {
      res.status(503).json({ error: 'Private narration audio is unavailable.' });
    }
  });

  router.get('/projects/:projectId/srt/audit', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT audit_id,document_id,script_id,report,created_at FROM mushii_studio_transcript_audits WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ audit: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest narration text check.' });
    }
  });

  router.post('/projects/:projectId/srt/audit', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const latest = await client.query(
          "SELECT d.document_id,d.script_id,d.cue_data,s.version AS script_version,s.title AS script_title,s.content AS script_content FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_projects p ON p.project_id=d.project_id INNER JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND p.owner_id=$2 AND s.owner_id=$2 AND s.status='LOCKED' ORDER BY d.created_at DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!latest.rows.length) return { missing: true };
        const source = latest.rows[0];
        const transcript = (Array.isArray(source.cue_data) ? source.cue_data : JSON.parse(source.cue_data)).map(cue => cue.text).join(' ');
        const report = compareTranscriptToScript(source.script_content, transcript);
        report.scriptVersion = Number(source.script_version);
        report.scriptTitle = source.script_title;
        const auditId = crypto.randomUUID();
        const inserted = await client.query(
          'INSERT INTO mushii_studio_transcript_audits(audit_id,project_id,document_id,script_id,owner_id,report) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING audit_id,document_id,script_id,report,created_at',
          [auditId, projectId, source.document_id, source.script_id, OWNER_ID, JSON.stringify(report)]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'NARRATION_TEXT_AUDITED', JSON.stringify({ auditId, documentId: source.document_id, scriptId: source.script_id, status: report.status, similarityPercent: report.similarityPercent })]
        );
        return inserted.rows[0];
      });
      if (result.missing) return res.status(409).json({ error: 'Import an SRT linked to your locked script before checking narration text.' });
      res.status(201).json({ audit: result });
    } catch {
      res.status(503).json({ error: 'Narration text check could not be completed.' });
    }
  });

  router.post('/projects/:projectId/scene-plans', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const requestedDocumentId = req.body && req.body.documentId;
    if (requestedDocumentId && !UUID_RE.test(String(requestedDocumentId))) return res.status(400).json({ error: 'Invalid SRT document ID.' });

    try {
      const plan = await withTransaction(req.studioProduction.pool, async client => {
        const projectResult = await client.query(
          'SELECT project_id,channel_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!projectResult.rows.length) return { missing: 'project' };
        const project = projectResult.rows[0];
        const documentResult = requestedDocumentId
          ? await client.query('SELECT document_id,cue_data FROM mushii_studio_srt_documents WHERE document_id=$1 AND project_id=$2 AND owner_id=$3', [requestedDocumentId, projectId, OWNER_ID])
          : await client.query('SELECT document_id,cue_data FROM mushii_studio_srt_documents WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1', [projectId, OWNER_ID]);
        if (!documentResult.rows.length) return { missing: 'srt' };
        const document = documentResult.rows[0];
        const scenes = generateSceneDraft(document.cue_data, project.channel_id);
        const versionResult = await client.query('SELECT COALESCE(MAX(version),0)+1 AS next_version FROM mushii_studio_scene_plans WHERE project_id=$1 AND owner_id=$2', [projectId, OWNER_ID]);
        const version = Number(versionResult.rows[0].next_version);
        const planId = crypto.randomUUID();
        const inserted = await client.query(
          "INSERT INTO mushii_studio_scene_plans(plan_id,project_id,document_id,owner_id,version,revision,status,scenes) VALUES($1,$2,$3,$4,$5,1,'DRAFT',$6::jsonb) RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [planId, projectId, document.document_id, OWNER_ID, version, JSON.stringify(scenes)]
        );
        await client.query("UPDATE mushii_studio_projects SET current_stage='SCENES',updated_at=NOW() WHERE project_id=$1 AND owner_id=$2", [projectId, OWNER_ID]);
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'SCENE_PLAN_CREATED', JSON.stringify({ planId, documentId: document.document_id, version, sceneCount: scenes.length, source: 'deterministic-srt-grouping' })]
        );
        return inserted.rows[0];
      });
      if (plan.missing === 'project') return res.status(404).json({ error: 'Project not found.' });
      if (plan.missing === 'srt') return res.status(409).json({ error: 'Import your narration SRT before creating scenes.' });
      res.status(201).json({ plan });
    } catch (error) {
      res.status(400).json({ error: error.message || 'Scene draft could not be created.' });
    }
  });

  router.get('/projects/:projectId/scene-plans/latest', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT s.plan_id,s.project_id,s.document_id,s.version,s.revision,s.status,s.scenes,s.created_at,s.updated_at FROM mushii_studio_scene_plans s INNER JOIN mushii_studio_projects p ON p.project_id=s.project_id WHERE s.project_id=$1 AND s.owner_id=$2 AND p.owner_id=$2 ORDER BY s.version DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ plan: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest scene plan.' });
    }
  });

  router.patch('/scene-plans/:planId/scenes/:sceneIndex', ownerAuth, csrfGuard, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const sceneIndex = Number(req.params.sceneIndex);
    if (!Number.isInteger(sceneIndex) || sceneIndex < 1 || sceneIndex > 5000) return res.status(400).json({ error: 'Invalid scene number.' });
    const body = req.body || {};
    const edits = {};
    try {
      for (const [key, spec] of Object.entries(EDITABLE_SCENE_FIELDS)) {
        if (Object.hasOwn(body, key)) edits[key] = cleanField(body[key], key, spec.max);
      }
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    if (!Object.keys(edits).length) return res.status(400).json({ error: 'No supported scene edits were provided.' });

    try {
      const updated = await withTransaction(req.studioProduction.pool, async client => {
        const selected = await client.query(
          'SELECT plan_id,project_id,scenes,status FROM mushii_studio_scene_plans WHERE plan_id=$1 AND owner_id=$2 FOR UPDATE',
          [planId, OWNER_ID]
        );
        if (!selected.rows.length) return { missing: true };
        const plan = selected.rows[0];
        const scenes = Array.isArray(plan.scenes) ? plan.scenes : JSON.parse(plan.scenes);
        const scene = scenes.find(item => Number(item.sceneIndex) === sceneIndex);
        if (!scene) return { missingScene: true };
        Object.assign(scene, edits);
        const saved = await client.query(
          "UPDATE mushii_studio_scene_plans SET scenes=$1::jsonb,revision=revision+1,status='DRAFT',updated_at=NOW() WHERE plan_id=$2 AND owner_id=$3 RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [JSON.stringify(scenes), planId, OWNER_ID]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [plan.project_id, OWNER_ID, 'SCENE_EDITED', JSON.stringify({ planId, sceneIndex, fields: Object.keys(edits) })]
        );
        return { plan: saved.rows[0] };
      });
      if (updated.missing) return res.status(404).json({ error: 'Scene plan not found.' });
      if (updated.missingScene) return res.status(404).json({ error: 'Scene number not found.' });
      res.json({ plan: updated.plan });
    } catch {
      res.status(503).json({ error: 'Scene changes could not be saved.' });
    }
  });

  router.post('/scene-plans/:planId/approve', ownerAuth, csrfGuard, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const updated = await client.query(
          "UPDATE mushii_studio_scene_plans SET status='APPROVED',updated_at=NOW() WHERE plan_id=$1 AND owner_id=$2 RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [planId, OWNER_ID]
        );
        if (!updated.rows.length) return null;
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [updated.rows[0].project_id, OWNER_ID, 'SCENE_PLAN_APPROVED', JSON.stringify({ planId, version: updated.rows[0].version, revision: updated.rows[0].revision })]
        );
        return updated.rows[0];
      });
      if (!result) return res.status(404).json({ error: 'Scene plan not found.' });
      res.json({ plan: result });
    } catch {
      res.status(503).json({ error: 'Scene plan could not be approved.' });
    }
  });

  router.get('/scene-plans/:planId/capcut.csv', ownerAuth, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT scenes FROM mushii_studio_scene_plans WHERE plan_id=$1 AND owner_id=$2',
        [planId, OWNER_ID]
      );
      if (!result.rows.length) return res.status(404).json({ error: 'Scene plan not found.' });
      const csv = buildCapCutCsv(result.rows[0].scenes);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mushii-capcut-edit-sheet.csv"');
      res.send(csv);
    } catch {
      res.status(503).json({ error: 'CapCut edit sheet could not be exported.' });
    }
  });

  return router;
}

module.exports = { createStudioProductionRouter, OWNER_ID, COOKIE_NAME };
 + values.length);
      }
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    if (!assignments.length) return res.status(400).json({ error: 'No supported research source changes were provided.' });
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const updated = await client.query(
          'UPDATE mushii_studio_research_sources SET ' + assignments.join(',') + ',updated_at=NOW() WHERE source_id=$1 AND owner_id=$2 RETURNING source_id,project_id,title,source_url,publisher,publication_date,evidence_type,claim_note,status,created_at,updated_at',
          values
        );
        if (!updated.rows.length) return null;
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [updated.rows[0].project_id, OWNER_ID, 'RESEARCH_SOURCE_UPDATED', JSON.stringify({ sourceId: req.params.sourceId, status: updated.rows[0].status })]
        );
        return updated.rows[0];
      });
      if (!result) return res.status(404).json({ error: 'Research source not found.' });
      res.json({ source: result });
    } catch {
      res.status(503).json({ error: 'Research source could not be updated.' });
    }
  });

  router.get('/projects/:projectId/audio/latest', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT audio_id,project_id,document_id,script_id,original_filename,mime_type,byte_size,created_at FROM mushii_studio_audio_assets WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ audio: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest private narration audio.' });
    }
  });

  router.post('/projects/:projectId/audio', ownerAuth, csrfGuard, rawAudioParser, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }

    const filename = req.query && req.query.filename;
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Choose a non-empty narration audio file.' });
    }
    if (req.body.length > MAX_AUDIO_BYTES) return res.status(413).json({ error: 'Audio file exceeds the 100 MB upload limit.' });

    let stored = null;
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const project = await client.query(
          'SELECT project_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!project.rows.length) return { missingProject: true };
        const source = await client.query(
          "SELECT d.document_id,d.script_id,s.status AS script_status,s.version AS script_version,(SELECT MAX(s2.version) FROM mushii_studio_scripts s2 WHERE s2.project_id=d.project_id AND s2.owner_id=$2) AS latest_script_version FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND s.owner_id=$2 ORDER BY d.created_at DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!source.rows.length || source.rows[0].script_status !== 'LOCKED' ||
            Number(source.rows[0].script_version) !== Number(source.rows[0].latest_script_version)) return { missingNarration: true };
        const linked = source.rows[0];
        const audioId = crypto.randomUUID();
        stored = await storeAudio({
          buffer: req.body,
          filename,
          storageDir: env.STUDIO_STORAGE_DIR,
          audioId
        });
        const inserted = await client.query(
          'INSERT INTO mushii_studio_audio_assets(audio_id,project_id,document_id,script_id,owner_id,storage_key,original_filename,mime_type,byte_size) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING audio_id,project_id,document_id,script_id,original_filename,mime_type,byte_size,created_at',
          [audioId, projectId, linked.document_id, linked.script_id, OWNER_ID, stored.storageKey, stored.originalFilename, stored.mimeType, stored.byteSize]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'NARRATION_AUDIO_IMPORTED', JSON.stringify({ audioId, documentId: linked.document_id, scriptId: linked.script_id, filename: stored.originalFilename, byteSize: stored.byteSize })]
        );
        return { audio: inserted.rows[0] };
      });
      if (result.missingProject) return res.status(404).json({ error: 'Project not found.' });
      if (result.missingNarration) return res.status(409).json({ error: 'Import an SRT linked to your locked script before uploading its narration audio.' });
      res.status(201).json({ audio: result.audio });
    } catch (error) {
      if (stored) {
        await removeStoredAudio({ storageKey: stored.storageKey, storageDir: env.STUDIO_STORAGE_DIR }).catch(() => {});
      }
      const message = String(error && error.message || '');
      if (/STUDIO_STORAGE_DIR|persistent private volume|outside the application repository/.test(message)) {
        return res.status(503).json({ error: message });
      }
      if (/audio filename|Supported audio formats|does not match|non-empty audio|100 MB/.test(message)) {
        return res.status(400).json({ error: message });
      }
      res.status(503).json({ error: 'Private narration audio could not be saved.' });
    }
  });

  router.get('/audio/:audioId/play', ownerAuth, async (req, res) => {
    if (!UUID_RE.test(String(req.params.audioId || ''))) return res.status(400).json({ error: 'Invalid audio ID.' });
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT storage_key,original_filename,mime_type,byte_size FROM mushii_studio_audio_assets WHERE audio_id=$1 AND owner_id=$2',
        [req.params.audioId, OWNER_ID]
      );
      if (!result.rows.length) return res.status(404).json({ error: 'Narration audio was not found.' });
      const audio = result.rows[0];
      const absolutePath = await getStoredAudioPath({ storageKey: audio.storage_key, storageDir: env.STUDIO_STORAGE_DIR });
      const stat = await fs.promises.stat(absolutePath);
      const size = stat.size;
      let start = 0;
      let end = Math.max(0, size - 1);
      let status = 200;

      const range = req.headers.range;
      if (range) {
        const match = String(range).match(/^bytes=(\d*)-(\d*)$/);
        if (!match || (!match[1] && !match[2])) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return res.status(416).end();
        }
        if (!match[1]) {
          const suffix = Number(match[2]);
          if (!Number.isSafeInteger(suffix) || suffix <= 0) {
            res.setHeader('Content-Range', 'bytes */' + size);
            return res.status(416).end();
          }
          start = Math.max(0, size - suffix);
        } else {
          start = Number(match[1]);
          end = match[2] ? Number(match[2]) : end;
        }
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return res.status(416).end();
        }
        end = Math.min(end, size - 1);
        status = 206;
        res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
      }

      res.status(status);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', audio.mime_type);
      res.setHeader('Content-Length', String(end - start + 1));
      res.setHeader('Content-Disposition', 'inline; filename="' + String(audio.original_filename || 'narration-audio').replace(/["\\\\\\r\\n]/g, '_') + '"');
      const stream = fs.createReadStream(absolutePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) res.status(404).end();
        else res.destroy();
      });
      stream.pipe(res);
    } catch {
      res.status(503).json({ error: 'Private narration audio is unavailable.' });
    }
  });

  router.get('/projects/:projectId/srt/audit', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT audit_id,document_id,script_id,report,created_at FROM mushii_studio_transcript_audits WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ audit: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest narration text check.' });
    }
  });

  router.post('/projects/:projectId/srt/audit', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const latest = await client.query(
          "SELECT d.document_id,d.script_id,d.cue_data,s.version AS script_version,s.title AS script_title,s.content AS script_content FROM mushii_studio_srt_documents d INNER JOIN mushii_studio_projects p ON p.project_id=d.project_id INNER JOIN mushii_studio_scripts s ON s.script_id=d.script_id WHERE d.project_id=$1 AND d.owner_id=$2 AND p.owner_id=$2 AND s.owner_id=$2 AND s.status='LOCKED' ORDER BY d.created_at DESC LIMIT 1",
          [projectId, OWNER_ID]
        );
        if (!latest.rows.length) return { missing: true };
        const source = latest.rows[0];
        const transcript = (Array.isArray(source.cue_data) ? source.cue_data : JSON.parse(source.cue_data)).map(cue => cue.text).join(' ');
        const report = compareTranscriptToScript(source.script_content, transcript);
        report.scriptVersion = Number(source.script_version);
        report.scriptTitle = source.script_title;
        const auditId = crypto.randomUUID();
        const inserted = await client.query(
          'INSERT INTO mushii_studio_transcript_audits(audit_id,project_id,document_id,script_id,owner_id,report) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING audit_id,document_id,script_id,report,created_at',
          [auditId, projectId, source.document_id, source.script_id, OWNER_ID, JSON.stringify(report)]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'NARRATION_TEXT_AUDITED', JSON.stringify({ auditId, documentId: source.document_id, scriptId: source.script_id, status: report.status, similarityPercent: report.similarityPercent })]
        );
        return inserted.rows[0];
      });
      if (result.missing) return res.status(409).json({ error: 'Import an SRT linked to your locked script before checking narration text.' });
      res.status(201).json({ audit: result });
    } catch {
      res.status(503).json({ error: 'Narration text check could not be completed.' });
    }
  });

  router.post('/projects/:projectId/scene-plans', ownerAuth, csrfGuard, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const requestedDocumentId = req.body && req.body.documentId;
    if (requestedDocumentId && !UUID_RE.test(String(requestedDocumentId))) return res.status(400).json({ error: 'Invalid SRT document ID.' });

    try {
      const plan = await withTransaction(req.studioProduction.pool, async client => {
        const projectResult = await client.query(
          'SELECT project_id,channel_id FROM mushii_studio_projects WHERE project_id=$1 AND owner_id=$2 FOR UPDATE',
          [projectId, OWNER_ID]
        );
        if (!projectResult.rows.length) return { missing: 'project' };
        const project = projectResult.rows[0];
        const documentResult = requestedDocumentId
          ? await client.query('SELECT document_id,cue_data FROM mushii_studio_srt_documents WHERE document_id=$1 AND project_id=$2 AND owner_id=$3', [requestedDocumentId, projectId, OWNER_ID])
          : await client.query('SELECT document_id,cue_data FROM mushii_studio_srt_documents WHERE project_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1', [projectId, OWNER_ID]);
        if (!documentResult.rows.length) return { missing: 'srt' };
        const document = documentResult.rows[0];
        const scenes = generateSceneDraft(document.cue_data, project.channel_id);
        const versionResult = await client.query('SELECT COALESCE(MAX(version),0)+1 AS next_version FROM mushii_studio_scene_plans WHERE project_id=$1 AND owner_id=$2', [projectId, OWNER_ID]);
        const version = Number(versionResult.rows[0].next_version);
        const planId = crypto.randomUUID();
        const inserted = await client.query(
          "INSERT INTO mushii_studio_scene_plans(plan_id,project_id,document_id,owner_id,version,revision,status,scenes) VALUES($1,$2,$3,$4,$5,1,'DRAFT',$6::jsonb) RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [planId, projectId, document.document_id, OWNER_ID, version, JSON.stringify(scenes)]
        );
        await client.query("UPDATE mushii_studio_projects SET current_stage='SCENES',updated_at=NOW() WHERE project_id=$1 AND owner_id=$2", [projectId, OWNER_ID]);
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [projectId, OWNER_ID, 'SCENE_PLAN_CREATED', JSON.stringify({ planId, documentId: document.document_id, version, sceneCount: scenes.length, source: 'deterministic-srt-grouping' })]
        );
        return inserted.rows[0];
      });
      if (plan.missing === 'project') return res.status(404).json({ error: 'Project not found.' });
      if (plan.missing === 'srt') return res.status(409).json({ error: 'Import your narration SRT before creating scenes.' });
      res.status(201).json({ plan });
    } catch (error) {
      res.status(400).json({ error: error.message || 'Scene draft could not be created.' });
    }
  });

  router.get('/projects/:projectId/scene-plans/latest', ownerAuth, async (req, res) => {
    let projectId;
    try { projectId = requireUuid(req.params.projectId, 'project ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT s.plan_id,s.project_id,s.document_id,s.version,s.revision,s.status,s.scenes,s.created_at,s.updated_at FROM mushii_studio_scene_plans s INNER JOIN mushii_studio_projects p ON p.project_id=s.project_id WHERE s.project_id=$1 AND s.owner_id=$2 AND p.owner_id=$2 ORDER BY s.version DESC LIMIT 1',
        [projectId, OWNER_ID]
      );
      res.json({ plan: result.rows[0] || null });
    } catch {
      res.status(503).json({ error: 'Could not load the latest scene plan.' });
    }
  });

  router.patch('/scene-plans/:planId/scenes/:sceneIndex', ownerAuth, csrfGuard, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    const sceneIndex = Number(req.params.sceneIndex);
    if (!Number.isInteger(sceneIndex) || sceneIndex < 1 || sceneIndex > 5000) return res.status(400).json({ error: 'Invalid scene number.' });
    const body = req.body || {};
    const edits = {};
    try {
      for (const [key, spec] of Object.entries(EDITABLE_SCENE_FIELDS)) {
        if (Object.hasOwn(body, key)) edits[key] = cleanField(body[key], key, spec.max);
      }
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    if (!Object.keys(edits).length) return res.status(400).json({ error: 'No supported scene edits were provided.' });

    try {
      const updated = await withTransaction(req.studioProduction.pool, async client => {
        const selected = await client.query(
          'SELECT plan_id,project_id,scenes,status FROM mushii_studio_scene_plans WHERE plan_id=$1 AND owner_id=$2 FOR UPDATE',
          [planId, OWNER_ID]
        );
        if (!selected.rows.length) return { missing: true };
        const plan = selected.rows[0];
        const scenes = Array.isArray(plan.scenes) ? plan.scenes : JSON.parse(plan.scenes);
        const scene = scenes.find(item => Number(item.sceneIndex) === sceneIndex);
        if (!scene) return { missingScene: true };
        Object.assign(scene, edits);
        const saved = await client.query(
          "UPDATE mushii_studio_scene_plans SET scenes=$1::jsonb,revision=revision+1,status='DRAFT',updated_at=NOW() WHERE plan_id=$2 AND owner_id=$3 RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [JSON.stringify(scenes), planId, OWNER_ID]
        );
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [plan.project_id, OWNER_ID, 'SCENE_EDITED', JSON.stringify({ planId, sceneIndex, fields: Object.keys(edits) })]
        );
        return { plan: saved.rows[0] };
      });
      if (updated.missing) return res.status(404).json({ error: 'Scene plan not found.' });
      if (updated.missingScene) return res.status(404).json({ error: 'Scene number not found.' });
      res.json({ plan: updated.plan });
    } catch {
      res.status(503).json({ error: 'Scene changes could not be saved.' });
    }
  });

  router.post('/scene-plans/:planId/approve', ownerAuth, csrfGuard, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await withTransaction(req.studioProduction.pool, async client => {
        const updated = await client.query(
          "UPDATE mushii_studio_scene_plans SET status='APPROVED',updated_at=NOW() WHERE plan_id=$1 AND owner_id=$2 RETURNING plan_id,project_id,document_id,version,revision,status,scenes,created_at,updated_at",
          [planId, OWNER_ID]
        );
        if (!updated.rows.length) return null;
        await client.query(
          'INSERT INTO mushii_studio_project_events(project_id,owner_id,event_type,details) VALUES($1,$2,$3,$4::jsonb)',
          [updated.rows[0].project_id, OWNER_ID, 'SCENE_PLAN_APPROVED', JSON.stringify({ planId, version: updated.rows[0].version, revision: updated.rows[0].revision })]
        );
        return updated.rows[0];
      });
      if (!result) return res.status(404).json({ error: 'Scene plan not found.' });
      res.json({ plan: result });
    } catch {
      res.status(503).json({ error: 'Scene plan could not be approved.' });
    }
  });

  router.get('/scene-plans/:planId/capcut.csv', ownerAuth, async (req, res) => {
    let planId;
    try { planId = requireUuid(req.params.planId, 'scene plan ID'); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    try {
      const result = await req.studioProduction.pool.query(
        'SELECT scenes FROM mushii_studio_scene_plans WHERE plan_id=$1 AND owner_id=$2',
        [planId, OWNER_ID]
      );
      if (!result.rows.length) return res.status(404).json({ error: 'Scene plan not found.' });
      const csv = buildCapCutCsv(result.rows[0].scenes);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mushii-capcut-edit-sheet.csv"');
      res.send(csv);
    } catch {
      res.status(503).json({ error: 'CapCut edit sheet could not be exported.' });
    }
  });

  return router;
}

module.exports = { createStudioProductionRouter, OWNER_ID, COOKIE_NAME };
