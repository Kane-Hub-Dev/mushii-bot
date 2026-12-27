'use strict';
const { ACTIONS, parseCreatorRequest, buildCreatorPrompt, generateContent, splitWhatsAppMessage, MAX_OUTPUT_LENGTH } = require('../lib/content-studio');
const HELP = [
  '*🎬 MUSHII CONTENT CREATION STUDIO*', 'Turn one topic into a publish-ready content pack.', '',
  '💡 .create ideas <topic> — 10 original ideas',
  '📝 .create script <topic> --duration 5m — scene-based video script',
  '⚡ .create shorts <topic> — 3 Shorts/Reels scripts',
  '🎯 .create titles <topic> — 15 title options',
  '📄 .create description <topic> — YouTube SEO description',
  '📱 .create caption <topic> — 5 social captions',
  '🖼️ .create thumbnail <topic> — thumbnail concepts + AI prompts',
  '🎞️ .create film <story idea> — AI short-film scene pack',
  '🗓️ .create calendar <niche> --days 7 — content calendar',
  '♻️ .create repurpose <topic> — one idea into multiple formats',
  '🪝 .create hooks <topic> — 20 opening hooks', '',
  'Options: --lang rw|en|fr, --platform youtube|tiktok|instagram|facebook, --style cinematic|educational', '',
  'Examples:',
  '.create script How AI helps students --duration 5m --lang en',
  '.create film Inkuru y’umwana warose guhindura isi --lang rw',
  '.create calendar technology --days 7 --platform youtube', '',
  'MUSHII generates drafts only. Review facts, rights, music and visuals before publishing.'
].join('\n');

function createCreatorStudioPlugin({ generateText = generateContent, now = Date.now, maxRequests = 5, windowMs = 10 * 60 * 1000 } = {}) {
  const usage = new Map();
  return {
    commands: ['create', 'creator', 'content'],
    description: 'Create scripts, ideas, Shorts, captions, thumbnails and AI-film scene packs',
    usage: '.create ideas|script|shorts|film|titles|description|caption|thumbnail|calendar <topic>',
    permission: 'public', group: true, private: true,
    run: async (sock, message, args, ctx) => {
      const reply = ctx.reply || (value => sock.sendMessage(ctx.jid || message.key.remoteJid, { text: value }, { quoted: message }));
      let request;
      try { request = parseCreatorRequest(args); } catch (error) {
        return reply('❌ ' + error.message + '\n\nUse .create help to see options.');
      }
      if (request.action === 'help' || request.action === 'start') return reply(HELP);
      if (!ACTIONS[request.action]) return reply('Unknown Creator Studio tool. Use .create help to see supported tools.');
      if (!request.topic) return reply('📝 Add a topic or story idea.\nExample: .create script How AI will change education --duration 5m\n\nUse .create help for all tools.');

      const sender = String(ctx.from || ctx.jid || message.key.remoteJid || 'unknown');
      const time = now();
      const timestamps = (usage.get(sender) || []).filter(value => time - value < windowMs);
      if (timestamps.length >= maxRequests) {
        usage.set(sender, timestamps);
        const wait = Math.max(1, Math.ceil((windowMs - (time - timestamps[0])) / 1000));
        return reply('⏳ Creator Studio is rate-limited for this chat. Try again in about ' + wait + ' seconds.');
      }
      timestamps.push(time);
      usage.set(sender, timestamps);
      if (usage.size > 2000) {
        for (const [key, values] of usage) if (!values.length || time - values[values.length - 1] > windowMs) usage.delete(key);
      }

      const prompt = buildCreatorPrompt(request);
      if (typeof sock.sendPresenceUpdate === 'function') {
        try { await sock.sendPresenceUpdate('composing', ctx.jid || message.key.remoteJid); } catch {}
      }
      await reply('🎬 MUSHII Creator Studio\nCreating your ' + request.action + ' draft for ' + request.topic.slice(0, 90) + '...');
      try {
        let output = String(await generateText(prompt, request) || '').trim();
        if (!output) throw new Error('The AI provider returned an empty result.');
        if (output.length > MAX_OUTPUT_LENGTH) {
          output = output.slice(0, MAX_OUTPUT_LENGTH).trimEnd() + '\n\n(Output shortened to fit WhatsApp. Ask for one section at a time for more detail.)';
        }
        const chunks = splitWhatsAppMessage('🎬 MUSHII Creator Studio — ' + request.action.toUpperCase() + '\n\n' + output);
        for (const chunk of chunks) {
          if (typeof ctx.safeSend === 'function') await ctx.safeSend({ text: chunk });
          else await reply(chunk);
        }
      } catch (error) {
        await reply('❌ Creator Studio could not generate this draft: ' + (error.message || 'AI provider error'));
      }
    }
  };
}
const plugin = createCreatorStudioPlugin();
plugin.__test = { HELP, createCreatorStudioPlugin };
module.exports = plugin;
