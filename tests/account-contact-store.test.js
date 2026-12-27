'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const os=require('os');
const path=require('path');
const {AccountContactStore}=require('../lib/account-contact-store');
test('managed contact and LID caches persist privately and independently',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mushii-account-contacts-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const work=new AccountContactStore({rootDir:path.join(root,'work')});
 const personal=new AccountContactStore({rootDir:path.join(root,'personal')});
 work.trackContacts([{id:'123456789:4@lid',phoneNumber:'250788123456:2@s.whatsapp.net',name:'Private Contact Name'}]);
 personal.trackContacts([{id:'987654321@lid',phoneNumber:'250799999999@s.whatsapp.net'}]);
 assert.ok(work.contacts.has('123456789@lid'));assert.ok(work.contacts.has('250788123456@s.whatsapp.net'));
 assert.equal(work.lidPhoneCache.get('123456789'),'250788123456');
 assert.equal(work.lidJidMap.get('123456789@lid'),'250788123456@s.whatsapp.net');
 assert.equal(personal.contacts.has('123456789@lid'),false);
 const restored=new AccountContactStore({rootDir:path.join(root,'work')});
 assert.ok(restored.contacts.has('123456789@lid'));assert.equal(restored.lidPhoneCache.get('123456789'),'250788123456');
 assert.equal(fs.readFileSync(path.join(root,'work','contacts-and-lids.json'),'utf8').includes('Private Contact Name'),false);
});
test('corrupt account contact cache is preserved instead of overwritten',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mushii-account-contacts-bad-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.mkdirSync(root,{recursive:true});const file=path.join(root,'contacts-and-lids.json');fs.writeFileSync(file,'{broken');
 assert.throws(()=>new AccountContactStore({rootDir:root}),/refusing to overwrite/);
 assert.equal(fs.readFileSync(file,'utf8'),'{broken');
});
