'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getDocumentMessage,
  decodeJsonBuffer,
  safeFileName,
  createStudioProjectPlugin
} = require('../plugins/studio-project');

function makeMessage(documentMessage) {
  return {
    key: { remoteJid: 'owner@s.whatsapp.net', id: 'message-id' },
    message: { documentMessage }
  };
}

test('extracts direct and quoted JSON documents', () => {
  const direct = { fileName: 'project-context.json' };
  assert.equal(getDocumentMessage(makeMessage(direct)), direct);
  const quoted = {
    key: { remoteJid: 'owner@s.whatsapp.net' },
    message: { extendedTextMessage: { contextInfo: { quotedMessage: { documentMessage: direct } } } }
  };
  assert.equal(getDocumentMessage(quoted), direct);
});

test('decodes UTF-8 BOM, UTF-16LE and UTF-16BE JSON', () => {
  const json = '{"channelId":"sike-systems","projectId":"project-001"}';
  assert.equal(decodeJsonBuffer(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(json)])), json);
  assert.equal(decodeJsonBuffer(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(json, 'utf16le')])), json);
  const le = Buffer.from(json, 'utf16le');
  const be = Buffer.alloc(le.length + 2);
  be[0] = 0xfe; be[1] = 0xff;
  for (let i = 0; i + 1 < le.length; i += 2) {
    be[i + 2] = le[i + 1];
    be[i + 3] = le[i];
  }
  assert.equal(decodeJsonBuffer(be), json);
});

test('sanitizes filenames shown in project-context reports', () => {
  assert.equal(safeFileName('voice\ncontext.json'), 'voicecontext.json');
  assert.equal(safeFileName(''), 'project-context.json');
});

test('plugin is owner-only and private-chat only', () => {
  const plugin = createStudioProjectPlugin();
  assert.equal(plugin.permission, 'owner');
  assert.equal(plugin.group, false);
  assert.equal(plugin.private, true);
});

test('shows usage when no action is supplied', async () => {
  let response = '';
  const plugin = createStudioProjectPlugin();
  await plugin.run({}, makeMessage({}), [], { jid: 'owner@s.whatsapp.net', reply: async text => { response = text; } });
  assert.match(response, /PRIVATE PROJECT CONTEXT/);
});

test('stores a valid uploaded project-context JSON as a draft', async () => {
  let saved = null, response = '';
  const document = { fileName: 'context.json', mimetype: 'application/json', fileLength: 120 };
  const input = {
    schemaVersion: 1,
    channelId: 'sike-systems',
    projectId: 'project-001',
    title: 'Port documentary',
    scriptVersion: 'script-v03',
    approvedScriptText: 'The port connects shipping routes to rail.',
    evidenceReferences: [{ id: 'EV-01', label: 'Official source', sourceUrl: 'https://example.org/source' }]
  };
  const plugin = createStudioProjectPlugin({
    downloadBuffer: async (doc, type) => {
      assert.equal(doc, document);
      assert.equal(type, 'document');
      return Buffer.from(JSON.stringify(input));
    },
    saveDraftContext: (value, channel, project) => {
      saved = { value, channel, project };
      return { version: 'v001', status: 'DRAFT_PENDING_CREATOR_APPROVAL', storedAt: '2026-12-31T13:00:00.000Z' };
    }
  });
  await plugin.run({}, makeMessage(document), ['context', 'sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(saved.channel, 'sike-systems');
  assert.equal(saved.project, 'project-001');
  assert.equal(saved.value.approvedScriptText, input.approvedScriptText);
  assert.equal(saved.value.scriptApproval, 'DRAFT_PENDING_CREATOR_APPROVAL');
  assert.match(response, /SAVED AS DRAFT/);
  assert.match(response, /No AI provider was called/);
});

test('blocks invalid context files before writing', async () => {
  let writes = 0, response = '';
  const plugin = createStudioProjectPlugin({
    downloadBuffer: async () => Buffer.from('not json'),
    saveDraftContext: () => { writes++; }
  });
  await plugin.run({}, makeMessage({ fileName: 'context.json', mimetype: 'application/json' }), ['context', 'sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(writes, 0);
  assert.match(response, /not valid JSON/);
});

test('reports latest project-context approval status', async () => {
  let lookup = null, response = '';
  const plugin = createStudioProjectPlugin({
    readContext: args => {
      lookup = args;
      return {
        metadata: { version: 'v002', storedAt: '2026-12-31T13:00:00.000Z' },
        context: {
          title: 'Film context',
          scriptVersion: 'p03-v05',
          scriptApproval: 'APPROVED',
          evidenceReferences: [],
          dataReferences: [],
          continuityReferences: [{ id: 'CONT-01' }],
          allowedCanonSceneIds: ['P03-SC-01']
        }
      };
    }
  });
  await plugin.run({}, makeMessage({}), ['status', 'sike-cinema', 'film-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.deepEqual(lookup, { channelId: 'sike-cinema', projectId: 'film-001', version: undefined });
  assert.match(response, /APPROVED/);
  assert.match(response, /p03-v05/);
});

test('approves only the exact requested context version', async () => {
  let approved = null, response = '';
  const plugin = createStudioProjectPlugin({
    approveContext: args => {
      approved = args;
      return { version: 'v003', status: 'APPROVED' };
    }
  });
  await plugin.run({}, makeMessage({}), ['approve-context', 'sike-systems', 'project-001', 'v002'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.deepEqual(approved, { channelId: 'sike-systems', projectId: 'project-001', version: 'v002' });
  assert.match(response, /PROJECT CONTEXT APPROVED/);
  assert.match(response, /does not start a provider request/);
});

test('rejects unsupported project context file types before download', async () => {
  let downloads = 0, response = '';
  const plugin = createStudioProjectPlugin({ downloadBuffer: async () => { downloads++; return Buffer.from('{}'); } });
  await plugin.run({}, makeMessage({ fileName: 'context.pdf', mimetype: 'application/pdf' }), ['context', 'sike-systems', 'project-001'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(downloads, 0);
  assert.match(response, /does not look like JSON/);
});

test('blocks invalid channel and project identity before loading the document', async () => {
  let downloads = 0, response = '';
  const plugin = createStudioProjectPlugin({ downloadBuffer: async () => { downloads++; return Buffer.from('{}'); } });
  await plugin.run({}, makeMessage({ fileName: 'context.json' }), ['context', 'other', '../escape'], {
    jid: 'owner@s.whatsapp.net',
    reply: async text => { response = text; }
  });
  assert.equal(downloads, 0);
  assert.match(response, /Unknown channel_id/);
});
