'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createSessionId } = require('../lib/session-id');
const { getSubBotSessionDelivery, clearSubBotSessionDelivery } = require('../lib/subbot-session-delivery');

test('overlapping sub-bot open events share one delivery to the linked account', async t => {
    const sessionDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-subbot-delivery-'));
    t.after(() => { clearSubBotSessionDelivery(sessionDir); fs.rmSync(sessionDir, { recursive: true, force: true }); });
    fs.writeFileSync(path.join(sessionDir, 'creds.json'), JSON.stringify({ registered: true }));
    fs.writeFileSync(path.join(sessionDir, 'pre-key-1.json'), JSON.stringify({ key: 'private' }));
    const sent = [], logs = [];
    const sock = { user: { id: '250788999999:2@s.whatsapp.net' }, sendMessage: async (jid, message) => sent.push({ jid, message }) };
    const options = { sessionDir, getSessionId: () => createSessionId(sessionDir), pause: async () => {}, log: message => logs.push(message) };
    const deliverA = getSubBotSessionDelivery(options);
    const deliverB = getSubBotSessionDelivery(options);
    const [a,b] = await Promise.all([deliverA(sock), deliverB(sock)]);
    assert.equal(a, true);
    assert.equal(b, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '250788999999@s.whatsapp.net');
    assert.match(sent[0].message.text, /MUSHII~/);
    assert.equal(fs.existsSync(path.join(sessionDir, '.mushii-session-delivered')), true);
    assert.doesNotMatch(logs.join('\n'), /MUSHII~/);
});
