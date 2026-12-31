'use strict';

const { dlBuffer } = require('../lib/dlmedia');
const { unwrapMessageContent } = require('../lib/message-utils');
const { parseSrt, buildCueLevelDraftScenes, formatSrtTimestamp } = require('../lib/srt-scene-engine');
const projectStore = require('../lib/srt-project-store');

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

function createSrtScenePlugin({ downloadBuffer = dlBuffer, maxBytes = MAX_SRT_BYTES, saveSrt = projectStore.saveSrt, readSrt = projectStore.readSrt } = {}) {
  return {
    commands: ['srt', 'srtcheck'],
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

      const statusMode = String(args[0] || '').trim().toLowerCase() === 'status';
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
