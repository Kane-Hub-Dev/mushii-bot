'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCreatorRequest, buildCreatorPrompt, splitWhatsAppMessage } = require('../lib/content-studio');
const creatorPlugin = require('../plugins/creator-studio');

test('parses action, topic and options', () => {
  assert.deepEqual(parseCreatorRequest(['script','How','AI','helps','students','--duration','5m','--lang','rw','--platform=youtube','--style','cinematic']), {
    action:'script',topic:'How AI helps students',duration:'5m',language:'rw',platform:'youtube',days:7,style:'cinematic'
  });
});
test('accepts aliases', () => {
  assert.equal(parseCreatorRequest(['reels','education']).action,'shorts');
  assert.equal(parseCreatorRequest(['story','my film']).action,'film');
  assert.equal(parseCreatorRequest(['seo','AI tools']).action,'description');
  assert.equal(parseCreatorRequest(['plan','tech']).action,'calendar');
});
test('validates language, platform, duration and topic size', () => {
  assert.throws(()=>parseCreatorRequest(['script','topic','--lang=xx']),/Language/);
  assert.throws(()=>parseCreatorRequest(['script','topic','--platform=unknown']),/Platform/);
  assert.throws(()=>parseCreatorRequest(['script','topic','--duration=two-hours']),/Duration/);
  assert.throws(()=>parseCreatorRequest(['ideas','x'.repeat(1500)]),/too long/);
});
test('script prompt is scene-based and language-aware', () => {
  const p=buildCreatorPrompt(parseCreatorRequest(['script','AI mu burezi','--lang=rw','--duration=5m']));
  assert.match(p,/Kinyarwanda/);assert.match(p,/timed scenes/);assert.match(p,/faceless creator/);assert.match(p,/AI image\/video prompt/);assert.match(p,/5m/);
});
test('film prompt includes characters, motion prompts and continuity', () => {
  const p=buildCreatorPrompt(parseCreatorRequest(['film','Umwana ushaka gukiza isi','--lang=rw']));
  assert.match(p,/character bible/i);assert.match(p,/image-to-video motion prompt/i);assert.match(p,/continuity notes/i);
});
test('thumbnail prompt separates overlay text from clean image prompt', () => {
  const p=buildCreatorPrompt(parseCreatorRequest(['thumbnail','Best free AI tools']));
  assert.match(p,/2–4 word overlay/);assert.match(p,/no words, no logos, no watermark/i);
});
test('WhatsApp splitting preserves output and caps chunk size', () => {
  const source=('line with words\n').repeat(500), chunks=splitWhatsAppMessage(source,700);
  assert.ok(chunks.length>1);assert.ok(chunks.every(chunk=>chunk.length<=700));
  assert.equal(chunks.join('\n').replace(/\n+/g,'\n').trim(),source.trim().replace(/\n+/g,'\n'));
});
test('help does not call AI', async () => {
  let calls=0,response;
  const p=creatorPlugin.__test.createCreatorStudioPlugin({generateText:async()=>{calls++;return 'x';}});
  await p.run({}, {key:{remoteJid:'chat@s.whatsapp.net'}}, ['help'], {jid:'chat@s.whatsapp.net',reply:async v=>{response=v;}});
  assert.match(response,/MUSHII CONTENT CREATION STUDIO/);assert.equal(calls,0);
});
test('generates drafts and rate-limits each chat', async () => {
  let calls=0,clock=1000;const sent=[];
  const p=creatorPlugin.__test.createCreatorStudioPlugin({now:()=>clock,maxRequests:1,windowMs:60000,generateText:async prompt=>{calls++;assert.match(prompt,/10 distinct content ideas/);return 'A useful generated draft.';}});
  const msg={key:{remoteJid:'chat@s.whatsapp.net'}};
  const ctx={jid:'chat@s.whatsapp.net',from:'person@s.whatsapp.net',reply:async v=>sent.push(v),safeSend:async v=>sent.push(v.text)};
  await p.run({sendPresenceUpdate:async()=>{}},msg,['ideas','AI','for','students'],ctx);
  assert.equal(calls,1);assert.ok(sent.some(v=>/Creating your ideas draft/.test(v)));assert.ok(sent.some(v=>/A useful generated draft/.test(v)));
  await p.run({},msg,['ideas','second topic'],ctx);assert.equal(calls,1);assert.ok(sent.some(v=>/rate-limited/.test(v)));
});
test('gives clear feedback when topic is missing', async () => {
  const p=creatorPlugin.__test.createCreatorStudioPlugin({generateText:async()=>'unused'});let response;
  await p.run({}, {key:{remoteJid:'chat@s.whatsapp.net'}}, ['script'], {jid:'chat@s.whatsapp.net',reply:async v=>{response=v;}});
  assert.match(response,/Add a topic or story idea/);
});
