'use strict';
const axios = require('axios');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

module.exports = {
    commands:    ['ocr', 'readtext', 'textfromimage'],
    description: 'Extract text from an image (OCR)',
    permission:  'public',
    group:       true,
    private:     true,
    run: async (sock, message, args, { sender, contextInfo }) => {
        const quoteContext = message.message?.extendedTextMessage?.contextInfo;
        const quoted = quoteContext?.quotedMessage;
        const imgMsg = quoted?.imageMessage || message.message?.imageMessage;
        const mediaMessage = quoted?.imageMessage
            ? {
                key: {
                    remoteJid: message.key.remoteJid,
                    id: quoteContext?.stanzaId || message.key.id,
                    fromMe: false,
                    ...(quoteContext?.participant ? { participant: quoteContext.participant } : {}),
                },
                message: quoted,
            }
            : message;
        if (!imgMsg) {
            return sock.sendMessage(sender, {
                text: '🖼️ Please reply to an image to extract its text.\nExample: Reply to image with .ocr',
                contextInfo
            }, { quoted: message });
        }
        await sock.sendMessage(sender, { text: '⏳ Extracting text from image...', contextInfo }, { quoted: message });
        try {
            const buf = await downloadMediaMessage(
                mediaMessage,
                'buffer',
                {},
                { reuploadRequest: sock.updateMediaMessage }
            );
            if (!Buffer.isBuffer(buf) || buf.length === 0) throw new Error('Downloaded image is empty');
            const b64 = buf.toString('base64');
            const { data } = await axios.post(
                'https://api.ocr.space/parse/image',
                `base64Image=data:image/jpeg;base64,${b64}&language=eng&isOverlayRequired=false`,
                {
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'apikey': 'helloworld' },
                    timeout: 30000
                }
            );
            const text = data?.ParsedResults?.[0]?.ParsedText?.trim();
            if (!text) throw new Error('No text detected in image.');
            await sock.sendMessage(sender, {
                text: `📝 *Extracted Text:*\n\n${text}`,
                contextInfo
            }, { quoted: message });
        } catch (e) {
            await sock.sendMessage(sender, { text: `❌ OCR failed: ${e.message}`, contextInfo }, { quoted: message });
        }
    }
};
