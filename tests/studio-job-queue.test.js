'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeJobInput,createStudioJobQueue}=require('../lib/studio-job-queue');
const {createStudioWorker}=require('../workers/studio-worker');

test('normalizes channel-scoped jobs and rejects invalid identities or job types',()=>{
 const job=normalizeJobInput({ownerId:'creator',channelId:'kane-decoding',projectId:'finance-001',jobType:'finance.research.prepare',idempotencyKey:'finance-001:research:v1',payload:{topic:'compound interest'}});
 assert.equal(job.channelId,'kane-decoding');assert.equal(job.payload.topic,'compound interest');assert.equal(job.maxAttempts,5);
 assert.throws(()=>normalizeJobInput({...job,channelId:'other'}),/Unknown channelId/);
 assert.throws(()=>normalizeJobInput({...job,jobType:'../unsafe'}),/Invalid jobType/);
 assert.throws(()=>normalizeJobInput({...job,payload:{large:'x'.repeat(270000)}}),/payload limit/);
});

test('initializes a durable PostgreSQL queue schema and indexes',async()=>{
 const calls=[];const pool={query:async(sql)=>{calls.push(sql);return {rows:[]};},connect:async()=>({query:async()=>({rows:[]}),release(){}})};
 const queue=createStudioJobQueue({pool});assert.equal(await queue.initialize(),true);
 assert.match(calls[0],/CREATE TABLE IF NOT EXISTS mushii_studio_jobs/);
 assert.match(calls[0],/mushii_studio_jobs_claim_idx/);
});

test('enqueue uses a unique idempotency key and stores a due time',async()=>{
 let args;const pool={query:async(sql,values)=>{args={sql,values};return {rows:[{job_id:'job-1',status:'QUEUED'}]};},connect:async()=>({query:async()=>({rows:[]}),release(){}})};
 const queue=createStudioJobQueue({pool});
 const row=await queue.enqueue({ownerId:'creator',channelId:'sike-systems',projectId:'ports-01',jobType:'research.collect',idempotencyKey:'ports-01:research:v1'});
 assert.equal(row.job_id,'job-1');assert.match(args.sql,/ON CONFLICT\(idempotency_key\)/);assert.equal(args.values[6],'ports-01:research:v1');
});

test('claims jobs with a transaction and SKIP LOCKED, recovering expired leases',async()=>{
 const calls=[];const client={query:async(sql)=>{calls.push(sql);if(sql.startsWith('SELECT job_id'))return {rows:[{job_id:'job-2'}]};if(sql.startsWith('UPDATE mushii_studio_jobs SET status=\\'RUNNING\\''))return {rows:[{job_id:'job-2',status:'RUNNING',attempts:1}]};return {rows:[]};},release(){calls.push('RELEASE');}};
 const queue=createStudioJobQueue({pool:{query:async()=>({rows:[]}),connect:async()=>client}});
 const job=await queue.claimNext({workerId:'worker-a',jobTypes:['research.collect']});
 assert.equal(job.job_id,'job-2');assert.ok(calls.includes('BEGIN'));assert.ok(calls.some(x=>String(x).includes('FOR UPDATE SKIP LOCKED')));assert.ok(calls.includes('COMMIT'));assert.equal(calls.at(-1),'RELEASE');
});

test('worker executes only explicitly registered handlers and records completion',async()=>{
 const calls=[];const queue={claimNext:async()=>({job_id:'j1',job_type:'research.collect',attempts:1}),complete:async input=>calls.push(['complete',input]),fail:async input=>calls.push(['fail',input]),heartbeat:async()=>true};
 const worker=createStudioWorker({queue,handlers:{'research.collect':async job=>({sourceCount:3})},workerId:'test-worker',log:()=>{}});
 assert.equal(await worker.runOne(),true);assert.equal(calls[0][0],'complete');assert.equal(calls[0][1].result.sourceCount,3);
});

test('worker records handler failure for retry and refuses to run without handlers',async()=>{
 const calls=[];const queue={claimNext:async()=>({job_id:'j2',job_type:'research.collect'}),complete:async()=>{},fail:async input=>{calls.push(input);return {status:'QUEUED'}},heartbeat:async()=>true};
 const worker=createStudioWorker({queue,handlers:{'research.collect':async()=>{throw new Error('temporary provider failure');}},workerId:'test-worker',log:()=>{}});
 await worker.runOne();assert.equal(calls.length,1);assert.match(calls[0].error.message,/temporary provider failure/);
 const empty=createStudioWorker({queue,handlers:{},log:()=>{}});
 await assert.rejects(empty.start(),/No tested Studio job handlers/);
});
