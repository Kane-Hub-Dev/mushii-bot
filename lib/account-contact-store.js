'use strict';
const fs=require('fs'),path=require('path');
const {randomUUID}=require('crypto');
const VERSION=1,MAX_CONTACTS=25000,MAX_MAPPINGS=25000;
function normalizeJid(value){
 if(typeof value!=='string')return null;
 const match=value.trim().match(/^([^@]+)@(s\\.whatsapp\\.net|lid)$/);
 if(!match)return null;const user=match[1].split(':')[0];return user?user+'@'+match[2]:null;
}
function phoneDigits(value){const digits=String(value||'').replace(/\\D/g,'');return digits.length>=7&&digits.length<=15?digits:null;}
class AccountContactStore{
 constructor({rootDir}={}){
  if(!rootDir)throw new TypeError('An account-specific contact directory is required.');
  this.rootDir=path.resolve(rootDir);this.filePath=path.join(this.rootDir,'contacts-and-lids.json');
  this.contacts=new Set();this.lidPhoneCache=new Map();this.lidJidMap=new Map();this.load();
 }
 load(){
  if(!fs.existsSync(this.filePath))return this;
  let parsed;try{parsed=JSON.parse(fs.readFileSync(this.filePath,'utf8'));}catch(error){throw new Error('Account contact cache cannot be read; refusing to overwrite it: '+error.message);}
  if(!parsed||parsed.version!==VERSION||!Array.isArray(parsed.contacts)||!Array.isArray(parsed.lidPhoneCache)||!Array.isArray(parsed.lidJidMap))throw new Error('Account contact cache has an unsupported format; refusing to overwrite it.');
  this.contacts=new Set(parsed.contacts.map(normalizeJid).filter(Boolean).slice(0,MAX_CONTACTS));
  for(const pair of parsed.lidPhoneCache.slice(0,MAX_MAPPINGS)){if(!Array.isArray(pair)||pair.length!==2)continue;const lid=normalizeJid(pair[0]),phone=phoneDigits(pair[1]);if(lid?.endsWith('@lid')&&phone){this.lidPhoneCache.set(lid,phone);this.lidPhoneCache.set(lid.split('@')[0],phone);}}
  for(const pair of parsed.lidJidMap.slice(0,MAX_MAPPINGS)){if(!Array.isArray(pair)||pair.length!==2)continue;const lid=normalizeJid(pair[0]),phone=normalizeJid(pair[1]);if(lid?.endsWith('@lid')&&phone?.endsWith('@s.whatsapp.net'))this.lidJidMap.set(lid,phone);}
  return this;
 }
 trackContacts(contacts){
  if(!Array.isArray(contacts)||!contacts.length)return {added:0,mapped:0};
  let added=0,mapped=0;
  for(const contact of contacts){
   if(!contact||typeof contact!=='object')continue;
   const id=normalizeJid(contact.id),lidField=normalizeJid(contact.lid),phoneField=normalizeJid(contact.phoneNumber);
   const lid=id?.endsWith('@lid')?id:lidField,phone=id?.endsWith('@s.whatsapp.net')?id:phoneField;
   for(const jid of new Set([id,lid,phone].filter(Boolean))){if(!this.contacts.has(jid)&&this.contacts.size<MAX_CONTACTS){this.contacts.add(jid);added++;}}
   if(lid?.endsWith('@lid')&&phone?.endsWith('@s.whatsapp.net')){
    const digits=phoneDigits(phone.split('@')[0]);
    if(digits){this.lidJidMap.set(lid,phone);this.lidPhoneCache.set(lid,digits);this.lidPhoneCache.set(lid.split('@')[0],digits);mapped++;}
   }
  }
  if(added||mapped)this.save();return {added,mapped};
 }
 rememberLidPhone(lidValue,phoneValue){
  const lid=normalizeJid(lidValue),digits=phoneDigits(phoneValue);
  if(!lid?.endsWith('@lid')||!digits)return false;
  this.lidPhoneCache.set(lid,digits);this.lidPhoneCache.set(lid.split('@')[0],digits);this.save();return true;
 }
 save(){
  fs.mkdirSync(this.rootDir,{recursive:true,mode:0o700});
  const payload={version:VERSION,contacts:[...this.contacts].slice(0,MAX_CONTACTS),
   lidPhoneCache:[...this.lidPhoneCache.entries()].filter(([key])=>String(key).includes('@lid')).slice(0,MAX_MAPPINGS),
   lidJidMap:[...this.lidJidMap.entries()].slice(0,MAX_MAPPINGS)};
  const temporary=path.join(this.rootDir,'.contacts-'+randomUUID()+'.tmp');let fd;
  try{fd=fs.openSync(temporary,'wx',0o600);fs.writeFileSync(fd,JSON.stringify(payload,null,2)+'\\n','utf8');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(temporary,this.filePath);}
  catch(error){if(fd!==undefined){try{fs.closeSync(fd);}catch{}}try{fs.unlinkSync(temporary);}catch{}throw error;}
  return true;
 }
 attach(sock){
  if(!sock?.ev?.on)throw new TypeError('A Baileys socket event emitter is required.');
  const upsert=contacts=>this.trackContacts(contacts),update=contacts=>this.trackContacts(contacts),history=value=>this.trackContacts(value?.contacts);
  sock.ev.on('contacts.upsert',upsert);sock.ev.on('contacts.update',update);sock.ev.on('messaging-history.set',history);
  return ()=>{for(const [event,listener] of [['contacts.upsert',upsert],['contacts.update',update],['messaging-history.set',history]]){
   if(typeof sock.ev.off==='function')sock.ev.off(event,listener);else if(typeof sock.ev.removeListener==='function')sock.ev.removeListener(event,listener);
  }};
 }
}
module.exports={AccountContactStore,normalizeJid,phoneDigits,MAX_CONTACTS,MAX_MAPPINGS};
