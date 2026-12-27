'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { AccountStore } = require('../lib/account-store');

function fixture(t) {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mushii-account-store-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    return { rootDir, store: new AccountStore({ rootDir }) };
}

test('new managed accounts get stable IDs and isolated auth paths', async t => {
    const { rootDir, store } = fixture(t);
    const first = await store.create({ label: 'Work', number: '+250788123456' });
    const second = await store.create({ label: 'Personal', number: '250788654321' });
    assert.notEqual(first.id, second.id);
    assert.equal(store.list().length, 2);
    assert.equal(store.authDir(first.id), path.join(rootDir, first.id, 'auth'));
    assert.notEqual(store.authDir(first.id), store.authDir(second.id));
    assert.equal(fs.existsSync(path.join(rootDir, 'session')), false);
});

test('duplicate numbers and unsafe inputs are rejected', async t => {
    const { store } = fixture(t);
    await store.create({ label: 'One', number: '250788123456' });
    await assert.rejects(store.create({ label: 'Duplicate', number: '+250788123456' }), /already registered/);
    await assert.rejects(store.create({ label: '../bad', number: '250788123457' }), /label/);
    await assert.rejects(store.create({ label: 'Bad number', number: '123' }), /7–15 digits/);
});

test('metadata updates are constrained and persisted', async t => {
    const { store } = fixture(t);
    const account = await store.create({ label: 'Work', number: '250788123456' });
    const updated = await store.update(account.id, { label: 'Work phone', status: 'connected' });
    assert.equal(updated.label, 'Work phone');
    assert.equal(new AccountStore({ rootDir: store.rootDir }).get(account.id).status, 'connected');
    await assert.rejects(store.update(account.id, { number: '250700000000' }), /Unsupported/);
});

test('corrupt registry is preserved and never silently overwritten', async t => {
    const { rootDir, store } = fixture(t);
    fs.mkdirSync(rootDir, { recursive: true });
    fs.writeFileSync(path.join(rootDir, 'registry.json'), '{broken json');
    await assert.rejects(store.create({ label: 'Work', number: '250788123456' }), /refusing to replace/);
    assert.equal(fs.readFileSync(path.join(rootDir, 'registry.json'), 'utf8'), '{broken json');
});

test('removing one account does not touch another account directory', async t => {
    const { store } = fixture(t);
    const first = await store.create({ label: 'First', number: '250788123456' });
    const second = await store.create({ label: 'Second', number: '250788654321' });
    fs.mkdirSync(store.authDir(first.id), { recursive: true });
    fs.mkdirSync(store.authDir(second.id), { recursive: true });
    fs.writeFileSync(path.join(store.authDir(second.id), 'creds.json'), '{"keep":true}');
    await store.remove(first.id);
    assert.equal(fs.existsSync(store.accountDir(first.id)), true);
    assert.equal(fs.existsSync(path.join(store.authDir(second.id), 'creds.json')), true);
});

test('managed account settings default OFF and persist independently',async t=>{
 const {store}=fixture(t),one=await store.create({label:'Work',number:'250788123456'}),two=await store.create({label:'Personal',number:'250788654321'});
 assert.deepEqual(store.getSettings(one.id),{autoView:false,autoLike:false,autoStatusReply:false,autoStatusPublisher:false,autoAwayReply:false,autoReadPrivateMessages:false});
 await store.updateSettings(one.id,{autoView:true,autoLike:true});
 const loaded=new AccountStore({rootDir:store.rootDir});
 assert.deepEqual(loaded.getSettings(one.id),{autoView:true,autoLike:true,autoStatusReply:false,autoStatusPublisher:false,autoAwayReply:false,autoReadPrivateMessages:false});
 assert.deepEqual(loaded.getSettings(two.id),{autoView:false,autoLike:false,autoStatusReply:false,autoStatusPublisher:false,autoAwayReply:false,autoReadPrivateMessages:false});
 assert.equal(fs.existsSync(loaded.settingsPath(one.id)),true);
});
test('account settings reject unknown keys and non-boolean values',async t=>{
 const {store}=fixture(t),account=await store.create({label:'Work',number:'250788123456'});
 await assert.rejects(store.updateSettings(account.id,{autoView:'yes'}),/true or false/);
 await assert.rejects(store.updateSettings(account.id,{owner:true}),/unsupported field/);
 assert.equal(store.getSettings(account.id).autoView,false);
});
