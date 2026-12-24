import {validateSubmission} from '../lib/submission.js';
import {dayAt,defaults} from '../lib/games.js';
export const MAX_IMAGE=8*1024*1024;
export function groupJid(s){return typeof s==='string'&&/^\d+(?:-\d+)?@g\.us$/.test(s)}
export function senderJid(s){
  if(typeof s!=='string')return null;
  const m=s.match(/^(\d+)(?::\d+)?@(s\.whatsapp\.net|lid)$/);
  return m?m[1]+'@'+m[2]:null;
}
export function selectMessage(msg,groupId){
  if(!groupJid(groupId)||msg?.key?.remoteJid!==groupId||msg.key.fromMe||!msg.message)return null;
  // Never process view-once, quoted, disappearing-message wrappers or history.
  const candidates=[senderJid(msg.key.participant),senderJid(msg.key.participantAlt)].filter(Boolean);
  const sender=candidates.find(x=>x.endsWith('@s.whatsapp.net'))||candidates[0];
  if(!sender)return null;
  const m=msg.message;
  if(m.conversation||m.extendedTextMessage?.text)return {sender,text:m.conversation||m.extendedTextMessage.text,image:false};
  if(m.imageMessage){
    const length=Number(m.imageMessage.fileLength);
    if(!Number.isSafeInteger(length)||length<1||length>MAX_IMAGE)return null;
    if(!/^image\/(jpeg|png|webp)$/.test(m.imageMessage.mimetype||''))return null;
    return {sender,text:m.imageMessage.caption||'',image:true};
  }
  return null;
}
export async function ingest({msg,groupId,baseUrl,token,readImage,fetcher=fetch,anchors=defaults,now=()=>new Date()}){
  const selected=selectMessage(msg,groupId);
  if(!selected)return 'ignored';
  let value=selected.text;
  // Prefer recognized text if the message caption is already a valid score.
  let ocr=false;
  if(selected.image&&validateSubmission(value,dayAt(now()),{anchors}).error){
    value=await readImage(msg);
    ocr=true;
  }
  if(validateSubmission(value,dayAt(now()),{anchors,ocr}).error)return 'ignored';
  const response=await fetcher(baseUrl.replace(/\/$/,'')+'/api/gateway',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({groupId,senderId:selected.sender,text:value,ocr}),signal:AbortSignal.timeout(15000)});
  if(response.status===403)return 'unmapped';
  if(response.status===409)return 'conflict';
  if(!response.ok)throw Error('Gateway HTTP '+response.status);
  const data=await response.json();
  return ['saved','duplicate','conflict'].includes(data.status)?data.status:'unknown';
}
