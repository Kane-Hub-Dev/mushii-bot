'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createAccountAutoReadHandler,attachAccountAutoReadHandler}=require('../lib/account-auto-read');
function incoming(id,remoteJid='contact@s.whatsapp.net',keyPatch={}) {
 return {key:{id,remoteJid,fromMe:false,...keyPatch},message:{conversation:'hello'},messageTimestamp:Math.floor(Date.now()/1000)};
}
test('managed AutoRead marks fresh incoming private messages only',async()=>{
 const reads=[],sock={readMessages:async keys=>reads.push(keys)},handler=createAccountAutoReadHandler({isEnabled:()=>true});
 const count=await handler(sock,{messages:[
  incoming('private-1'),incoming('lid-1','123456789@lid'),incoming('group-1','12345-678@g.us'),
  incoming('status-1','status@broadcast'),incoming('newsletter-1','12345@newsletter'),incoming('broadcast-1','12345@broadcast'),
  incoming('self-1','self@s.whatsapp.net',{fromMe:true}),{...incoming('stale-1'),messageTimestamp:1},
  {...incoming('status-kind'),statusKind:'personal'}
 ]});
 assert.equal(count,2);assert.equal(reads.length,1);assert.deepEqual(reads[0].map(key=>key.id),['private-1','lid-1']);
});
test('managed AutoRead setting and deduplication are isolated per socket',async()=>{
 let firstEnabled=true,secondEnabled=false;const firstReads=[],secondReads=[];
 const firstHandler=createAccountAutoReadHandler({isEnabled:()=>firstEnabled}),secondHandler=createAccountAutoReadHandler({isEnabled:()=>secondEnabled});
 const message=incoming('same-message-id','same-contact@s.whatsapp.net');
 const firstSock={readMessages:async keys=>firstReads.push(keys)},secondSock={readMessages:async keys=>secondReads.push(keys)};
 await firstHandler(firstSock,{messages:[message]});await firstHandler(firstSock,{messages:[message]});await secondHandler(secondSock,{messages:[message]});
 assert.equal(firstReads.length,1);assert.equal(secondReads.length,0);
 secondEnabled=true;await secondHandler(secondSock,{messages:[message]});assert.equal(secondReads.length,1);
});
test('managed AutoRead listener detaches cleanly',async()=>{
 const emitter=new EventEmitter(),reads=[],sock={ev:emitter,readMessages:async keys=>reads.push(keys)};
 const detach=attachAccountAutoReadHandler(sock,{isEnabled:()=>true});
 emitter.emit('messages.upsert',{messages:[incoming('read-1')]});await new Promise(resolve=>setImmediate(resolve));assert.equal(reads.length,1);
 detach();emitter.emit('messages.upsert',{messages:[incoming('read-2')]});await new Promise(resolve=>setImmediate(resolve));assert.equal(reads.length,1);
});
test('a failed read receipt can be retried',async()=>{
 let attempts=0;const handler=createAccountAutoReadHandler({isEnabled:()=>true});
 const sock={readMessages:async()=>{attempts++;if(attempts===1)throw new Error('temporary failure');}};
 await handler(sock,{messages:[incoming('retry-read')]});await handler(sock,{messages:[incoming('retry-read')]});
 assert.equal(attempts,2);
});
