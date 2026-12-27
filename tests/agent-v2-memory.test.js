'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const os=require('os');
const path=require('path');
const {saveTurn,getHistory,clearHistory,resolveMemoryFile,memoryOptionsFromContext}=require('../lib/agent-v2');
const FIRST='11111111-1111-4111-8111-111111111111';
const SECOND='22222222-2222-4222-8222-222222222222';
const JID='250788123456@s.whatsapp.net';
test('Agent v2 memory is isolated by managed account ID for the same JID',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mushii-agent-memory-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const one={accountId:FIRST,memoryFile:path.join(root,'one.json')};
 const two={accountId:SECOND,memoryFile:path.join(root,'two.json')};
 saveTurn(JID,'memory','work-only fact',one);
 saveTurn(JID,'memory','personal-only fact',two);
 assert.deepEqual(getHistory(JID,one).map(x=>x.content),['work-only fact']);
 assert.deepEqual(getHistory(JID,two).map(x=>x.content),['personal-only fact']);
 assert.notEqual(resolveMemoryFile({accountId:FIRST}),resolveMemoryFile({accountId:SECOND}));
 clearHistory(JID,one);
 assert.deepEqual(getHistory(JID,one),[]);
 assert.deepEqual(getHistory(JID,two).map(x=>x.content),['personal-only fact']);
});
test('managed Agent v2 memory rejects invalid account IDs',()=>{
 assert.throws(()=>memoryOptionsFromContext({isManagedAccount:true,accountId:'../primary'}),/valid account ID/);
 assert.throws(()=>resolveMemoryFile({accountId:'../../session'}),/Invalid managed account ID/);
 assert.equal(memoryOptionsFromContext({isManagedAccount:false}).accountId,undefined);
});
