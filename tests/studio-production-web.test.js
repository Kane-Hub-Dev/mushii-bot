'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createStudioProductionRouter } = require('../lib/studio-production-web');

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}
function makeHarness({ lockedScript = true, currentScriptStatus = 'DRAFT', storageDir = '', ideaStatus = 'SELECTED' } = {}) {
  const routes = {};
  const router = {
    use() {},
    get(path, ...handlers) { routes['GET ' + path] = handlers; },
    post(path, ...handlers) { routes['POST ' + path] = handlers; },
    patch(path, ...handlers) { routes['PATCH ' + path] = handlers; }
  };
  const express = { Router: () => router, raw: () => (req, res, next) => next() };
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ scope: 'pool', sql, values });
      if (String(sql).includes('SELECT token_hash, csrf_hash FROM mushii_studio_sessions')) {
        return values && values[0] === digest('owner-session') && values[1] === 'primary-owner'
          ? { rows: [{ token_hash: digest('owner-session'), csrf_hash: digest('csrf-token') }] }
          : { rows: [] };
      }
      if (String(sql).includes('FROM mushii_studio_ideas WHERE owner_id=$1')) return { rows: [] };
      return { rows: [] };
    },
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ scope: 'transaction', sql, values });

          if (String(sql).includes('SELECT idea_id,channel_id,title,premise,hook,audience_value,format,status,project_id FROM mushii_studio_ideas')) {
            return { rows: [{
              idea_id:values[0],channel_id:'sike-systems',title:'How ports work',
              premise:'Explain port operations and global supply chains.',
              hook:'The world economy starts at the port.',
              audience_value:'Show a hidden infrastructure system.',
              format:'DOCUMENTARY',status:ideaStatus,project_id:null
            }] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_ideas')) {
            return { rows: [{
              idea_id:values[0],channel_id:values[2],title:values[3],premise:values[4],
              hook:values[5],audience_value:values[6],format:values[7],
              status:'INBOX',project_id:null,created_at:'2027-01-02T00:00:00.000Z'
            }] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_projects')) {
            return { rows: [{
              project_id:values[0],channel_id:values[2],title:values[3],description:values[4],
              status:'INTAKE',priority:'NORMAL',current_stage:'RESEARCH',
              target_date:null,created_at:'2027-01-02T00:00:00.000Z'
            }] };
          }
          if (String(sql).includes('SELECT project_id,channel_id FROM mushii_studio_projects')) {
            return { rows: [{ project_id: '123e4567-e89b-42d3-a456-426614174000', channel_id: 'sike-systems' }] };
          }
          if (String(sql).includes('SELECT project_id FROM mushii_studio_projects')) {
            return { rows: [{ project_id: '123e4567-e89b-42d3-a456-426614174000' }] };
          }
          if (String(sql).includes('SELECT COALESCE(MAX(version),0)+1 AS next_version FROM mushii_studio_scripts')) {
            return { rows: [{ next_version: 2 }] };
          }
          if (String(sql).includes('SELECT script_id,project_id,version,content,status FROM mushii_studio_scripts')) {
            return { rows: [{ script_id: '123e4567-e89b-42d3-a456-426614174002', project_id: '123e4567-e89b-42d3-a456-426614174000', version: 1, content: 'This is a sufficiently long approved narration script.', status: currentScriptStatus }] };
          }
          if (String(sql).includes('SELECT MAX(version) AS latest_version FROM mushii_studio_scripts')) {
            return { rows: [{ latest_version: 1 }] };
          }
          if (String(sql).includes("UPDATE mushii_studio_scripts SET status='LOCKED'")) {
            return { rows: [{ script_id: values[0], project_id: values[1], version: 1, title: 'Approved narration', content: 'This is a sufficiently long approved narration script.', word_count: 9, status: 'LOCKED', locked_at: '2027-01-02T00:00:00.000Z' }] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_scripts')) {
            return { rows: [{ script_id: values[0], project_id: values[1], version: values[3], title: values[4], content: values[5], word_count: values[6], status: 'DRAFT' }] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_research_sources')) {
            return { rows: [{
              source_id:values[0],project_id:values[1],title:values[3],source_url:values[4],
              publisher:values[5],publication_date:values[6],evidence_type:values[7],
              claim_note:values[8],status:'UNVERIFIED',
              created_at:'2027-01-02T00:00:00.000Z',updated_at:'2027-01-02T00:00:00.000Z'
            }] };
          }
          if (String(sql).includes('SELECT d.document_id,d.script_id,s.status AS script_status')) {
            return { rows: [{
              document_id:'123e4567-e89b-42d3-a456-426614174001',
              script_id:'123e4567-e89b-42d3-a456-426614174002',
              script_status:'LOCKED',
              script_version:1,
              latest_script_version:1
            }] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_audio_assets')) {
            return { rows: [{
              audio_id:values[0],project_id:values[1],document_id:values[2],script_id:values[3],
              original_filename:values[6],mime_type:values[7],byte_size:values[8],
              created_at:'2027-01-02T00:00:00.000Z'
            }] };
          }
          if (String(sql).includes('SELECT d.document_id,d.script_id,d.cue_data,s.version AS script_version')) {
            return { rows: [{
              document_id:'123e4567-e89b-42d3-a456-426614174001',
              script_id:'123e4567-e89b-42d3-a456-426614174002',
              cue_data:[{text:'The first sentence.'},{text:'The second sentence.'}],
              script_version:1,
              script_title:'Approved narration',
              script_content:'The first sentence. The second sentence.'
            }] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_transcript_audits')) {
            return { rows: [{
              audit_id:values[0],document_id:values[2],script_id:values[3],
              report:JSON.parse(values[5]),created_at:'2027-01-02T00:00:00.000Z'
            }] };
          }
          if (String(sql).includes('SELECT script_id,version,title,status FROM mushii_studio_scripts')) {
            return lockedScript
              ? { rows: [{ script_id: '123e4567-e89b-42d3-a456-426614174002', version: 1, title: 'Approved narration', status: 'LOCKED' }] }
              : { rows: [] };
          }
          if (String(sql).includes('INSERT INTO mushii_studio_srt_documents')) {
            return { rows: [{
              document_id: '123e4567-e89b-42d3-a456-426614174001',
              source_filename: 'narration.srt',
              cue_data: [],
              cue_count: values[7],
              duration_ms: values[8],
              parser_version: values[9],
              created_at: '2027-01-02T00:00:00.000Z'
            }] };
          }
          return { rows: [] };
        },
        release() { calls.push({ scope: 'transaction', sql: 'RELEASE' }); }
      };
    }
  };
  const result = createStudioProductionRouter({ express, getPool: () => pool, env: { STUDIO_STORAGE_DIR: storageDir } });
  const makeResponse = () => ({
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    json(value) { this.payload = value; return this; },
    send(value) { this.payload = value; return this; }
  });
  const request = (csrf = 'csrf-token') => ({
    headers: { cookie: 'mushii_studio_session=owner-session' },
    params: { projectId: '123e4567-e89b-42d3-a456-426614174000' },
    body: {
      filename: 'narration.srt',
      content: '1\n00:00:00,000 --> 00:00:02,000\nThe first sentence.\n\n2\n00:00:02,100 --> 00:00:04,500\nThe second sentence.'
    },
    get(name) {
      return {
        origin: 'https://sike.systems',
        host: 'sike.systems',
        'x-studio-csrf': csrf
      }[String(name).toLowerCase()];
    }
  });
  return { routes, calls, makeResponse, request, router: result };
}

test('SRT upload API requires a valid owner session and same-origin CSRF token', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/srt'];
  const req = h.request();
  const res = h.makeResponse();
  let passedOwner = false;
  await handlers[0](req, res, () => { passedOwner = true; });
  assert.equal(passedOwner, true);
  let passedCsrf = false;
  handlers[1](req, res, () => { passedCsrf = true; });
  assert.equal(passedCsrf, true);
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 201);
  assert.equal(res.payload.document.cue_count, 2);
  const insert = h.calls.find(call => String(call.sql).includes('INSERT INTO mushii_studio_srt_documents'));
  assert.ok(insert);
  assert.equal(insert.values[7], 2);
  assert.equal(insert.values[8], 4500);
  assert.equal(insert.values[3], '123e4567-e89b-42d3-a456-426614174002');
});

test('SRT upload API rejects a foreign request origin before saving', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/srt'];
  const req = h.request();
  req.get = name => ({
    origin: 'https://attacker.example',
    host: 'sike.systems',
    'x-studio-csrf': 'csrf-token'
  }[String(name).toLowerCase()]);
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => assert.fail('foreign origin must not pass CSRF guard'));
  assert.equal(res.statusCode, 403);
  assert.equal(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_srt_documents')), false);
});

test('SRT upload API rejects an invalid owner session before accessing project data', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/srt'];
  const req = h.request();
  req.headers.cookie = 'mushii_studio_session=invalid-session';
  const res = h.makeResponse();
  await handlers[0](req, res, () => assert.fail('invalid session must not pass owner auth'));
  assert.equal(res.statusCode, 401);
  assert.equal(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_srt_documents')), false);
});


test('SRT upload refuses a newer draft script until the owner locks it', async () => {
  const h = makeHarness({ lockedScript: false });
  const handlers = h.routes['POST /projects/:projectId/srt'];
  const req = h.request();
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 409);
  assert.match(res.payload.error, /Lock your approved script/);
  assert.equal(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_srt_documents')), false);
});


test('Script Studio saves a new immutable draft version against its selected project', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/script'];
  const req = h.request();
  req.body = { title:'How global shipping works', content:'Global shipping connects producers, ports, ships, and consumers through a complex network.' };
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 201);
  assert.equal(res.payload.script.version, 2);
  assert.equal(res.payload.script.status, 'DRAFT');
  assert.equal(res.payload.script.word_count, 12);
  assert.ok(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_scripts')));
});

test('Script Studio locks only a latest draft version after owner action', async () => {
  const h = makeHarness({ currentScriptStatus:'DRAFT' });
  const handlers = h.routes['POST /scripts/:scriptId/lock'];
  const req = h.request();
  req.params = { scriptId:'123e4567-e89b-42d3-a456-426614174002' };
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.script.status, 'LOCKED');
  assert.ok(h.calls.some(call => String(call.sql).includes("UPDATE mushii_studio_scripts SET status='LOCKED'")));
});


test('owner transcript audit compares only the latest SRT and its linked locked script', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/srt/audit'];
  const req = h.request();
  req.body = {};
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 201);
  assert.equal(res.payload.audit.report.status, 'EXACT_TEXT_MATCH');
  assert.equal(res.payload.audit.report.scriptVersion, 1);
  assert.ok(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_transcript_audits')));
  assert.ok(h.calls.some(call => call.values && call.values.includes('NARRATION_TEXT_AUDITED')));
});


test('owner audio upload stores a validated private audio object against the latest locked-script SRT', async () => {
  const storageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mushii-audio-api-test-'));
  try {
    const h = makeHarness({ storageDir });
    const handlers = h.routes['POST /projects/:projectId/audio'];
    const req = h.request();
    req.query = { filename:'narration.mp3' };
    req.body = Buffer.from([0x49,0x44,0x33,0x03,0x00,0x00]);
    const res = h.makeResponse();
    await handlers[0](req, res, () => {});
    handlers[1](req, res, () => {});
    handlers[2](req, res, () => {});
    await handlers[3](req, res, () => {});
    assert.equal(res.statusCode, 201);
    assert.equal(res.payload.audio.mime_type, 'audio/mpeg');
    assert.equal(res.payload.audio.byte_size, 6);
    assert.ok(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_audio_assets')));
    const storedCall = h.calls.find(call => String(call.sql).includes('INSERT INTO mushii_studio_audio_assets'));
    const storageKey = storedCall.values[5];
    assert.ok((await fs.readdir(storageDir)).includes(storageKey));
  } finally {
    await fs.rm(storageDir, { recursive:true, force:true });
  }
});


test('owner can add a validated research source to a project with an unverified default', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/research'];
  const req = h.request();
  req.body = {
    title:'Global trade data',
    sourceUrl:'https://data.example.org/trade',
    publisher:'Example Data Bureau',
    publicationDate:'2026-12-01',
    evidenceType:'DATASET',
    claimNote:'Use this dataset to support the trade-volume chart.'
  };
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 201);
  assert.equal(res.payload.source.status, 'UNVERIFIED');
  assert.equal(res.payload.source.evidence_type, 'DATASET');
  assert.ok(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_research_sources')));
});

test('research source API refuses unsafe links before creating a record', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /projects/:projectId/research'];
  const req = h.request();
  req.body = { title:'Unsafe link', sourceUrl:'javascript:alert(1)' };
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 400);
  assert.match(res.payload.error, /HTTP or HTTPS/);
  assert.equal(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_research_sources')), false);
});


test('Idea board saves channel-aware ideas into the private inbox', async () => {
  const h = makeHarness();
  const handlers = h.routes['POST /ideas'];
  const req = h.request();
  req.body = {
    channelId:'kane-decoding',
    title:'How compound interest compounds',
    premise:'Explain the difference between simple and compound interest.',
    hook:'A small percentage can have a large effect over time.',
    audienceValue:'Give viewers a clear flat 2D visual explanation.'
  };
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 201);
  assert.equal(res.payload.idea.channel_id, 'kane-decoding');
  assert.equal(res.payload.idea.format, 'FLAT_2D_EXPLAINER');
  assert.equal(res.payload.idea.status, 'INBOX');
  assert.ok(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_ideas')));
});

test('idea promotion refuses to create a project before owner selection', async () => {
  const h = makeHarness({ ideaStatus:'SHORTLISTED' });
  const handlers = h.routes['POST /ideas/:ideaId/create-project'];
  const req = h.request();
  req.params = { ideaId:'123e4567-e89b-42d3-a456-426614174099' };
  req.body = {};
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 409);
  assert.match(res.payload.error, /SELECTED/);
  assert.equal(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_projects')), false);
});

test('only an owner-selected idea can create its linked project', async () => {
  const h = makeHarness({ ideaStatus:'SELECTED' });
  const handlers = h.routes['POST /ideas/:ideaId/create-project'];
  const req = h.request();
  req.params = { ideaId:'123e4567-e89b-42d3-a456-426614174099' };
  req.body = {};
  const res = h.makeResponse();
  await handlers[0](req, res, () => {});
  handlers[1](req, res, () => {});
  await handlers[2](req, res, () => {});
  assert.equal(res.statusCode, 201);
  assert.equal(res.payload.project.current_stage, 'RESEARCH');
  assert.ok(h.calls.some(call => String(call.sql).includes('INSERT INTO mushii_studio_projects')));
  assert.ok(h.calls.some(call => call.values && call.values.includes('PROJECT_CREATED_FROM_IDEA')));
});
