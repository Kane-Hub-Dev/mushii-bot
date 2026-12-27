'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const agentPlugin=require('../plugins/agent-v2');
test('Agent v2 refuses dynamic commands outside the managed allowlist',async()=>{
 let invoked=false;const replies=[];
 const plugin={commands:['autostatus'],permission:'public',__mushiiSourceFile:'autostatus.js',run:async()=>{invoked=true;}};
 const lookup=()=>new Map([['autostatus',plugin]]);
 const ctx={isManagedAccount:true,reply:async value=>replies.push(value)};
 const handled=await agentPlugin.__test.runExplicitCommand({}, {}, 'run autostatus',ctx,lookup);
 assert.equal(handled,true);assert.equal(invoked,false);assert.match(replies[0],/not enabled/);
});
test('Agent v2 permits a reviewed command on a managed account',async()=>{
 let invoked=false;
 const plugin={commands:['ping'],permission:'public',__mushiiSourceFile:'ping.js',run:async()=>{invoked=true;}};
 const lookup=()=>new Map([['ping',plugin]]);
 const ctx={isManagedAccount:true,reply:async()=>{}};
 const handled=await agentPlugin.__test.runExplicitCommand({}, {}, 'run ping',ctx,lookup);
 assert.equal(handled,true);assert.equal(invoked,true);
});
