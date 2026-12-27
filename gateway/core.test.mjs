import test from 'node:test';
import assert from 'node:assert/strict';
import {selectMessage,ingest} from './core.mjs';
const groupId='123456@g.us',sender='123456@lid';
const msg={key:{remoteJid:groupId,participant:sender},message:{conversation:'Size It Up #137\nScore: 124/500'}};
const options={groupId,baseUrl:'https://example.test',token:'token',now:()=>new Date('2026-12-24T18:00:00Z')};
test('only approved group and new supported messages can be processed',()=>{
 assert.equal(selectMessage({...msg,key:{...msg.key,remoteJid:'999@g.us'}},groupId),null);
 assert.equal(selectMessage({...msg,key:{...msg.key,fromMe:true}},groupId),null);
 assert.equal(selectMessage({...msg,message:{viewOnceMessage:{message:{imageMessage:{}}}}},groupId),null);
 assert.equal(selectMessage({...msg,message:{imageMessage:{fileLength:100000000,mimetype:'image/jpeg'}}},groupId),null);
 assert.equal(selectMessage(msg,groupId).sender,sender);
});
test('score payload only for recognized native result',async()=>{
 const calls=[];
 const fetcher=async(url,opts)=>{calls.push(JSON.parse(opts.body));return Response.json({status:'saved'})};
 assert.equal(await ingest({...options,msg,fetcher}),'saved');
 assert.equal(calls.length,1);assert.equal(calls[0].senderId,sender);assert.equal(calls[0].text,msg.message.conversation);
 assert.equal(await ingest({...options,msg:{...msg,message:{conversation:'hello'}},fetcher}),'ignored');
 assert.equal(calls.length,1);
});
test('OCR images only, no raw image sent and unrecognized OCR ignored',async()=>{
 const image={...msg,message:{imageMessage:{fileLength:1000,mimetype:'image/jpeg'}}};
 let ocr=0;
 const fetcher=async(url,opts)=>{const data=JSON.parse(opts.body);assert.equal(data.ocr,true);assert.equal(data.text,msg.message.conversation);return Response.json({status:'duplicate'})};
 assert.equal(await ingest({...options,msg:image,readImage:async()=>{ocr++;return msg.message.conversation},fetcher}),'duplicate');
 assert.equal(ocr,1);
 assert.equal(await ingest({...options,msg:image,readImage:async()=> 'not a game',fetcher:()=>{throw Error('must not call')}}),'ignored');
});
test('private sender alternate ID normalized',()=>{assert.equal(selectMessage({...msg,key:{...msg.key,participantAlt:'123:4@s.whatsapp.net'}},groupId).sender,'123@s.whatsapp.net')});
test('new score carries a safe display name and alternate private identifier',async()=>{
 const input={...msg,pushName:'Buster',key:{...msg.key,participantAlt:'123@s.whatsapp.net'}};
 let received;
 const fetcher=async(_u,o)=>{received=JSON.parse(o.body);return Response.json({status:'saved'})};
 assert.equal(await ingest({...options,msg:input,fetcher}),'saved');
 assert.equal(received.displayName,'Buster');assert.equal(received.alternateSenderId,sender);assert.equal(received.action,'score');
});
test('registration command creates or renames only sender, no score required',async()=>{
 let received;
 const fetcher=async(_u,o)=>{received=JSON.parse(o.body);return Response.json({status:'registered'})};
 const command={...msg,message:{conversation:'!register Nuevo Alias'}};
 assert.equal(await ingest({...options,msg:command,fetcher}),'registered');
 assert.equal(received.action,'register');assert.equal(received.name,'Nuevo Alias');assert.equal(received.senderId,sender);assert.equal(received.text,undefined);
 assert.equal(await ingest({...options,msg:{...command,message:{conversation:'!registro +56 999 999 999'}},fetcher:()=>{throw Error('no call')}}),'invalid-alias');
});
import {reactionFor,processMessage,looksLikeScore} from './core.mjs';
test('reaction mapping distinguishes first registration, denied duplicate, and retry',()=>{
 assert.equal(reactionFor('saved'),'✅');
 assert.equal(reactionFor('registered'),'✅');
 assert.equal(reactionFor('duplicate'),'❌');
 assert.equal(reactionFor('conflict'),'❌');
 assert.equal(reactionFor('denied'),'❌');
 assert.equal(reactionFor('unreadable'),'🌀');
 assert.equal(reactionFor('failed'),'🌀');
 assert.equal(reactionFor('ignored'),null);
});
test('reaction attaches to incoming score and ignores unrelated messages',async()=>{
 const reactions=[];
 const react=async(key,emoji)=>reactions.push([key,emoji]);
 const fetcher=async()=>Response.json({status:'saved'});
 assert.equal(await processMessage({...options,msg,fetcher},react),'saved');
 assert.deepEqual(reactions,[[msg.key,'✅']]);
 assert.equal(await processMessage({...options,msg:{...msg,message:{conversation:'Hello friends'}},fetcher},react),'ignored');
 assert.equal(reactions.length,1);
 assert.equal(await processMessage({...options,msg:{...msg,message:{conversation:'Krillion #137\nunreadable'}},fetcher},react),'unreadable');
 assert.equal(reactions.at(-1)[1],'🌀');
 assert.equal(await processMessage({...options,msg,fetcher:async()=>Response.json({status:'duplicate'})},react),'duplicate');
 assert.equal(reactions.at(-1)[1],'❌');
});
test('server denial, network failure and registration reactions',async()=>{
 const reactions=[];const react=async(_key,emoji)=>reactions.push(emoji);
 assert.equal(await processMessage({...options,msg,fetcher:async()=>Response.json({error:'denied'},{status:403})},react),'unmapped');
 assert.equal(await processMessage({...options,msg,fetcher:async()=>{throw Error('network')}},react),'failed');
 assert.equal(await processMessage({...options,msg:{...msg,message:{conversation:'!register Daily Boy'}},fetcher:async()=>Response.json({status:'registered'})},react),'registered');
 assert.deepEqual(reactions,['❌','🌀','✅']);
 assert.equal(await processMessage({...options,msg,fetcher:async()=>Response.json({status:'saved'})},async()=>{throw Error('unavailable')}),'saved');
});

test('all read-only commands reply to the sender message and do not react to success',async()=>{
 const replies=[],reactions=[],calls=[];
 const fetcher=async(_url,opts)=>{calls.push(JSON.parse(opts.body));return Response.json({status:'reply',text:'Respuesta'})};
 for(const name of ['help','daily','monthly','yearly','stats','records','web']){
   const m={...msg,message:{conversation:'!'+name.toUpperCase()}};
   assert.equal(await processMessage({...options,msg:m,fetcher},async(...args)=>reactions.push(args),async(...args)=>replies.push(args)),'replied');
 }
 assert.equal(replies.length,7);
 assert.deepEqual(replies[0],[msg.key,'Respuesta']);
 assert.deepEqual(calls.map(x=>x.command),['help','daily','monthly','yearly','stats','records','web']);
 assert.ok(calls.every(x=>x.action==='command'&&x.senderId===sender&&x.groupId===groupId));
 assert.equal(reactions.length,0);
});
test('command is ignored in another group, invalid commands are ignored, errors get swirl',async()=>{
 const commands={...msg,message:{conversation:'!stats'}};
 const forbidden=async()=>{assert.fail('must not call')};
 assert.equal(await processMessage({...options,msg:{...commands,key:{...msg.key,remoteJid:'999@g.us'}},fetcher:forbidden},forbidden,forbidden),'ignored');
 assert.equal(await processMessage({...options,msg:{...msg,message:{conversation:'!stats SomebodyElse'}},fetcher:forbidden},forbidden,forbidden),'ignored');
 const reactions=[];
 assert.equal(await processMessage({...options,msg:commands,fetcher:async()=>Response.json({error:'temporary'},{status:500})},async(_key,e)=>reactions.push(e),forbidden),'failed');
 assert.deepEqual(reactions,['🌀']);
});

test('Daily Orbs conversation has no reaction; valid share is saved and malformed share swirls',async()=>{
 const calls=[],reactions=[];
 const fetcher=async(_u,o)=>{calls.push(JSON.parse(o.body));return Response.json({status:'saved'})};
 const react=async(_key,e)=>reactions.push(e);
 const send=text=>processMessage({...options,msg:{...msg,message:{conversation:text}},fetcher},react);
 for(const text of ['Daily Orbs','Anyone playing DailyOrbs today?','Daily Orbs is hard','hearts lost'])assert.equal(await send(text),'ignored');
 assert.equal(calls.length,0);assert.equal(reactions.length,0);
 const share='DailyOrbs December 24 2026\nhttps://dailyorbs.com/2026-12-24?utm_source=share\n🟠🟠🧡🟢🔵🏆🟣';
 assert.equal(await send(share),'saved');assert.equal(calls.length,1);
 assert.equal(await send(share.replace('🟠🟠','🟠🟠🟠🟠')),'unreadable');
 assert.deepEqual(reactions,['✅','🌀']);
});

import {createDryRun,messageGroup} from './core.mjs';
test('production and test group route separately; other groups ignored',()=>{
  const testId='555@g.us';
  assert.equal(messageGroup(msg,groupId,testId),groupId);
  assert.equal(messageGroup({...msg,key:{...msg.key,remoteJid:testId}},groupId,testId),testId);
  assert.equal(messageGroup({...msg,key:{...msg.key,remoteJid:'999@g.us'}},groupId,testId),null);
});
test('test scores and aliases never call API; text, OCR, duplicates and conflicts simulate reactions',async()=>{
  const dryRun=createDryRun(),reactions=[];
  const fetcher=async()=>assert.fail('test mutation must not call API');
  const react=async(_key,e)=>reactions.push(e);
  const opts={...options,dryRun,fetcher};
  assert.equal(await processMessage({...opts,msg},react),'saved');
  assert.equal(await processMessage({...opts,msg},react),'duplicate');
  const conflict={...msg,message:{conversation:'Size It Up #137\nScore: 125/500'}};
  assert.equal(await processMessage({...opts,msg:conflict},react),'conflict');
  const image={...msg,key:{...msg.key,participant:'999@lid'},message:{imageMessage:{fileLength:1000,mimetype:'image/jpeg'}}};
  assert.equal(await processMessage({...opts,msg:image,readImage:async()=>msg.message.conversation},react),'saved');
  assert.equal(await processMessage({...opts,msg:{...msg,message:{conversation:'!register Test Alias'}}},react),'registered');
  assert.equal(await processMessage({...opts,msg:{...msg,message:{conversation:'Daily Orbs'}}},react),'ignored');
  assert.deepEqual(reactions,['✅','❌','❌','✅','✅']);
  assert.equal(await processMessage({...opts,dryRun:createDryRun(),msg},react),'saved');
});
test('test commands pass actual group ID and label official read-only data',async()=>{
  const replies=[];
  const fetcher=async(_url,opts)=>{
    const input=JSON.parse(opts.body);
    assert.equal(input.action,'command');assert.equal(input.groupId,groupId);
    return Response.json({status:'reply',text:'Estadísticas'});
  };
  const m={...msg,message:{conversation:'!stats'}};
  assert.equal(await processMessage({...options,dryRun:createDryRun(),msg:m,fetcher},async()=>assert.fail('unexpected reaction'),async(_key,t)=>replies.push(t)),'replied');
  assert.match(replies[0],/Modo prueba.*solo lectura/);
});

test('stats aliases dispatch exact game and image replies stay in originating group',async()=>{
 const png=Buffer.from([137,80,78,71,13,10,26,10,1,2,3]);
 const sent=[],payloads=[];
 const fetcher=async(_url,opts)=>{payloads.push(JSON.parse(opts.body));return Response.json({status:'reply',text:'fallback',image:{mimeType:'image/png',base64:png.toString('base64')}})};
 for(const cmd of ['!stats','!stats games','!stats Krill','!stats Size','!stats Map','!stats Orbs','!stats Krillion','!stats Size It Up','!stats MapTap','!stats Daily Orbs']){
  const m={...msg,message:{conversation:cmd}};
  assert.equal(await processMessage({...options,msg:m,fetcher,replyImage:async(key,im,caption)=>{sent.push([key,im,caption])}},async()=>assert.fail('no reaction'),async()=>assert.fail('no text')),'replied');
 }
 assert.deepEqual(payloads.map(x=>x.command),['stats','stats','stats krill','stats size','stats map','stats orbs','stats krill','stats size','stats map','stats orbs']);
 assert.equal(sent.length,10);assert.ok(sent.every(([k,b])=>k.remoteJid===groupId&&b.equals(png)));
 const m={...msg,message:{conversation:'!stats orbs'}};
 const replies=[];
 assert.equal(await processMessage({...options,msg:m,fetcher,replyImage:async()=>{throw Error('send failure')}},async()=>assert.fail('no reaction'),async(_k,t)=>replies.push(t)),'replied');
 assert.deepEqual(replies,['fallback']);
});

test('cope works in both groups without API calls, score writes, or registration',async()=>{
 const forbidden=async()=>assert.fail('unexpected API call or reaction');
 const replies=[];
 for(const [group,dryRun] of [[groupId,null],['555@g.us',createDryRun()]]){
  const m={...msg,key:{...msg.key,remoteJid:group},message:{conversation:'!COPE'}};
  assert.equal(await processMessage({...options,groupId:group,dryRun,msg:m,fetcher:forbidden},forbidden,async(key,text)=>replies.push([key,text])),'replied');
  assert.equal(await processMessage({...options,groupId:'999@g.us',msg:m,fetcher:forbidden},forbidden,forbidden),'ignored');
 }
 assert.equal(replies.length,2);
 assert.ok(replies.every(([key,text])=>key.remoteJid&&text.includes('Universidad de Copium')));
});

test('Orbs image with valid total caption still enriches matching per-color breakdown', async()=>{
 const caption='Daily Orbs December 24 2026\n7 orbs earned';
 const enriched=caption+'\nOrbs by color: 2,2,3,0';
 const input={...msg,message:{imageMessage:{fileLength:1000,mimetype:'image/jpeg',caption}}};
 let data;
 const fetcher=async(_u,o)=>{data=JSON.parse(o.body);return Response.json({status:'duplicate'})};
 assert.equal(await ingest({...options,msg:input,readImage:async()=>enriched,fetcher}),'duplicate');
 assert.equal(data.ocr,true);assert.equal(data.text,enriched);
 assert.equal(await ingest({...options,msg:input,readImage:async()=>enriched.replace('7 orbs','8 orbs'),fetcher}),'duplicate');
 assert.equal(data.ocr,false);assert.equal(data.text,caption);
 assert.equal(await ingest({...options,msg:input,readImage:async()=>{throw Error('unreadable')},fetcher}),'duplicate');
 assert.equal(data.text,caption);
});

test('leaderboard commands use images in both groups and preserve dry-run label',async()=>{
 const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
 const fetcher=async()=>Response.json({status:'reply',text:'fallback',image:{mimeType:'image/png',base64:png.toString('base64')}});
 for(const command of ['daily','monthly','yearly']){
  for(const dryRun of [null,createDryRun()]){
   const sent=[];const m={...msg,message:{conversation:'!'+command}};
   assert.equal(await processMessage({...options,msg:m,dryRun,fetcher,replyImage:async(key,bytes,caption)=>sent.push({key,bytes,caption})},async()=>assert.fail('unexpected reaction'),async()=>assert.fail('no text')),'replied');
   assert.equal(sent.length,1);assert.equal(sent[0].key.remoteJid,groupId);assert.ok(sent[0].bytes.equals(png));assert.equal(Boolean(sent[0].caption),Boolean(dryRun));
  }
 }
});
