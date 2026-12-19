'use strict';
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

module.exports = {
    commands:    ['togif', 'gif', 'mp4togif'],
    description: 'Convert sticker or video to GIF',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const ctx     = message.message?.extendedTextMessage?.contextInfo;
        const quoted  = ctx?.quotedMessage;
        const stickerMsg = quoted?.stickerMessage || message.message?.stickerMessage;
        const videoMsg   = quoted?.videoMessage   || message.message?.videoMessage;
        const target     = stickerMsg || videoMsg;
        const typeHint   = stickerMsg ? 'sticker' : 'video';
        const mediaMessage = target && quoted
            ? {
                key: {
                    remoteJid: message.key.remoteJid,
                    id: ctx?.stanzaId || message.key.id,
                    fromMe: false,
                    ...(ctx?.participant ? { participant: ctx.participant } : {}),
                },
                message: quoted,
            }
            : message;
        if (!target) {
            return sock.sendMessage(sender, {
                text: '🎞️ Reply to a sticker or video with .togif to convert it to GIF.',
                contextInfo
            }, { quoted: message });
        }
        await sock.sendMessage(sender, { text: '⏳ Converting to GIF...', contextInfo }, { quoted: message });
        try {
            const buf = await downloadMediaMessage(
                mediaMessage,
                'buffer',
                {},
                { reuploadRequest: sock.updateMediaMessage }
            );
            if (!Buffer.isBuffer(buf) || buf.length === 0) throw new Error('Downloaded media is empty');
            await sock.sendMessage(sender, {
                video:     buf,
                gifPlayback: true,
                mimetype:  'video/mp4',
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(sender, { text: `❌ GIF conversion failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};
