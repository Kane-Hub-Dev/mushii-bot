'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const pluginModule = require('../plugins/srt-scene');
const { getDocumentMessage, decodeSrtBuffer, sanitizeFileName, createSrtScenePlugin, MAX_SRT_BYTES } = pluginModule.__test;

const SAMPLE_SRT = [
  '1',
  '00:00:00,000 --> 00:00:02,000',
  'The port handles cargo.',
  '',
  '2',
  '00:00:02,000 --> 00:00:04,000',
  'The system moves goods inland.'
].join('\n');

function makeMessage(documentMessage) {
  return {
    key: { remoteJid: 'owner@s.whatsapp.net', id: 'message-id' },
    message: { documentMessage }
  };
}

test('finds direct, quoted and wrapped SRT documents', () => {
  const doc = { fileName: 'voice.srt' };
  assert.equal(getDocumentMessage(makeMessage(doc)), doc);
  const quoted = {
    key: { remoteJid: 'owner@s.whatsapp.net' },
    message: { extendedTextMessage: { contextInfo: { quotedMessage: { documentMessage: doc } } } }
  };
  assert.equal(getDocumentMessage(quoted), doc);
  const wrapped = {
    key: { remoteJid: 'owner@s.whatsapp.net' },
    message: { documentWithCaptionMessage: { message: { documentMessage: doc } } }
  };
  assert.equal(getDocumentMessage(wrapped), doc);
});

test('decodes UTF-8 BOM, UTF-16LE and UTF-16BE SRT content', () => {
  const utf8 = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(SAMPLE_SRT, 'utf8')]);
  assert.equal(decodeSrtBuffer(utf8), SAMPLE_SRT);

  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(SAMPLE_SRT, 'utf16le')]);
  assert.equal(decodeSrtBuffer(le), SAMPLE_SRT);

  const leBody = Buffer.from(SAMPLE_SRT, 'utf16le');
  const be = Buffer.alloc(leBody.length + 2);
  be[0] = 0xfe; be[1] = 0xff;
  for (let i = 0; i + 1 < leBody.length; i += 2) {
    be[i + 2] = leBody[i + 1];
    be[i + 3] = leBody[i];
  }
  assert.equal(decodeSrtBuffer(be), SAMPLE_SRT);
});

test('sanitizes upload filenames before displaying them', () => {
  assert.equal(sanitizeFileName('voice\nSRT.srt'), 'voiceSRT.srt');
  assert.equal(sanitizeFileName(''), 'unnamed.srt');
});

test('plugin is owner-only and private-chat only', () => {
  const plugin = createSrtScenePlugin();
  assert.equal(plugin.permission, 'owner');
  assert.equal(plugin.group, false);
  assert.equal(plugin.private, true);
});

test('shows usage when channel or project identity is missing', async () => {
  const plugin = createSrtScenePlugin();
  let response = '';
  await plugin.run({}, makeMessage({ fileName: 'voice.srt' }), [], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.match(response, /MUSHII SRT INTAKE/);
});

test('validates an uploaded SRT and reports its private project version', async () => {
  let downloaded = 0, saved = null, response = '';
  const doc = {
    fileName: 'voice.srt',
    mimetype: 'application/x-subrip',
    fileLength: Buffer.byteLength(SAMPLE_SRT)
  };
  const plugin = createSrtScenePlugin({
    downloadBuffer: async (document, mediaType) => {
      downloaded++;
      assert.equal(document, doc);
      assert.equal(mediaType, 'document');
      return Buffer.from(SAMPLE_SRT);
    },
    saveSrt: payload => { saved = payload; return { version: 'v001' }; }
  });
  await plugin.run({}, makeMessage(doc), ['sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(downloaded, 1);
  assert.equal(saved.channelId, 'sike-systems');
  assert.equal(saved.projectId, 'project-001');
  assert.equal(saved.buffer.toString('utf8'), SAMPLE_SRT);
  assert.match(response, /SRT structure validated/);
  assert.match(response, /Cues parsed:\* 2/);
  assert.match(response, /private server project data/i);
  assert.match(response, /v001/);
  assert.match(response, /NOT VERIFIED/);
});

test('blocks unsupported file types before downloading', async () => {
  let downloaded = 0, response = '';
  const plugin = createSrtScenePlugin({
    downloadBuffer: async () => { downloaded++; return Buffer.from(SAMPLE_SRT); }
  });
  await plugin.run({}, makeMessage({ fileName: 'notes.pdf', mimetype: 'application/pdf' }), ['sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(downloaded, 0);
  assert.match(response, /does not look like an SRT/);
});

test('blocks oversized declared files without downloading', async () => {
  let downloaded = 0, response = '';
  const plugin = createSrtScenePlugin({
    maxBytes: 1024 * 1024,
    downloadBuffer: async () => { downloaded++; return Buffer.from(SAMPLE_SRT); }
  });
  await plugin.run({}, makeMessage({
    fileName: 'large.srt',
    mimetype: 'application/x-subrip',
    fileLength: MAX_SRT_BYTES
  }), ['sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(downloaded, 0);
  assert.match(response, /exceeds the 1 MB intake limit/);
});

test('rejects an unknown channel before media download', async () => {
  let downloaded = 0, response = '';
  const plugin = createSrtScenePlugin({
    downloadBuffer: async () => { downloaded++; return Buffer.from(SAMPLE_SRT); }
  });
  await plugin.run({}, makeMessage({ fileName: 'voice.srt' }), ['unknown', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(downloaded, 0);
  assert.match(response, /Unknown channel_id/);
});

test('reports malformed SRT and preserves it as a versioned private source', async () => {
  let response = '', saved = null;
  const plugin = createSrtScenePlugin({
    downloadBuffer: async () => Buffer.from('1\\nnot-a-time --> wrong\\n'),
    saveSrt: payload => { saved = payload; return { version: 'v001' }; }
  });
  await plugin.run({}, makeMessage({ fileName: 'broken.srt', mimetype: 'text/plain' }), ['sike-cinema', 'film-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(saved.channelId, 'sike-cinema');
  assert.equal(saved.projectId, 'film-001');
  assert.equal(saved.validation.valid, false);
  assert.match(response, /SRT needs correction/);
  assert.match(response, /MISSING_TIMESTAMP_LINE|MALFORMED_TIMESTAMP_LINE|INVALID_START_TIMESTAMP/);
  assert.match(response, /preserved as v001/i);
});


test('reports the latest or requested private SRT project version without an upload', async () => {
  let response = '', lookup = null;
  const plugin = createSrtScenePlugin({
    readSrt: args => {
      lookup = args;
      return {
        metadata: {
          version: 'v002',
          sourceFileName: 'voiceover.srt',
          receivedAt: '2026-12-31T10:00:00.000Z'
        },
        buffer: Buffer.from(SAMPLE_SRT)
      };
    }
  });
  await plugin.run({}, makeMessage({}), ['status', 'sike-systems', 'project-001', 'v002'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.deepEqual(lookup, { channelId: 'sike-systems', projectId: 'project-001', version: 'v002' });
  assert.match(response, /MUSHII SRT PROJECT STATUS/);
  assert.match(response, /v002/);
  assert.match(response, /SHA-256 verified/);
});


test('blocks scene generation until an approved project context exists', async () => {
  let generated = false, response = '';
  const plugin = createSrtScenePlugin({
    readSrt: () => ({ metadata: { version: 'v001' }, buffer: Buffer.from(SAMPLE_SRT) }),
    readLatestApprovedContext: () => null,
    sceneRuntime: { generateDraft: async () => { generated = true; } }
  });
  await plugin.run({}, makeMessage({}), ['scenes', 'sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(generated, false);
  assert.match(response, /No approved script\/project context/);
});

test('blocks scene generation when approved script and returned SRT differ', async () => {
  let generated = false, response = '';
  const plugin = createSrtScenePlugin({
    readSrt: () => ({ metadata: { version: 'v001' }, buffer: Buffer.from(SAMPLE_SRT) }),
    readLatestApprovedContext: () => ({
      metadata: { version: 'v002' },
      context: {
        scriptVersion: 'script-v03',
        approvedScriptText: 'The port does not handle cargo.',
        evidenceReferences: [{ id: 'EV-01' }],
        dataReferences: [],
        continuityReferences: [],
        allowedCanonSceneIds: [],
        approvedStyleGuide: ''
      }
    }),
    sceneRuntime: { generateDraft: async () => { generated = true; } }
  });
  await plugin.run({}, makeMessage({}), ['scenes', 'sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(generated, false);
  assert.match(response, /SCRIPT \/ SRT MISMATCH/);
  assert.match(response, /No provider request was made/);
});

test('runs Scene Intelligence only after approved context and exact script/SRT text match', async () => {
  let input = null, response = '';
  const approvedText = 'The port handles cargo. The system moves goods inland.';
  const plugin = createSrtScenePlugin({
    readSrt: () => ({
      metadata: { version: 'v002' },
      buffer: Buffer.from(SAMPLE_SRT)
    }),
    readLatestApprovedContext: () => ({
      metadata: { version: 'v003' },
      context: {
        title: 'Port explainer',
        scriptVersion: 'script-v04',
        approvedScriptText: approvedText,
        evidenceReferences: [{ id: 'EV-01' }],
        dataReferences: [],
        continuityReferences: [],
        allowedCanonSceneIds: [],
        approvedStyleGuide: 'Clean documentary visuals.'
      }
    }),
    sceneRuntime: {
      generateDraft: async value => {
        input = value;
        return {
          status: 'DRAFT_FOR_CREATOR_REVIEW',
          persisted: true,
          persistence: { version: 'scene-v001' },
          draft: {
            scriptVersion: value.scriptVersion,
            srtVersion: value.srtVersion,
            scenes: [{ sceneId: 'SC-001' }],
            provider: { id: 'openai', model: 'test-model', fallbackUsed: false },
            audioWaveformSync: 'NOT_VERIFIED_BY_THIS_SERVICE'
          }
        };
      }
    }
  });
  await plugin.run({}, makeMessage({}), ['scenes', 'sike-systems', 'project-001', 'v002'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(input.channelId, 'sike-systems');
  assert.equal(input.projectId, 'project-001');
  assert.equal(input.scriptVersion, 'script-v04');
  assert.equal(input.srtVersion, 'v002');
  assert.equal(input.evidenceReferences[0].id, 'EV-01');
  assert.equal(input.audioSupplied, false);
  assert.match(response, /SCENE INTELLIGENCE DRAFT CREATED/);
  assert.match(response, /PENDING_CREATOR_REVIEW/);
  assert.match(response, /NOT VERIFIED/);
});

test('does not claim scene generation when the provider is not configured', async () => {
  let response = '';
  const plugin = createSrtScenePlugin({
    readSrt: () => ({ metadata: { version: 'v001' }, buffer: Buffer.from(SAMPLE_SRT) }),
    readLatestApprovedContext: () => ({
      metadata: { version: 'v001' },
      context: {
        scriptVersion: 'script-v01',
        approvedScriptText: 'The port handles cargo. The system moves goods inland.',
        evidenceReferences: [{ id: 'EV-01' }],
        dataReferences: [],
        continuityReferences: [],
        allowedCanonSceneIds: [],
        approvedStyleGuide: ''
      }
    }),
    sceneRuntime: {
      generateDraft: async () => ({ status: 'PROVIDER_NOT_CONFIGURED', providerCallPerformed: false })
    }
  });
  await plugin.run({}, makeMessage({}), ['scenes', 'sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.match(response, /not configured yet/);
  assert.match(response, /no model request was made/i);
});


function sampleSceneRecord(overrides = {}) {
  return {
    metadata: { version: 'v001', sha256: 'plan-hash' },
    draft: {
      status: 'DRAFT',
      approvalState: 'PENDING_CREATOR_REVIEW',
      scriptVersion: 'script-v03',
      srtVersion: 'v001',
      projectContextVersion: 'v002',
      provider: { id: 'openai', model: 'scene-model', fallbackUsed: false, primaryFailureCode: '' },
      scenes: [{
        sceneId: 'SC-001',
        title: 'Port-to-rail connection',
        startMs: 0,
        endMs: 2000,
        visualPurpose: 'EXPLAIN',
        viewerTakeaway: 'The port connects ships to rail.',
        shots: [{
          shotId: 'SH-001',
          productionMethod: 'DIAGRAM',
          visualAction: 'Show the quay connected to the rail terminal.',
          prompt: 'Create a clean, source-labelled port-to-rail diagram.'
        }]
      }],
      ...overrides
    }
  };
}

test('shows the exact stored scene-plan version and its visual prompts for review', async () => {
  let lookup = null, response = '';
  const plugin = createSrtScenePlugin({
    readSceneDraft: args => { lookup = args; return sampleSceneRecord(); }
  });
  await plugin.run({}, makeMessage({}), ['scene-status', 'sike-systems', 'project-001', 'v001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.deepEqual(lookup, { channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  assert.match(response, /SCENE PLAN STATUS/);
  assert.match(response, /Port-to-rail connection/);
  assert.match(response, /Create a clean, source-labelled/);
  assert.match(response, /PENDING_CREATOR_REVIEW/);
});

test('approves an exact scene-plan version only when latest SRT and approved context still match', async () => {
  let approved = null, response = '';
  const plugin = createSrtScenePlugin({
    readSceneDraft: () => sampleSceneRecord(),
    readSrt: () => ({ metadata: { version: 'v001' }, buffer: Buffer.from(SAMPLE_SRT) }),
    readLatestApprovedContext: () => ({ metadata: { version: 'v002' }, context: {} }),
    approveSceneDraft: args => {
      approved = args;
      return { version: args.version, status: 'APPROVED', approvalState: 'APPROVED_BY_CREATOR', approvedAt: '2026-12-31T14:00:00.000Z' };
    }
  });
  await plugin.run({}, makeMessage({}), ['approve-scenes', 'sike-systems', 'project-001', 'v001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.deepEqual(approved, { channelId: 'sike-systems', projectId: 'project-001', version: 'v001' });
  assert.match(response, /SCENE PLAN APPROVED/);
  assert.match(response, /does not generate media/);
});

test('blocks scene-plan approval if the latest SRT has changed', async () => {
  let approved = false, response = '';
  const plugin = createSrtScenePlugin({
    readSceneDraft: () => sampleSceneRecord(),
    readSrt: () => ({ metadata: { version: 'v002' }, buffer: Buffer.from(SAMPLE_SRT) }),
    readLatestApprovedContext: () => ({ metadata: { version: 'v002' }, context: {} }),
    approveSceneDraft: () => { approved = true; }
  });
  await plugin.run({}, makeMessage({}), ['approve-scenes', 'sike-systems', 'project-001', 'v001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(approved, false);
  assert.match(response, /latest saved SRT differs/);
});

test('blocks scene-plan approval if the approved project context has changed', async () => {
  let approved = false, response = '';
  const plugin = createSrtScenePlugin({
    readSceneDraft: () => sampleSceneRecord(),
    readSrt: () => ({ metadata: { version: 'v001' }, buffer: Buffer.from(SAMPLE_SRT) }),
    readLatestApprovedContext: () => ({ metadata: { version: 'v003' }, context: {} }),
    approveSceneDraft: () => { approved = true; }
  });
  await plugin.run({}, makeMessage({}), ['approve-scenes', 'sike-systems', 'project-001', 'v001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(approved, false);
  assert.match(response, /approved script\/project context changed/);
});
