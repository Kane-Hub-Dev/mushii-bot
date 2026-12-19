'use strict';
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

module.exports = {
    commands:    ['tojpeg', 'toimg', 'stickertoimg', 'unwebp'],
    description: 'Convert sticker to JPEG image',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const ctx        = message.message?.extendedTextMessage?.contextInfo;
        const quoted     = ctx?.quotedMessage;
        const stickerMsg = quoted?.stickerMessage || message.message?.stickerMessage;
        const mediaMessage = quoted?.stickerMessage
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
        if (!stickerMsg) {
            return sock.sendMessage(sender, {
                text: '🖼️ Reply to a sticker with .tojpeg to convert it.',
                contextInfo
            }, { quoted: message });
        }
        try {
            const buf = await downloadMediaMessage(
                mediaMessage,
                'buffer',
                {},
                { reuploadRequest: sock.updateMediaMessage }
            );
            if (!Buffer.isBuffer(buf) || buf.length === 0) throw new Error('Downloaded sticker is empty');
            await sock.sendMessage(sender, {
                image:    buf,
                mimetype: 'image/webp',
                caption:  '🖼️ *Sticker converted to image*\n_Powered by MUSHII_',
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(sender, { text: `❌ Conversion failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};
