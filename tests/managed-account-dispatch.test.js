'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { handleMessages } = require('../handler');
const { markManagedAccountSocket } = require('../lib/socket-authorization');
const { AccountStore } = require('../lib/account-store');
const { AccountManager } = require('../lib/account-manager');

function makeManagedSocket(accountId, name) {
    const sent = [];
    const sock = markManagedAccountSocket({
        user: { id: name + ':1@s.whatsapp.net' },
        sendMessage: async (jid, content, options) => {
            sent.push({ jid, content, options });
            return { key: { id: name + '-reply-' + sent.length } };
        },
        sendPresenceUpdate: async () => {}
    }, accountId);
    return { sock, sent };
}

async function runCommand(sock, id, remoteJid, text, fromMe = false) {
    await handleMessages(sock, {
        key: { id, remoteJid, fromMe },
        message: { conversation: text }
    });
}

test('two managed accounts process commands through their own receiving sockets', async () => {
    const first = makeManagedSocket('123e4567-e89b-42d3-a456-426614174000', '250788000001');
    const second = makeManagedSocket('123e4567-e89b-42d3-a456-426614174001', '250788000002');

    await runCommand(first.sock, 'menu-first', '250700000001@s.whatsapp.net', '.menu');
    await runCommand(second.sock, 'menu-second', '250700000002@s.whatsapp.net', '.menu');

    assert.equal(first.sent.length, 1);
    assert.equal(second.sent.length, 1);
    assert.match(first.sent[0].content.text, /ADDITIONAL ACCOUNT/);
    assert.match(second.sent[0].content.text, /ADDITIONAL ACCOUNT/);
    assert.equal(first.sent[0].jid, '250700000001@s.whatsapp.net');
    assert.equal(second.sent[0].jid, '250700000002@s.whatsapp.net');
});

test('managed accounts cannot run primary account or unreviewed automation commands', async () => {
    const managed = makeManagedSocket('123e4567-e89b-42d3-a456-426614174002', '250788000003');

    await runCommand(managed.sock, 'owner-accounts', '250788000003@s.whatsapp.net', '.accounts list', true);
    await runCommand(managed.sock, 'status-automation', '250700000003@s.whatsapp.net', '.autostatus');

    assert.equal(managed.sent.length, 2);
    assert.ok(managed.sent.every(item => /not enabled on additional MUSHII accounts yet/i.test(item.content.text)));
});

test('saved account restore skips missing auth and error accounts; restart only replaces its own session', async t => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-managed-restore-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));

    const store = new AccountStore({ rootDir });
    const saved = await store.create({ label: 'Saved', number: '250788123456' });
    const error = await store.create({ label: 'Logged out', number: '250788123457' });
    const fresh = await store.create({ label: 'No auth yet', number: '250788123458' });

    fs.mkdirSync(store.authDir(saved.id), { recursive: true });
    fs.writeFileSync(path.join(store.authDir(saved.id), 'creds.json'), JSON.stringify({ registered: true }));
    fs.mkdirSync(store.authDir(error.id), { recursive: true });
    fs.writeFileSync(path.join(store.authDir(error.id), 'creds.json'), JSON.stringify({ registered: true }));
    await store.update(error.id, { status: 'error' });

    const started = [];
    const stopped = [];
    const manager = new AccountManager({
        store,
        createSession: async ({ account }) => {
            started.push(account.id);
            return { stop: async () => stopped.push(account.id) };
        }
    });

    const restored = await manager.restoreSaved();
    assert.deepEqual(restored, [saved.id]);
    assert.deepEqual(started, [saved.id]);
    assert.equal(store.get(fresh.id).status, 'disconnected');
    assert.equal(store.get(error.id).status, 'error');

    await manager.restart(saved.id);
    assert.deepEqual(stopped, [saved.id]);
    assert.deepEqual(started, [saved.id, saved.id]);
    assert.equal(store.get(saved.id).status, 'connecting');
    await manager.shutdown();
});
