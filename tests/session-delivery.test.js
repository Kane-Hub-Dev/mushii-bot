'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createSessionId } = require('../lib/session-id');
const { createSessionDelivery } = require('../lib/session-delivery');

test('delivers the real exported Session ID privately to the connected account once', async t => {
    const sessionDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-session-delivery-'));
    t.after(() => fs.rmSync(sessionDir, { recursive: true, force: true }));
    fs.writeFileSync(path.join(sessionDir, 'creds.json'), JSON.stringify({ registered: true }));
    fs.writeFileSync(path.join(sessionDir, 'pre-key-1.json'), JSON.stringify({ key: 'secret' }));

    const state = { sessionId: null, sessionDelivered: false };
    const sent = [];
    const logs = [];
    const sock = {
        user: { id: '250788123456:4@s.whatsapp.net' },
        sendMessage: async (jid, message) => { sent.push({ jid, message }); }
    };
    const deliver = createSessionDelivery({
        sessionDir,
        getSessionId: () => createSessionId(sessionDir),
        getState: () => state,
        isImportedSession: () => false,
        log: message => logs.push(message),
        pause: async () => {}
    });

    assert.equal(await deliver(sock), true);
    assert.equal(await deliver(sock), false);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '250788123456@s.whatsapp.net');
    assert.match(sent[0].message.text, /MUSHII~/);
    assert.equal(state.sessionId, sent[0].message.text.split('\n').pop());
    assert.equal(state.sessionDelivered, true);
    assert.doesNotMatch(logs.join('\n'), /MUSHII~/);
    assert.doesNotMatch(logs.join('\n'), /250788123456/);
});
