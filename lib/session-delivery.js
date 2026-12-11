'use strict';

const fs = require('fs');
const path = require('path');

function normalizeAccountJid(jid) {
    return typeof jid === 'string' ? jid.replace(/:\d+(?=@)/, '') : '';
}

function createSessionDelivery({
    sessionDir,
    getSessionId,
    getState,
    isImportedSession,
    pause = ms => new Promise(resolve => setTimeout(resolve, ms)),
    log = () => {}
}) {
    const markerPath = path.join(sessionDir, '.mushii-session-delivered');
    let inFlight = null;

    async function deliver(sock) {
        if (isImportedSession()) return false;
        if (fs.existsSync(markerPath)) {
            getState().sessionDelivered = true;
            return false;
        }
        if (inFlight) return inFlight;

        inFlight = (async () => {
            await pause(2500);
            if (fs.existsSync(markerPath)) {
                getState().sessionDelivered = true;
                return false;
            }

            const accountJid = normalizeAccountJid(sock?.user?.id);
            if (!accountJid || !sock?.sendMessage) {
                throw new Error('Connected WhatsApp account is unavailable.');
            }

            const sessionId = getSessionId();
            getState().sessionId = sessionId;
            const messageText = [
                '🌱 *MUSHII CONNECTED SUCCESSFULLY*',
                '',
                'Your MUSHII Session ID is below. It can be used to restore this exact WhatsApp connection on your MUSHII host.',
                '',
                'Keep this ID private. Anyone who obtains it may be able to access your WhatsApp bot session.',
                '',
                sessionId
            ].join('\n');

            if (messageText.length <= 60000) {
                await sock.sendMessage(accountJid, { text: messageText });
            } else {
                await sock.sendMessage(accountJid, {
                    document: Buffer.from(sessionId, 'utf8'),
                    mimetype: 'text/plain',
                    fileName: 'MUSHII-SESSION.txt',
                    caption: '🌱 MUSHII Session ID — keep this file private.'
                });
            }

            fs.writeFileSync(markerPath, new Date().toISOString(), { mode: 0o600, flag: 'wx' });
            getState().sessionDelivered = true;
            log('MUSHII Session ID delivered to the connected WhatsApp account.');
            return true;
        })().finally(() => {
            inFlight = null;
        });

        return inFlight;
    }

    return deliver;
}

module.exports = { createSessionDelivery };
