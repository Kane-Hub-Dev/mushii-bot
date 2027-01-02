'use strict';

async function defaultDownloadBuffer(...args) {
  const { dlBuffer } = require('../lib/dlmedia');
  return dlBuffer(...args);
}
const { unwrapMessageContent } = require('../lib/message-utils');
const projectContextStore = require('../lib/studio-project-context-store');

const MAX_CONTEXT_BYTES = 1024 * 1024;
const CHANNELS = Object.freeze(['sike-systems', 'sike-cinema', 'kane-decoding']);
const PROJECT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/;

const HELP = [
  '*🌱 MUSHII PRIVATE PROJECT CONTEXT*',
  '',
  'Upload a JSON project-context file with:',
  '.studio context <channel_id> <project_id>',
  '',
  'Other actions:',
  '.studio status <channel_id> <project_id> [version]',
  '.studio approve-context <channel_id> <project_id> <version>',
  '',
  'Channels: sike-systems, sike-cinema, kane-decoding',
  'Approval applies only to the exact stored context version.',
  'Context intake does not call an AI provider or generate media.'
].join('\n');

function getDocumentMessage(message) {
  const content = unwrapMessageContent(message?.message || {});
  if (content?.documentMessage) return content.documentMessage;
  const quotedRaw = content?.extendedTextMessage?.contextInfo?.quotedMessage
    || content?.imageMessage?.contextInfo?.quotedMessage
    || content?.videoMessage?.contextInfo?.quotedMessage
    || content?.audioMessage?.contextInfo?.quotedMessage;
  const quoted = unwrapMessageContent(quotedRaw);
  return quoted?.documentMessage || null;
}

function decodeJsonBuffer(buffer) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('Project-context downloader did not return a Buffer.');
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString('utf16le').replace(/^\uFEFF/, '');
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const body = Buffer.from(buffer.subarray(2));
    for (let i = 0; i + 1 < body.length; i += 2) {
      const first = body[i];
      body[i] = body[i + 1];
      body[i + 1] = first;
    }
    return body.toString('utf16le').replace(/^\uFEFF/, '');
  }
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3).toString('utf8');
  }
  return buffer.toString('utf8').replace(/^\uFEFF/, '');
}

function safeFileName(value) {
  return String(value || 'project-context.json')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\\/]/g, '_')
    .slice(0, 100)
    .trim() || 'project-context.json';
}

function normalizeCommandIdentity(channelValue, projectValue) {
  const channelId = String(channelValue || '').trim().toLowerCase();
  const projectId = String(projectValue || '').trim();
  if (!CHANNELS.includes(channelId)) throw new Error('Unknown channel_id. Use sike-systems, sike-cinema, or kane-decoding.');
  if (!PROJECT_ID_PATTERN.test(projectId)) throw new Error('Invalid project_id. Use 2–64 letters, numbers, dots, underscores or hyphens.');
  return { channelId, projectId };
}

function formatStatus(record) {
  if (!record) return 'No project context was found for that channel/project/version.';
  const context = record.context || {};
  const metadata = record.metadata || {};
  return [
    '*🌱 MUSHII PROJECT CONTEXT STATUS*',
    '',
    'Project: ' + (context.title || 'Untitled project'),
    'Channel: ' + (context.channelId || metadata.channelId),
    'Project ID: ' + (context.projectId || metadata.projectId),
    'Context version: ' + (metadata.version || 'UNKNOWN'),
    'Stored: ' + (metadata.storedAt || 'UNKNOWN'),
    'Script version: ' + (context.scriptVersion || 'UNKNOWN'),
    'Script approval: ' + (context.scriptApproval || metadata.status || 'UNKNOWN'),
    'Evidence references: ' + ((context.evidenceReferences || []).length),
    'Data references: ' + ((context.dataReferences || []).length),
    'Continuity references: ' + ((context.continuityReferences || []).length),
    'Allowed canon scenes: ' + ((context.allowedCanonSceneIds || []).length),
    '',
    'This status is project metadata only; it does not indicate that a video has been rendered or published.'
  ].join('\n');
}

function createStudioProjectPlugin({
  downloadBuffer = defaultDownloadBuffer,
  maxBytes = MAX_CONTEXT_BYTES,
  saveDraftContext = projectContextStore.saveDraftContext,
  readContext = projectContextStore.readContext,
  approveContext = projectContextStore.approveContext
} = {}) {
  return {
    commands: ['studio'],
    description: 'Manage private creator project context and exact-version approvals',
    usage: '.studio context|status|approve-context <channel_id> <project_id> [version]',
    permission: 'owner',
    group: false,
    private: true,

    run: async (sock, message, args = [], ctx = {}) => {
      const jid = ctx.jid || ctx.sender || message?.key?.remoteJid;
      const reply = value => typeof ctx.reply === 'function'
        ? ctx.reply(value)
        : sock.sendMessage(jid, { text: value, contextInfo: ctx.contextInfo || {} }, { quoted: message });

      const action = String(args[0] || '').trim().toLowerCase();
      if (!action) return reply(HELP);

      if (action === 'status') {
        let identity;
        try { identity = normalizeCommandIdentity(args[1], args[2]); }
        catch (error) { return reply('❌ ' + error.message); }
        const version = args[3] ? String(args[3]).trim() : undefined;
        if (version && !/^v?\d{1,6}$/i.test(version)) return reply('❌ Invalid context version.');
        try {
          return reply(formatStatus(readContext({ channelId: identity.channelId, projectId: identity.projectId, version })));
        } catch (error) {
          return reply('❌ Could not read project context: ' + String(error?.message || 'storage error').slice(0, 240));
        }
      }

      if (action === 'approve-context') {
        let identity;
        try { identity = normalizeCommandIdentity(args[1], args[2]); }
        catch (error) { return reply('❌ ' + error.message); }
        const version = String(args[3] || '').trim();
        if (!/^v?\d{1,6}$/i.test(version)) return reply('❌ Supply the exact context version, for example v002.');
        try {
          const approved = approveContext({ channelId: identity.channelId, projectId: identity.projectId, version });
          return reply([
            '*✅ PROJECT CONTEXT APPROVED*',
            'Project: ' + identity.projectId,
            'Channel: ' + identity.channelId,
            'Approved context version: ' + approved.version,
            '',
            'This approves only the exact stored context version. It does not start a provider request, generate media, lock a script, or publish anything.'
          ].join('\n'));
        } catch (error) {
          return reply('❌ Context approval failed: ' + String(error?.message || 'approval error').slice(0, 240));
        }
      }

      if (action !== 'context') return reply(HELP);

      let identity;
      try { identity = normalizeCommandIdentity(args[1], args[2]); }
      catch (error) { return reply('❌ ' + error.message); }

      const document = getDocumentMessage(message);
      if (!document) return reply('❌ Attach a JSON project-context document or reply to one with .studio context <channel_id> <project_id>.');

      const fileName = safeFileName(document.fileName || document.title || 'project-context.json');
      const mime = String(document.mimetype || document.mimeType || '').toLowerCase();
      if (!/\.json$/i.test(fileName) && mime !== 'application/json' && mime !== 'text/json') {
        return reply('❌ This file does not look like JSON. Send a .json project-context file.');
      }
      const declared = document.fileLength && typeof document.fileLength.toNumber === 'function'
        ? document.fileLength.toNumber()
        : Number(document.fileLength);
      if (Number.isFinite(declared) && declared > maxBytes) {
        return reply('❌ Project-context file exceeds the 1 MB limit.');
      }

      try {
        const buffer = await downloadBuffer(document, 'document');
        if (!Buffer.isBuffer(buffer)) throw new Error('Document download did not return a valid file buffer.');
        if (buffer.length > maxBytes) throw new Error('Project-context file exceeds the 1 MB limit.');
        const raw = decodeJsonBuffer(buffer);
        let parsed;
        try { parsed = JSON.parse(raw); }
        catch { throw new Error('Project-context file is not valid JSON.'); }
        const draftContext = { ...parsed, scriptApproval: 'DRAFT_PENDING_CREATOR_APPROVAL' };
        const metadata = saveDraftContext(draftContext, identity.channelId, identity.projectId);
        return reply([
          '*✅ PROJECT CONTEXT SAVED AS DRAFT*',
          'File: ' + fileName,
          'Channel: ' + identity.channelId,
          'Project: ' + identity.projectId,
          'Context version: ' + metadata.version,
          'Status: ' + metadata.status,
          'Stored: ' + metadata.storedAt,
          '',
          'No AI provider was called. Review the context, then explicitly approve its exact version with:',
          '.studio approve-context ' + identity.channelId + ' ' + identity.projectId + ' ' + metadata.version
        ].join('\n'));
      } catch (error) {
        return reply('❌ Could not save project context: ' + String(error?.message || 'intake error').slice(0, 240));
      }
    }
  };
}

const studioProjectPlugin = createStudioProjectPlugin();
module.exports = Object.assign(studioProjectPlugin, {
  MAX_CONTEXT_BYTES,
  getDocumentMessage,
  decodeJsonBuffer,
  safeFileName,
  createStudioProjectPlugin
});
