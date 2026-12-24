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
