'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const IDEAS = [
['P1','Why the Last 1,000 Miles Cost More Per Mile'],['W6','What Happens When the Rhine Runs Shallow'],
['G6',"Who Actually Owns America's Power Grid"],['R6','Why American Grain Floats to Market'],
['G1','Why It Takes 5 Years to Plug In a Power Plant'],['P6','Why Ships Fly Flags of Places They Never Visit'],
['C5',"How One Virginia County Became the Internet's Hub"],['P4','Why Ships Carry Empty Boxes Back to Asia'],
['C3','Why So Much of the Internet Crosses Egypt'],['C4','Why an Email Next Door Can Cross an Ocean'],
['W4',"The Aquifer Under America's Farms Has a Floor"],['C6','The Buildings Where Networks Actually Meet'],
['R3','Why Uranium Crosses Oceans Before It Is Fuel'],['P3','Where a Container Ship Loses the Most Time'],
['G4','Why Three Countries Switched Power Grids'],['G3','Who Pays When Power Prices Go Below Zero'],
['R2',"Where the World's Fertilizer Rock Comes From"],['G2','Why a Transformer Now Takes Years to Arrive'],
['P2','Who Owns the Ports Your Stuff Comes Through'],['W2','Why Cities Are Starting to Drink Recycled Water'],
['W1','What Desalinated Water Really Costs'],['W3',"Who Owns England's Water"],
['R5','Why a Rich Mine Still Needs a Railway to the Sea'],['R1','Why the US Sold Its Helium Reserve'],
['W5','Who Owns a River That Crosses Borders'],['G5','Why One Power Line Can Take a Decade'],
['C1','Who Owns the Cables Under the Ocean Now'],['R4',"Why Australia Runs the World's Heaviest Trains"],
['P5','Why America Builds So Few Ships'],['C2','The Few Ships That Fix the Internet']
].map(function(x){return {id:x[0],title:x[1]};});

const QUERIES = [
['ports','ports shipping container terminals maritime freight infrastructure when:7d'],
['cables','subsea cables internet exchange data centers network infrastructure when:7d'],
['grid','electricity power grid transformers interconnection transmission lines when:7d'],
['water','water infrastructure rivers dams aquifers desalination reuse when:7d'],
['resources','critical minerals resource corridors mining railway freight exports when:7d'],
['editing','open source video editing motion graphics animated maps data visualization when:14d']
];

function clean(value,max){return String(value==null?'':value).replace(/\s+/g,' ').trim().slice(0,max||700);}
function safeUrl(value){try{const u=new URL(String(value||''));if(u.protocol!=='https:'&&u.protocol!=='http:')return '';u.hash='';return u.toString();}catch(_){return '';}}
function itemId(url){return crypto.createHash('sha256').update(String(url)).digest('hex').slice(0,24);}
function parseRss(xml,topic){
  const rows=[];
  const blocks=String(xml||'').match(/<item\b[\s\S]*?<\/item>/gi)||[];
  for(const block of blocks){
    function get(name){const hit=block.match(new RegExp('<'+name+'[^>]*>([\\s\\S]*?)</'+name+'>','i'));return hit?clean(hit[1].replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,' '),800):'';}
    const url=safeUrl(get('link'));const title=get('title');if(!url||!title)continue;
    const date=new Date(get('pubDate'));
    rows.push({id:itemId(url),kind:topic==='editing'?'editing':'news',topic:topic,title:title,url:url,
      publisher:get('source')||new URL(url).hostname,publishedAt:Number.isNaN(date.getTime())?null:date.toISOString(),description:get('description')});
  }
  return rows;
}
async function fetchText(url,options){
  const response=await fetch(url,Object.assign({signal:AbortSignal.timeout(18000)},options||{}));
  if(!response.ok)throw new Error('HTTP '+response.status+' from '+new URL(url).hostname);
  return response.text();
}
async function collect(){
  const tasks=QUERIES.map(async function(q){
    const url=new URL('https://news.google.com/rss/search');url.searchParams.set('q',q[1]);
    url.searchParams.set('hl','en-US');url.searchParams.set('gl','US');url.searchParams.set('ceid','US:en');
    return parseRss(await fetchText(url.toString(),{headers:{'User-Agent':'MUSHII-SIKE-Radar/1.0'}}),q[0]);
  });
  ['map animation visualization','motion graphics video editing','data visualization chart animation'].forEach(function(q){
    tasks.push((async function(){
      const url=new URL('https://api.github.com/search/repositories');url.searchParams.set('q',q+' stars:>3');
      url.searchParams.set('sort','updated');url.searchParams.set('order','desc');url.searchParams.set('per_page','5');
      const data=JSON.parse(await fetchText(url.toString(),{headers:{'User-Agent':'MUSHII-SIKE-Radar/1.0','Accept':'application/vnd.github+json'}}));
      return (data.items||[]).map(function(r){return {id:itemId(r.html_url),kind:'repository',topic:'editing-tools',
        title:clean(r.full_name,180),url:safeUrl(r.html_url),publisher:'GitHub',publishedAt:r.pushed_at||r.updated_at||null,
        description:clean(r.description),stars:Number(r.stargazers_count)||0,
        license:r.license&&r.license.spdx_id||'No declared licence - verify before reuse'};}).filter(function(x){return x.url;});
    })());
  });
  const settled=await Promise.allSettled(tasks);const items=[];let successful=0;
  settled.forEach(function(r){if(r.status==='fulfilled'){successful++;items.push.apply(items,r.value);}});
  const seen=new Set();const unique=items.filter(function(x){if(seen.has(x.id))return false;seen.add(x.id);return true;});
  unique.sort(function(a,b){return new Date(b.publishedAt||0)-new Date(a.publishedAt||0);});
  return {items:unique.slice(0,45),successful:successful,total:tasks.length};
}
function buildPrompt(items){
  return [
  'You are SIKE Discovery Radar, editorial research for a faceless YouTube channel.',
  'SIKE explains physical systems and who controls them: ports/shipping, subsea cables/internet, water, power grids and resource corridors. Audience: adults in the US, UK, Canada and Australia. Visuals: original charts and maps.',
  'Return JSON only: {"news":[{"id":"","summaryEn":"","summaryRw":"","sikeAngleEn":"","sikeAngleRw":"","suggestedTitle":"","eventDate":""}],"editing":[{"id":"","summaryEn":"","summaryRw":"","sikeAngleEn":"","sikeAngleRw":"","howToTryEn":"","howToTryRw":""}],"repositories":[{"id":"","summaryEn":"","summaryRw":"","sikeAngleEn":"","sikeAngleRw":"","howToTryEn":"","howToTryRw":"","licenceNote":""}],"ideaUpdates":[{"id":"","ideaId":"","summaryEn":"","summaryRw":"","sikeAngleEn":"","sikeAngleRw":"","suggestedTitle":""}],"topActionEn":"","topActionRw":""}',
  'Choose at most 4 news, 3 editing techniques, 3 repositories and 3 direct updates to existing SIKE ideas. Explain every item in clear English and natural Kinyarwanda.',
  'Use only source metadata and descriptions. Never invent facts, dates, features, installation steps, licences or links. Publication/update date is not automatically event date; write Not stated in source when unknown. Warn if a repository has no declared licence.',
  'Explain how each discovery could specifically improve SIKE. Do not force weak matches to old ideas.',
  'Existing SIKE ideas: '+JSON.stringify(IDEAS),
  'Source candidates: '+JSON.stringify(items)
  ].join('\n\n');
}
async function summarize(items,key,model){
  const endpoint='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(key);
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({contents:[{role:'user',parts:[{text:buildPrompt(items)}]}],generationConfig:{temperature:0.2,responseMimeType:'application/json'}}),
    signal:AbortSignal.timeout(60000)});
  const data=await response.json();if(!response.ok)throw new Error(clean(data.error&&data.error.message||'Gemini request failed'));
  const raw=(data.candidates&&data.candidates[0]&&data.candidates[0].content&&data.candidates[0].content.parts||[]).map(function(p){return p.text||'';}).join('\n');
  return JSON.parse(raw.replace(/^\s*```json\s*/i,'').replace(/\s*```\s*$/,''));
}
function esc(value){return String(value||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function normalizeDigest(raw,items){
  const byId=new Map(items.map(function(x){return [x.id,x];}));const used=new Set();
  function group(name,max){return (Array.isArray(raw[name])?raw[name]:[]).slice(0,max).map(function(entry){
    const source=byId.get(String(entry.id||''));if(!source||used.has(source.id)||!entry.summaryEn||!entry.summaryRw)return null;
    used.add(source.id);const item=Object.assign({},source,entry);
    if(name==='ideaUpdates'){const idea=IDEAS.find(function(x){return x.id===String(entry.ideaId||'').toUpperCase();});if(!idea)return null;item.ideaTitle=idea.title;}
    return item;
  }).filter(Boolean);}
  return {news:group('news',4),editing:group('editing',3),repositories:group('repositories',3),ideaUpdates:group('ideaUpdates',3),
    topActionEn:clean(raw.topActionEn),topActionRw:clean(raw.topActionRw)};
}
function renderItem(x){
  const meta=[x.publisher,x.publishedAt?'Published/updated '+String(x.publishedAt).slice(0,10):'',x.license?'Licence '+x.license:'',x.stars?x.stars+' GitHub stars':''].filter(Boolean).map(esc).join(' | ');
  const how=x.howToTryEn?'<p><b>Try it:</b> '+esc(x.howToTryEn)+'<br>'+esc(x.howToTryRw)+'</p>':'';
  const idea=x.ideaId?'<p><b>Existing idea:</b> '+esc(x.ideaId+' - '+x.ideaTitle)+'</p>':'';
  const title=x.suggestedTitle?'<p><b>Suggested SIKE title:</b> '+esc(x.suggestedTitle)+'</p>':'';
  const event=x.eventDate?'<p><b>Event date:</b> '+esc(x.eventDate)+'</p>':'';
  return '<article style="background:#151a22;border:1px solid #303640;border-radius:12px;padding:16px;margin:12px 0"><h3>'+esc(x.title)+'</h3><small>'+meta+'</small>'+idea+
  '<p><b style="color:#ffb000">ENGLISH</b><br>'+esc(x.summaryEn)+'</p><p><b style="color:#ffb000">IKINYARWANDA</b><br>'+esc(x.summaryRw)+'</p>'+
  '<p><b>SIKE application / Uko SIKE yayikoresha:</b><br>'+esc(x.sikeAngleEn)+'<br>'+esc(x.sikeAngleRw)+'</p>'+how+title+event+
  '<p><a style="color:#ffb000" href="'+esc(x.url)+'">OPEN SOURCE / REPOSITORY</a></p></article>';
}
function htmlReport(d,date){
  const groups=[['New stories for SIKE / Amakuru mashya',d.news],['Editing techniques / Uburyo bwo gutunganya video',d.editing],
    ['Free tools and GitHub / Ibikoresho na GitHub',d.repositories],['Existing SIKE ideas / Ideas zisanzwe',d.ideaUpdates]];
  let html='<html><body style="background:#0e1116;color:#f2efe8;font:15px Arial;line-height:1.55"><main style="max-width:740px;margin:auto;padding:22px"><h1 style="color:#ffb000">SIKE DISCOVERY RADAR</h1><p>English + Kinyarwanda | '+esc(date)+'</p><p>Sike. It does not work the way you think.</p><h2>Today / Uyu munsi</h2><p>EN: '+esc(d.topActionEn)+'</p><p>RW: '+esc(d.topActionRw)+'</p>';
  groups.forEach(function(g){html+='<h2>'+g[0]+'</h2>';html+=g[1].length?g[1].map(renderItem).join(''):'<p>No new verified discovery today / Nta makuru mashya yemejwe uyu munsi.</p>';});
  return html+'<hr><small>Verify every claim with original sources. Complete SIKE fact sheet, claim audit and red-team review before scripting.</small></main></body></html>';
}
function plainReport(d,date){
  const lines=['SIKE DISCOVERY RADAR - '+date,'English + Kinyarwanda','EN: '+d.topActionEn,'RW: '+d.topActionRw,''];
  [['NEWS',d.news],['EDITING',d.editing],['REPOSITORIES',d.repositories],['IDEA UPDATES',d.ideaUpdates]].forEach(function(g){
    lines.push(g[0]);g[1].forEach(function(x){lines.push(x.title,'EN: '+x.summaryEn,'RW: '+x.summaryRw,'SIKE: '+x.sikeAngleEn,'SIKE RW: '+x.sikeAngleRw,x.url,'');});
  });
  return lines.join('\n');
}
function makeMime(from,to,subject,text,html){
  const boundary='sike_'+crypto.randomBytes(10).toString('hex');
  function encode(value){return Buffer.from(value,'utf8').toString('base64').replace(/.{1,76}/g,'$&\r\n');}
  const headers=(from?'From: '+from+'\r\n':'')+'To: '+to+'\r\nSubject: '+subject+'\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary="'+boundary+'"\r\n\r\n';
  const body='--'+boundary+'\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+encode(text)+'\r\n--'+boundary+'\r\nContent-Type: text/html; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+encode(html)+'\r\n--'+boundary+'--';
  return Buffer.from(headers+body,'utf8').toString('base64url');
}
function localDate(zone){return new Intl.DateTimeFormat('en-CA',{timeZone:zone||'Africa/Kigali',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function reached(time,zone){const p=new Intl.DateTimeFormat('en-GB',{timeZone:zone||'Africa/Kigali',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());const o={};p.forEach(function(x){if(x.type!=='literal')o[x.type]=x.value;});return (o.hour+':'+o.minute)>=time;}
function readState(file){try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch(_){return {lastSentDate:'',lastAttemptAt:'',lastSuccessAt:'',lastError:'',recentIds:[]};}}
function saveState(file,state){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(state,null,2),{mode:0o600});fs.renameSync(file+'.tmp',file);}

function createRadar(options){
  options=options||{};const env=options.env||process.env;
  const cfg={enabled:String(env.SIKE_RADAR_ENABLED||'').toLowerCase()==='true',email:clean(env.SIKE_RADAR_EMAIL_TO,320),
    key:env.GEMINI_API_KEY||env.GOOGLE_AI_KEY||env.GOOGLE_API_KEY||'',model:clean(env.SIKE_RADAR_GEMINI_MODEL||'gemini-3.8-flash',100),
    time:clean(env.SIKE_RADAR_TIME||'06:30',5),zone:clean(env.SIKE_RADAR_TIMEZONE||'Africa/Kigali',80),file:path.resolve(env.SIKE_RADAR_STATE_FILE||'data/sike-discovery/state.json'),
    from:clean(env.SIKE_RADAR_FROM_EMAIL,320)};
  const file=options.stateFile||cfg.file;const state=readState(file);
  const log=options.logger||function(level,message){console.log('[SIKE Radar] '+level+': '+message);};
  let timer=null,running=false,started=false;
  function ready(){return Boolean(cfg.key&&env.SIKE_RADAR_GMAIL_CLIENT_ID&&env.SIKE_RADAR_GMAIL_CLIENT_SECRET&&env.SIKE_RADAR_GMAIL_REFRESH_TOKEN&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cfg.email));}
  function status(){return {enabled:cfg.enabled,ready:ready(),runTime:cfg.time,timeZone:cfg.zone,
    emailConfigured:Boolean(cfg.email&&env.SIKE_RADAR_GMAIL_REFRESH_TOKEN),aiConfigured:Boolean(cfg.key),
    lastSentLocalDate:state.lastSentDate||'',lastSuccessAt:state.lastSuccessAt||'',lastError:state.lastError||''};}
  async function runNow(){
    if(running)return {ok:false,message:'A SIKE report is already running.'};
    if(!ready())return {ok:false,message:'Add Gemini API key, Gmail OAuth credentials and SIKE_RADAR_EMAIL_TO to Enzonic secrets first.'};
    running=true;
    state.lastAttemptAt=new Date().toISOString();saveState(file,state);
    try{
      const result=await collect();if(!result.successful)throw new Error('All research sources failed. No email was sent.');
      const old=new Set(state.recentIds||[]);const fresh=result.items.filter(function(x){return !old.has(x.id);});
      const d=normalizeDigest(await summarize(fresh,cfg.key,cfg.model),fresh);const date=localDate(cfg.zone);
      const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({client_id:env.SIKE_RADAR_GMAIL_CLIENT_ID,client_secret:env.SIKE_RADAR_GMAIL_CLIENT_SECRET,
          refresh_token:env.SIKE_RADAR_GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'})});
      const token=await tokenResponse.json();if(!tokenResponse.ok||!token.access_token)throw new Error(clean(token.error_description||'Gmail OAuth failed.'));
      const raw=makeMime(cfg.from,cfg.email,'[SIKE] Creator Radar - '+date,plainReport(d,date),htmlReport(d,date));
      const mailResponse=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',
        headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:JSON.stringify({raw:raw})});
      const sent=await mailResponse.json();if(!mailResponse.ok)throw new Error(clean(sent.error&&sent.error.message||'Gmail send failed.'));
      state.lastSentDate=date;state.lastSuccessAt=new Date().toISOString();state.lastError='';
      const selectedItems=[].concat(d.news,d.editing,d.repositories,d.ideaUpdates);
      state.recentIds=Array.from(new Set((state.recentIds||[]).concat(selectedItems.map(function(x){return x.id;})))).slice(-500);
      saveState(file,state);const count=d.news.length+d.editing.length+d.repositories.length+d.ideaUpdates.length;
      log('INFO','Sent '+count+' discoveries from '+result.successful+'/'+result.total+' research sources.');
      return {ok:true,message:'SIKE bilingual email sent.',selected:count,sources:result.successful};
    }catch(error){state.lastError=clean(error.message||'Unknown error.');saveState(file,state);log('ERROR',state.lastError);return {ok:false,message:state.lastError};}
    finally{running=false;}
  }
  function start(){
    if(started)return status();started=true;
    if(!cfg.enabled){log('INFO','Disabled by default. Set SIKE_RADAR_ENABLED=true after configuring credentials.');return status();}
    if(!ready())log('WARN','Enabled but missing Gemini or Gmail settings.');
    timer=setInterval(function(){
      const lastAttempt=state.lastAttemptAt?new Date(state.lastAttemptAt).getTime():0;
      const retryReady=!lastAttempt||Date.now()-lastAttempt>=30*60*1000;
      if(!running&&ready()&&retryReady&&reached(cfg.time,cfg.zone)&&state.lastSentDate!==localDate(cfg.zone))runNow();
    },30000);
    if(timer.unref)timer.unref();return status();
  }
  function stop(){started=false;if(timer)clearInterval(timer);timer=null;}
  return {start:start,stop:stop,runNow:runNow,getStatus:status};
}
let singleton=null;
function getDefaultRadar(){if(!singleton)singleton=createRadar();return singleton;}
function startSikeDiscoveryRadar(options){if(!singleton)singleton=createRadar(options);return singleton.start();}
module.exports={IDEAS:IDEAS,parseRss:parseRss,createRadar:createRadar,getDefaultRadar:getDefaultRadar,startSikeDiscoveryRadar:startSikeDiscoveryRadar};
