'use strict';

const { dlBuffer } = require('../lib/dlmedia');
const publisher = require('../lib/auto-status-publisher');

function getVideoMessage(message) {
    const content = message?.message || {};
    if (content.videoMessage) return content.videoMessage;
    const quoted = content.extendedTextMessage?.contextInfo?.quotedMessage
        || content.ephemeralMessage?.message?.extendedTextMessage?.contextInfo?.quotedMessage
        || content.viewOnceMessage?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    return quoted?.videoMessage || null;
}

module.exports = {
    commands: ['autopost', 'autostatuspost'],
    description: 'Schedule daily video and rotating text WhatsApp statuses',
    usage: '.autopost video | text add <message> | time video/text HH:MM',
    permission: 'owner',
    group: false,
    private: true,

    run: async (sock, message, args, ctx) => {
        const send = typeof ctx.safeSend === 'function'
            ? (content, opts) => ctx.safeSend(content, opts)
            : (content, opts) => sock.sendMessage(ctx.jid || ctx.sender || message.key.remoteJid, content, opts);
        const reply = text => send({ text, contextInfo: ctx.contextInfo || {} }, { quoted: message });
        const state = publisher.getState();
        const section = (args[0] || 'status').toLowerCase();
        const action = (args[1] || '').toLowerCase();

        if (section === 'status' || section === 'help') {
            return reply([
                '🌱 *MUSHII Auto Status Publisher*',
                '',
                '📹 *Daily video:* ' + (state.videoEnabled && state.videoReady ? 'ON' : 'OFF') + ' — ' + state.videoTime + ' Kigali time' + (state.videoSource === 'fixed asset' ? ' (fixed project file)' : ''),
                '📝 *Evening text:* ' + (state.textEnabled && state.texts.length ? 'ON' : 'OFF') + ' — ' + state.textTime + ' Kigali time',
                '💬 *Saved text messages:* ' + state.texts.length,
                '🕒 *Timezone:* Africa/Kigali',
                '',
                '*Setup commands:*',
                '• Fixed video: add assets/auto-status/daily-video.mp4 to the project. It auto-enables and posts daily without a command.',
                '• Optional: reply to a video with .autopost video to save it under app data instead.',
                '• .autopost text add <message> — add a message to the evening rotation.',
                '• .autopost time video 06:00 — change video posting time.',
                '• .autopost time text 19:00 — change text posting time.',
                '',
                '*Controls:*',
                '• .autopost video on/off',
                '• .autopost text on/off',
                '• .autopost text list/clear',
                '• .autopost video clear — remove the saved video.',
                '• .autopost test video/text — publish one immediately.',
                '• .autopost — show this panel.',
                '',
                'Video and text are separate daily Status posts. Scheduled posts resume after reconnect without repeating a post already recorded for that day.'
            ].join('\n'));
        }

        if (section === 'video') {
            if (action === 'on' || action === 'off') {
                try {
                    publisher.setEnabled('video', action === 'on');
                    return reply('✅ Daily video status is now ' + action.toUpperCase() + '.');
                } catch (error) {
                    return reply('❌ ' + error.message);
                }
            }
            if (action === 'clear' || action === 'remove') {
                if (publisher.getState().videoSource === 'fixed asset') {
                    return reply('📹 The fixed video is part of the project. Remove assets/auto-status/daily-video.mp4 from the repository to stop automatic posting.');
                }
                publisher.removeVideo();
                return reply('🗑️ Saved daily video removed. Automatic video posting is OFF.');
            }

            const videoMessage = getVideoMessage(message);
            if (!videoMessage) {
                return reply('📹 Reply to a WhatsApp video with .autopost video (or send a video with that caption). I will save it for the daily status.');
            }

            try {
                const buffer = await dlBuffer(videoMessage, 'video');
                const saved = publisher.saveVideo(buffer);
                return reply('✅ Daily video saved (' + (saved.bytes / 1024 / 1024).toFixed(1) + ' MB). It is enabled and scheduled for ' + publisher.getState().videoTime + ' Kigali time.');
            } catch (error) {
                return reply('❌ Could not save the video: ' + error.message);
            }
        }

        if (section === 'text') {
            if (action === 'add') {
                const text = args.slice(2).join(' ').trim();
                try {
                    const updated = publisher.addText(text);
                    return reply('✅ Added to the evening text rotation. There are now ' + updated.texts.length + ' saved message(s).');
                } catch (error) {
                    return reply('❌ ' + error.message);
                }
            }
            if (action === 'on' || action === 'off') {
                try {
                    publisher.setEnabled('text', action === 'on');
                    return reply('✅ Evening text status is now ' + action.toUpperCase() + '.');
                } catch (error) {
                    return reply('❌ ' + error.message);
                }
            }
            if (action === 'clear' || action === 'remove') {
                publisher.clearTexts();
                return reply('🗑️ All saved evening text messages were removed. Automatic text posting is OFF.');
            }
            if (action === 'list') {
                const current = publisher.getState();
                if (!current.texts.length) return reply('No evening text messages saved yet. Use .autopost text add <message>.');
                return reply('*Saved evening texts:*\n' + current.texts.map((value, index) => (index + 1) + '. ' + value).join('\n'));
            }
            return reply('📝 Usage: .autopost text add <message>\nYou can add multiple messages; MUSHII rotates them each evening.');
        }

        if (section === 'time') {
            const kind = (args[1] || '').toLowerCase();
            const value = args[2] || '';
            try {
                publisher.setTime(kind, value);
                return reply('⏰ ' + kind + ' status time set to ' + value + ' Africa/Kigali.');
            } catch (error) {
                return reply('❌ ' + error.message + '\nUsage: .autopost time video 06:00 or .autopost time text 19:00.');
            }
        }

        if (section === 'views' || section === 'viewers') {
            const stats = publisher.getStatusViewStats();
            if (!stats) {
                return reply('👁️ No WhatsApp Status viewer receipts have reached MUSHII yet. A viewer must open the Status with their own Read receipts enabled for WhatsApp to report the view.');
            }
            const postedAt = new Date(stats.sentAt).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' });
            return reply('👁️ *Latest ' + stats.kind + ' Status views*\nConfirmed viewer receipts received by MUSHII: *' + stats.viewerCount + '*\nPosted: ' + postedAt + ' (Africa/Kigali)\n\nOnly viewers whose Read receipts are enabled can be reported by WhatsApp.');
        }

        if (section === 'test') {
            const kind = action;
            try {
                const result = await publisher.postNow(kind, sock);
                const syncedContacts = Math.max(0, result.recipientCount - 1);
                const unresolved = Number(global.mushiiStatusUnresolvedContacts) || 0;
                const audienceNote = unresolved > 0
                    ? '\\n⚠️ ' + unresolved + ' synced contact(s) still have no LID mapping. This list is not your full phone address book.'
                    : '';
                return reply('✅ WhatsApp acknowledged the test ' + kind + ' Status. Audience: ' + syncedContacts + ' synced contact(s) + your account.' + audienceNote + '\\nCheck Updates → My Status.');
            } catch (error) {
                return reply('❌ ' + error.message);
            }
        }

        return reply('Unknown option. Send .autopost to see the setup and control commands.');
    },
};
