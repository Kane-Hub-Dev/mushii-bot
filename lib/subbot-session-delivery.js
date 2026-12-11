'use strict';

const path = require('path');
const { createSessionDelivery } = require('./session-delivery');

const deliveries = new Map();

function getSubBotSessionDelivery({ sessionDir, getSessionId, log = () => {}, pause } = {}) {
    if (!sessionDir || typeof getSessionId !== 'function') {
        throw new TypeError('A sub-bot session directory and Session ID factory are required.');
    }
    const key = path.resolve(sessionDir);
    let deliver = deliveries.get(key);
    if (!deliver) {
        const state = { sessionId: null, sessionDelivered: false };
        deliver = createSessionDelivery({
            sessionDir: key, getSessionId, getState: () => state,
            isImportedSession: () => false, log,
            ...(pause ? { pause } : {})
        });
        deliveries.set(key, deliver);
    }
    return deliver;
}

function clearSubBotSessionDelivery(sessionDir) {
    if (sessionDir) deliveries.delete(path.resolve(sessionDir));
}

module.exports = { getSubBotSessionDelivery, clearSubBotSessionDelivery };
