'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('events');
const {createAccountStatusHandler,attachAccountStatusHandler}=require('../lib/account-status-handler');
function status(id,remoteJid='status@broadcast'){return {key:{id,remoteJid,participant:'123456789@lid',fromMe:false},message:{conversation:'status text'}};}
test('managed Status upserts dispatch only incoming Status messages with account settings',async()=>{
 const calls=[],handler=createAccountStatusHandler({getSettings:()=>({autoView:true}),enqueue:async(...args)=>calls.push(args)}),sock={user:{id:'250788123456@s.whatsapp.net'}};
 const count=await handler(sock,{messages:[status('status-1'),{key:{id:'chat',remoteJid:'123456789@s.whatsapp.net'},message:{conversation:'normal'}},status('channel','12345@newsletter')]});
 assert.equal(count,1);assert.equal(calls.length,1);assert.equal(calls[0][0],sock);assert.equal(calls[0][1].key.id,'status-1');assert.equal(calls[0][3].isManagedAccount,true);assert.deepEqual(calls[0][3].getSettings(),{autoView:true});
});
test('managed Status listener detaches cleanly',async()=>{
 const emitter=new EventEmitter(),sock={ev:emitter};let dispatched=0;
 const detach=attachAccountStatusHandler(sock,{getSettings:()=>({}),enqueue:async()=>{dispatched++;}});
 emitter.emit('messages.upsert',{messages:[status('status-2')]});await new Promise(resolve=>setImmediate(resolve));assert.equal(dispatched,1);
 detach();emitter.emit('messages.upsert',{messages:[status('status-3')]});await new Promise(resolve=>setImmediate(resolve));assert.equal(dispatched,1);
});
