'use strict';
const { enqueueStatusBroadcast, isIncomingStatusMessage } = require('./statusManager');
function createAccountStatusHandler({ getSettings, onError = () => {}, enqueue = enqueueStatusBroadcast } = {}) {
    if (typeof getSettings !== 'function') throw new TypeError('A managed account settings reader is required.');
    if (typeof enqueue !== 'function') throw new TypeError('A status queue callback is required.');
    const runtime = { isManagedAccount: true, getSettings };
    return async function handleManagedStatusUpsert(sock, update = {}) {
        if (!Array.isArray(update.messages) || !update.messages.length) return 0;
        let processed = 0;
        for (const message of update.messages) {
            if (!isIncomingStatusMessage(message)) continue;
            try { await enqueue(sock, message, undefined, runtime); processed++; }
            catch (error) { try { onError(error); } catch {} }
        }
        return processed;
    };
}
function attachAccountStatusHandler(sock, options = {}) {
    if (!sock?.ev?.on) throw new TypeError('A Baileys socket event emitter is required.');
    const processUpsert = createAccountStatusHandler(options);
    const listener = update => { processUpsert(sock, update).catch(error => { try { options.onError?.(error); } catch {} }); };
    sock.ev.on('messages.upsert', listener);
    return () => {
        if (typeof sock.ev.off === 'function') sock.ev.off('messages.upsert', listener);
        else if (typeof sock.ev.removeListener === 'function') sock.ev.removeListener('messages.upsert', listener);
    };
}
module.exports = { createAccountStatusHandler, attachAccountStatusHandler };
