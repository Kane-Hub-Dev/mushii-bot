'use strict';

const { extractMessageText } = require('../lib/message-utils');
const { getEffectiveStatusFlags } = require('../lib/statusManager');

// Runtime toggles — override config values without editing config.env.
// Resolve the global object on every command so a later initialization or test
// harness cannot leave this plugin reading a stale flags object.
function getFlags() {
    if (!global.autoStatusFlags || typeof global.autoStatusFlags !== 'object') {
        global.autoStatusFlags = { seen: null, react: null };
    }
    const flags = global.autoStatusFlags;
    if (flags.seen === undefined) flags.seen = null;
    if (flags.react === undefined) flags.react = null;
    return flags;
}

getFlags();

function hasRuntimeOverride(value) {
    return value !== null && value !== undefined && value !== '';
}

module.exports = {
    commands:    ['autoview', 'autolike', 'autoreact', 'autostatus', 'statusconfig'],
    description: 'Control automatic status viewing and liking at runtime',
    usage:       '.autoview on/off  |  .autolike on/off  |  .autostatus',
    permission:  'owner',
    group:       false,
    private:     true,

    run: async (sock, message, args, ctx) => {
        // Deliver every reply through the handler's LID-aware mechanism
        // (ctx.safeSend) so responses reach LID chats instead of being silently
        // dropped by a direct sock.sendMessage() call. ctx.safeSend is always
        // provided by the command dispatcher; the fallback below only exists for
        // direct/standalone invocation and still routes through safeSend when the
        // dispatcher supplied one.
        const { jid, contextInfo, safeSend } = ctx;
        const send = typeof safeSend === 'function'
            ? safeSend
            : async (content, opts) => sock.sendMessage(jid, content, opts);
        const FLAGS = getFlags();

        // The dispatcher has already parsed wrappers and prefixes. Prefer its
        // command value, while retaining a safe fallback for direct plugin use.
        const fallbackCommand = extractMessageText(message.message)
            .trim()
            .split(/\s+/)[0]
            .replace(/^[^a-z0-9]+/i, '');
        const rawCmd = String(ctx.command || fallbackCommand || '').toLowerCase();
        const sub = (args[0] || '').toLowerCase();

        // ── .autostatus / .statusconfig — show current state ─────────────────
        if (rawCmd === 'autostatus' || rawCmd === 'statusconfig') {
            const statusFlags = getEffectiveStatusFlags();
            const seenSrc = hasRuntimeOverride(FLAGS.seen) ? '_(runtime override)_' : '_(from config.env)_';
            const reactSrc = hasRuntimeOverride(FLAGS.react) ? '_(runtime override)_' : '_(from config.env)_';

            return send({
                text: [
                    `📊 *Auto-Status Settings*`,
                    ``,
                    `👁️ *Auto View:*   ${statusFlags.seen ? '✅ ON' : '❌ OFF'}  ${seenSrc}`,
                    `❤️ *Auto Like:*   ${statusFlags.react ? '✅ ON' : '❌ OFF'}  ${reactSrc}`,
                    ``,
                    `*Commands:*`,
                    `• \`.autoview on\`  — force view all statuses`,
                    `• \`.autoview off\` — stop viewing statuses`,
                    `• \`.autolike on\`  — force react/like all statuses`,
                    `• \`.autolike off\` — stop reacting to statuses`,
                    `• \`.autostatus\`   — show this panel`,
                ].join('\n'),
                contextInfo,
            }, { quoted: message });
        }

        // ── .autoview on/off ──────────────────────────────────────────────────
        if (rawCmd === 'autoview') {
            if (sub !== 'on' && sub !== 'off') {
                const statusFlags = getEffectiveStatusFlags();
                return send({
                    text: `👁️ *Auto View* is currently *${statusFlags.seen ? 'ON' : 'OFF'}*\n\nUsage: \`.autoview on\` or \`.autoview off\``,
                    contextInfo,
                }, { quoted: message });
            }
            FLAGS.seen = sub === 'on';
            return send({
                text: FLAGS.seen
                    ? `👁️ *Auto View: ON*\n\n✅ Bot will now *view every status* as soon as it arrives — no exceptions.`
                    : `👁️ *Auto View: OFF*\n\n❌ Bot will stop automatically viewing statuses.`,
                contextInfo,
            }, { quoted: message });
        }

        // ── .autolike / .autoreact on/off ─────────────────────────────────────
        if (rawCmd === 'autolike' || rawCmd === 'autoreact') {
            if (sub !== 'on' && sub !== 'off') {
                const statusFlags = getEffectiveStatusFlags();
                return send({
                    text: `❤️ *Auto Like* is currently *${statusFlags.react ? 'ON' : 'OFF'}*\n\nUsage: \`.autolike on\` or \`.autolike off\``,
                    contextInfo,
                }, { quoted: message });
            }
            FLAGS.react = sub === 'on';
            return send({
                text: FLAGS.react
                    ? `❤️ *Auto Like: ON*\n\n✅ Bot will now *react to every status* with an emoji — no exceptions.`
                    : `❤️ *Auto Like: OFF*\n\n❌ Bot will stop automatically reacting to statuses.`,
                contextInfo,
            }, { quoted: message });
        }
    },
};
