'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { AccountStore } = require('../lib/account-store');
const { AccountManager } = require('../lib/account-manager');

function makeManager(t, options = {}) {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-account-manager-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    const store = new AccountStore({ rootDir });
    const stopped = [];
    const manager = new AccountManager({
        store,
        maxConcurrentStarts: options.maxConcurrentStarts || 1,
        createSession: async ({ account, authDir, onStatus }) => {
            fs.mkdirSync(authDir, { recursive: true, mode: 0o700 });
            await onStatus('connected');
            return { accountId: account.id, stop: async () => stopped.push(account.id) };
        }
    });
    return { manager, store, stopped };
}

test('manager creates and connects multiple independent accounts', async t => {
    const { manager, store } = makeManager(t);
    const one = await manager.add({ label: 'One', number: '250788123456' });
    const two = await manager.add({ label: 'Two', number: '250788654321' });
    const [s1, s2] = await Promise.all([manager.connect(one.id), manager.connect(two.id)]);
    assert.notEqual(s1.accountId, s2.accountId);
    assert.equal(store.get(one.id).status, 'connected');
    assert.equal(store.get(two.id).status, 'connected');
    await manager.shutdown();
});

test('stopping one account leaves other account connected', async t => {
    const { manager, store, stopped } = makeManager(t);
    const one = await manager.add({ label: 'One', number: '250788123456' });
    const two = await manager.add({ label: 'Two', number: '250788654321' });
    await Promise.all([manager.connect(one.id), manager.connect(two.id)]);
    await manager.stop(one.id);
    assert.deepEqual(stopped, [one.id]);
    assert.equal(store.get(one.id).status, 'stopped');
    assert.equal(store.get(two.id).status, 'connected');
    await manager.shutdown();
});

test('an explicitly stopped account is not reconnected by saved-session restore', async t => {
    const { manager, store } = makeManager(t);
    const account = await manager.add({ label: 'Paused account', number: '250788123459' });
    await manager.connect(account.id);

    fs.mkdirSync(store.authDir(account.id), { recursive: true });
    fs.writeFileSync(path.join(store.authDir(account.id), 'creds.json'), JSON.stringify({ registered: true }));

    await manager.stop(account.id);
    const restored = await manager.restoreSaved();

    assert.deepEqual(restored, []);
    assert.equal(store.get(account.id).status, 'stopped');
    await manager.shutdown();
});

test('startup failures are recorded without changing other account state', async t => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-account-failure-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    const store = new AccountStore({ rootDir });
    const good = await store.create({ label: 'Good', number: '250788123456' });
    const bad = await store.create({ label: 'Bad', number: '250788654321' });
    const manager = new AccountManager({
        store,
        createSession: async ({ account, onStatus }) => {
            if (account.id === bad.id) throw new Error('simulated startup failure');
            await onStatus('connected');
            return { stop: async () => {} };
        }
    });
    await manager.connect(good.id);
    await assert.rejects(manager.connect(bad.id), /simulated startup failure/);
    assert.equal(store.get(good.id).status, 'connected');
    assert.equal(store.get(bad.id).status, 'error');
    await manager.shutdown();
});

test('remove only deletes metadata in Phase A and does not delete auth files', async t => {
    const { manager, store } = makeManager(t);
    const account = await manager.add({ label: 'Keep auth', number: '250788123456' });
    await manager.connect(account.id);
    const authPath = path.join(store.authDir(account.id), 'creds.json');
    fs.writeFileSync(authPath, '{"preserve":true}');
    await manager.remove(account.id);
    assert.equal(fs.existsSync(authPath), true);
    await manager.shutdown();
});

test('parallel connect calls for one account share a single session startup', async t => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-account-dedupe-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    const store = new AccountStore({ rootDir });
    const account = await store.create({ label: 'One', number: '250788123456' });
    let starts = 0;
    const manager = new AccountManager({
        store,
        createSession: async () => {
            starts++;
            await new Promise(resolve => setTimeout(resolve, 10));
            return { stop: async () => {} };
        }
    });
    const [first, second] = await Promise.all([
        manager.connect(account.id),
        manager.connect(account.id)
    ]);
    assert.equal(first, second);
    assert.equal(starts, 1);
    await manager.shutdown();
});
