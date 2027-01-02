'use strict';

async function defaultDownloadBuffer(...args) {
  const { dlBuffer } = require('../lib/dlmedia');
  return dlBuffer(...args);
}
const { unwrapMessageContent } = require('../lib/message-utils');
const { parseSrt, buildCueLevelDraftScenes, formatSrtTimestamp } = require('../lib/srt-scene-engine');
const projectStore = require('../lib/srt-project-store');
const projectContextStore = require('../lib/studio-project-context-store');
const scenePlanStore = require('../lib/scene-plan-store');
const { createSceneIntelligenceRuntime } = require('../lib/ai/scene-intelligence-runtime');
const { compareScriptToSrt } = require('../lib/srt-scene-engine');

const MAX_SRT_BYTES = 2 * 1024 * 1024;
const CHANNELS = Object.freeze(['sike-systems', 'sike-cinema', 'kane-decoding']);
const HELP = [
  '*🌱 MUSHII SRT INTAKE*',
  '',
  'Send an .srt document with this caption, or reply to the SRT file:',
  '.srt sike-systems project-id',
  '.srt sike-cinema project-id',
  '.srt kane-decoding project-id',
  '.srt status sike-systems project-id',
  '.scenes sike-systems project-id [srt-version]',
  '.scene-status sike-systems project-id scene-version',
  '.approve-scenes sike-systems project-id scene-version',
  '',
  'MUSHII checks timestamps, cue order, overlaps, gaps and empty captions.',
  'The original SRT is stored in the private server project workspace, never in GitHub.',
  '',
  'This intake creates a timing ledger only. Semantic scene grouping, visual prompts and CapCut instructions are separate production steps.',
  'Gemini Flash TTS remains creator-operated; MUSHII does not generate narration audio.'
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

function decodeSrtBuffer(buffer) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('SRT media downloader did not return a Buffer.');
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
  return buffer.toString('utf8');
}

function sanitizeFileName(value) {
  return String(value || 'unnamed.srt')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '')
    .slice(0, 100)
    .trim() || 'unnamed.srt';
}

function getDeclaredSize(document) {
  const value = document?.fileLength;
  if (value && typeof value.toNumber === 'function') return value.toNumber();
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function createSrtScenePlugin({
  downloadBuffer = defaultDownloadBuffer,
  maxBytes = MAX_SRT_BYTES,
  saveSrt = projectStore.saveSrt,
  readSrt = projectStore.readSrt,
  readLatestApprovedContext = projectContextStore.readLatestApprovedContext,
  sceneRuntime = createSceneIntelligenceRuntime(),
  readSceneDraft = scenePlanStore.readDraft,
  approveSceneDraft = scenePlanStore.approveDraft
} = {}) {
  return {
    commands: ['srt', 'srtcheck', 'scenes', 'scene-status', 'approve-scenes'],
    description: 'Validate a creator-returned SRT file and prepare a cue timing ledger',
    usage: '.srt <channel_id> <project_id> (send or reply to an SRT document)',
    permission: 'owner',
    group: false,
    private: true,

    run: async (sock, message, args = [], ctx = {}) => {
      const jid = ctx.jid || ctx.sender || message?.key?.remoteJid;
      const reply = value => typeof ctx.reply === 'function'
        ? ctx.reply(value)
        : sock.sendMessage(jid, { text: value, contextInfo: ctx.contextInfo || {} }, { quoted: message });

      const action = String(args[0] || '').trim().toLowerCase();
      const sceneActions = ['scenes', 'scene-status', 'approve-scenes'];
      if (sceneActions.includes(action)) {
        const channelId = String(args[1] || '').trim().toLowerCase();
        const projectId = String(args[2] || '').trim();
        const requestedVersion = args[3] ? String(args[3]).trim() : undefined;
        if (!channelId || !projectId) return reply(HELP);
        if (!CHANNELS.includes(channelId)) {
          return reply('❌ Unknown channel_id. Use sike-systems, sike-cinema, or kane-decoding.');
        }
        if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/.test(projectId)) {
          return reply('❌ project_id must be 2–64 characters using letters, numbers, dots, underscores or hyphens.');
        }

        if (action === 'scene-status') {
          let record;
          try {
            record = await readSceneDraft({ channelId, projectId, version: requestedVersion });
          } catch (error) {
            return reply('Could not read the scene plan: ' + (error?.message || 'private storage error'));
          }
          if (!record) return reply('No saved scene plan was found for this project/version.');
          const draft = record.draft || {};
          const lines = [
            '🌱 *SCENE PLAN STATUS*',
            '',
            '*Channel:* ' + channelId,
            '*Project:* ' + projectId,
            '*Version:* ' + (record.metadata?.version || requestedVersion || 'LATEST'),
            '*Status:* ' + (draft.status || 'UNKNOWN'),
            '*Approval:* ' + (draft.approvalState || 'UNKNOWN'),
            '*Script version:* ' + (draft.scriptVersion || 'UNKNOWN'),
            '*SRT version:* ' + (draft.srtVersion || 'UNKNOWN'),
            '*Scenes:* ' + (Array.isArray(draft.scenes) ? draft.scenes.length : 0),
            ''
          ];
          for (const scene of (draft.scenes || []).slice(0, 12)) {
            lines.push('*' + (scene.sceneId || scene.title || 'SCENE') + '* ' + (scene.title || 'Untitled scene'));
            if (Number.isFinite(scene.startMs) && Number.isFinite(scene.endMs)) {
              lines.push('Timing: ' + formatSrtTimestamp(scene.startMs) + ' → ' + formatSrtTimestamp(scene.endMs));
            }
            for (const shot of (scene.shots || []).slice(0, 3)) {
              if (shot.prompt) lines.push('• ' + shot.prompt);
            }
          }
          return reply(lines.join('\n'));
        }

        if (action === 'approve-scenes') {
          let record, latestSrt, latestContext;
          try {
            record = await readSceneDraft({ channelId, projectId, version: requestedVersion });
            if (!record) return reply('No saved scene-plan version was found to approve.');
            latestSrt = await readSrt({ channelId, projectId });
            latestContext = await readLatestApprovedContext({ channelId, projectId });
          } catch (error) {
            return reply('Could not re-check scene-plan sources: ' + (error?.message || 'private source lookup failed'));
          }
          if (!latestSrt || !latestSrt.metadata) return reply('Approval blocked: no latest saved SRT exists.');
          if (!latestContext || !latestContext.metadata) return reply('Approval blocked: no approved script/project context exists.');
          if (record.draft?.srtVersion !== latestSrt.metadata.version) {
            return reply('Approval blocked: the latest saved SRT differs from the source used by this scene plan.');
          }
          if (record.draft?.projectContextVersion !== latestContext.metadata.version) {
            return reply('Approval blocked: the approved script/project context changed after this scene plan was created.');
          }
          try {
            const approved = await approveSceneDraft({ channelId, projectId, version: record.metadata.version });
            return reply([
              '✅ *SCENE PLAN APPROVED*',
              '',
              'Channel: ' + channelId,
              'Project: ' + projectId,
              'Version: ' + (approved.version || record.metadata.version),
              'Approval: ' + (approved.approvalState || 'APPROVED_BY_CREATOR'),
              '',
              'This records your approval of this exact scene-plan version. It does not generate media, edit CapCut, or publish anything.'
            ].join('\n'));
          } catch (error) {
            return reply('Scene-plan approval failed: ' + (error?.message || 'approval storage error'));
          }
        }

        let stored, approvedContext;
        try {
          stored = await readSrt({ channelId, projectId, version: requestedVersion });
          approvedContext = await readLatestApprovedContext({ channelId, projectId });
        } catch (error) {
          return reply('Could not read the private SRT or approved project context: ' + (error?.message || 'source lookup failed'));
        }
        if (!approvedContext?.context || !approvedContext?.metadata) {
          return reply('No approved script/project context exists for this channel and project. No provider request was made.');
        }
        if (!stored?.metadata || !Buffer.isBuffer(stored.buffer)) {
          return reply('No saved SRT was found. Upload the narration SRT first. No provider request was made.');
        }

        let parsed;
        try {
          parsed = parseSrt(decodeSrtBuffer(stored.buffer));
        } catch (error) {
          return reply('The saved SRT could not be parsed: ' + (error?.message || 'invalid SRT') + '. No provider request was made.');
        }
        if (!parsed.valid) {
          return reply('The saved SRT has structural errors. Correct it before scene generation. No provider request was made.');
        }
        const context = approvedContext.context;
        const comparison = compareScriptToSrt(context.approvedScriptText || '', parsed.cues);
        if ((comparison.missingScriptTokens || []).length || (comparison.extraSrtTokens || []).length) {
          return reply([
            '⚠️ *SCRIPT / SRT MISMATCH*',
            '',
            'The approved script text and returned SRT transcript do not match exactly.',
            'Missing script words: ' + (comparison.missingScriptTokens || []).slice(0, 12).join(', '),
            'Additional SRT words: ' + (comparison.extraSrtTokens || []).slice(0, 12).join(', '),
            '',
            'Review the narration or upload the matching SRT. No provider request was made.'
          ].join('\n'));
        }
        if (!sceneRuntime || typeof sceneRuntime.generateDraft !== 'function') {
          return reply('Scene Intelligence is not configured yet. No model request was made.');
        }

        let result;
        try {
          result = await sceneRuntime.generateDraft({
            channelId,
            projectId,
            title: context.title || '',
            scriptVersion: context.scriptVersion,
            srtVersion: stored.metadata.version,
            projectContextVersion: approvedContext.metadata.version,
            approvedScriptText: context.approvedScriptText,
            evidenceReferences: context.evidenceReferences || [],
            dataReferences: context.dataReferences || [],
            continuityReferences: context.continuityReferences || [],
            allowedCanonSceneIds: context.allowedCanonSceneIds || [],
            approvedStyleGuide: context.approvedStyleGuide || '',
            cues: parsed.cues,
            audioSupplied: false
          });
        } catch (error) {
          return reply('Scene Intelligence failed: ' + (error?.message || 'provider error') + '. No additional provider request was made.');
        }

        if (result?.status === 'PROVIDER_NOT_CONFIGURED' || result?.providerCallPerformed === false) {
          return reply('Scene Intelligence is not configured yet. No model request was made.');
        }
        if (result?.status !== 'DRAFT_FOR_CREATOR_REVIEW' || result?.persisted !== true) {
          return reply('Scene Intelligence did not persist a reviewable scene draft. Status: ' + (result?.status || 'UNKNOWN') + '. No scene plan was approved.');
        }
        return reply([
          '✅ *SCENE INTELLIGENCE DRAFT CREATED*',
          '',
          'Channel: ' + channelId,
          'Project: ' + projectId,
          'Script version: ' + (context.scriptVersion || 'UNKNOWN'),
          'SRT version: ' + stored.metadata.version,
          'Scene plan version: ' + (result.persistence?.version || 'SAVED'),
          'Scenes: ' + (result.draft?.scenes?.length || 0),
          'Approval: PENDING_CREATOR_REVIEW',
          'Audio waveform synchronization: NOT VERIFIED',
          '',
          'Review the exact saved scene plan before approving it. No media was generated or published.'
        ].join('\n'));
      }

      const statusMode = action === 'status';
      const channelId = String(args[statusMode ? 1 : 0] || '').trim().toLowerCase();
      const projectId = String(args[statusMode ? 2 : 1] || '').trim();
      const requestedVersion = statusMode ? args[3] : null;
      if (!channelId || !projectId) return reply(HELP);
      if (!CHANNELS.includes(channelId)) {
        return reply('❌ Unknown channel_id. Use sike-systems, sike-cinema, or kane-decoding.');
      }
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/.test(projectId)) {
        return reply('❌ project_id must be 2–64 characters using letters, numbers, dots, underscores or hyphens.');
      }

      if (statusMode) {
        let stored;
        try {
          stored = readSrt({ channelId, projectId, version: requestedVersion || undefined });
        } catch (error) {
          return reply('Could not verify the stored SRT: ' + (error.message || 'integrity check failed'));
        }
        if (!stored) return reply('No saved SRT was found for ' + channelId + ' / ' + projectId + '. Send one with .srt ' + channelId + ' ' + projectId + '.');
        const statusParsed = parseSrt(decodeSrtBuffer(stored.buffer));
        const statusLines = [
          '🌱 *MUSHII SRT PROJECT STATUS*',
          '',
          '*Channel:* ' + channelId,
          '*Project:* ' + projectId,
          '*Version:* ' + stored.metadata.version,
          '*Source file:* ' + stored.metadata.sourceFileName,
          '*Received:* ' + stored.metadata.receivedAt,
          '*SRT structure:* ' + (statusParsed.valid ? 'VALID' : 'NEEDS CORRECTION'),
          '*Cues:* ' + statusParsed.summary.cueCount,
          '*Subtitle span:* ' + (statusParsed.summary.timedCueCount ? formatSrtTimestamp(statusParsed.summary.totalSpanMs) : 'Unavailable'),
          '*Errors / warnings:* ' + statusParsed.errors.length + ' / ' + statusParsed.warnings.length,
          '*Integrity:* SHA-256 verified',
          '*Storage:* Private channel/project workspace'
        ];
        return reply(statusLines.join('\n'));
      }

      const document = getDocumentMessage(message);
      if (!document) return reply('📎 Attach an .srt document with the command caption, or reply to an uploaded SRT document with .srt ' + channelId + ' ' + projectId + '.');

      const fileName = sanitizeFileName(document.fileName || document.filename);
      const mimeType = String(document.mimetype || '').toLowerCase();
      if (!/\.srt$/i.test(fileName) && !/subrip|subrip\+xml/i.test(mimeType)) {
        return reply('❌ This does not look like an SRT file. Please send a document ending in .srt.');
      }

      const declaredSize = getDeclaredSize(document);
      if (declaredSize !== null && declaredSize > maxBytes) {
        return reply('❌ SRT file exceeds the ' + Math.floor(maxBytes / 1024 / 1024) + ' MB intake limit. No file was processed.');
      }

      let buffer;
      try {
        buffer = await downloadBuffer(document, 'document');
      } catch (error) {
        return reply('❌ Could not download the SRT document: ' + (error.message || 'media download failed'));
      }
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) return reply('❌ The downloaded SRT file is empty or unreadable.');
      if (buffer.length > maxBytes) return reply('❌ SRT file exceeds the intake limit. No file was processed.');

      const parsed = parseSrt(decodeSrtBuffer(buffer));
      let stored;
      try {
        stored = saveSrt({ channelId, projectId, fileName, buffer, validation: parsed });
      } catch (error) {
        return reply('❌ SRT validation finished, but private project storage failed: ' + (error.message || 'storage error') + '. The file was not marked as received; please resend after the issue is fixed.');
      }
      const draftScenes = buildCueLevelDraftScenes(parsed.cues);
      const duration = parsed.summary.timedCueCount
        ? formatSrtTimestamp(parsed.summary.totalSpanMs)
        : 'Unavailable';

      const lines = [
        parsed.valid ? '✅ *SRT structure validated*' : '⚠️ *SRT needs correction*',
        '',
        '*Channel:* ' + channelId,
        '*Project:* ' + projectId,
        '*File:* ' + (fileName || 'unnamed.srt'),
        '*Cues parsed:* ' + parsed.summary.cueCount,
        '*Timed cues:* ' + parsed.summary.timedCueCount,
        '*Subtitle span:* ' + duration,
        '*Errors:* ' + parsed.errors.length,
        '*Warnings:* ' + parsed.warnings.length,
        '*Private SRT version:* ' + stored.version,
        '*Storage:* Saved to private server project data; excluded from GitHub.',
        ''
      ];

      if (parsed.errors.length) {
        lines.push('*Issues to fix:*');
        for (const issue of parsed.errors.slice(0, 6)) lines.push('• ' + issue.code + ': ' + issue.message);
        if (parsed.errors.length > 6) lines.push('• +' + (parsed.errors.length - 6) + ' more issue(s).');
      }
      if (parsed.warnings.length) {
        lines.push('*Timing warnings:*');
        for (const warning of parsed.warnings.slice(0, 5)) lines.push('• ' + warning.code + ': ' + warning.message);
        if (parsed.warnings.length > 5) lines.push('• +' + (parsed.warnings.length - 5) + ' more warning(s).');
      }
      if (parsed.valid) {
        lines.push(
          '*Timing ledger:* ' + draftScenes.length + ' cue-level draft entries prepared.',
          'These are not final semantic scenes. The next stage must group cues by meaning, assign visual purpose and create shot prompts.',
          'SRT timestamps are planning references only. Audio waveform synchronization remains NOT VERIFIED unless the actual audio is also supplied and inspected.'
        );
      } else {
        lines.push('The original upload remains preserved as ' + stored.version + '. Correct the source and send a new version; MUSHII will not overwrite this file.');
      }
      return reply(lines.join('\n'));
    }
  };
}

const plugin = createSrtScenePlugin();
plugin.__test = { HELP, MAX_SRT_BYTES, CHANNELS, getDocumentMessage, decodeSrtBuffer, sanitizeFileName, createSrtScenePlugin };
module.exports = plugin;
