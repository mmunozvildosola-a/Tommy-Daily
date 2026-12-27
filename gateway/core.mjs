import {validateSubmission} from '../lib/submission.js';
import {parseRounds} from '../lib/rounds.js';
import {dayAt,defaults} from '../lib/games.js';
import {registrationCommand,publicAlias} from '../lib/identity.js';
import {parseStatsCommand} from '../lib/stats-command.js';
import {copeForGroup} from '../lib/cope.js';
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
  const alternateSenderId=candidates.find(x=>x!==sender)||null;
  const displayName=publicAlias(msg.pushName);
  const m=msg.message;
  if(m.conversation||m.extendedTextMessage?.text)return {sender,alternateSenderId,displayName,text:m.conversation||m.extendedTextMessage.text,image:false};
  if(m.imageMessage){
    const length=Number(m.imageMessage.fileLength);
    if(!Number.isSafeInteger(length)||length<1||length>MAX_IMAGE)return null;
    if(!/^image\/(jpeg|png|webp)$/.test(m.imageMessage.mimetype||''))return null;
    return {sender,alternateSenderId,displayName,text:m.imageMessage.caption||'',image:true};
  }
  return null;
}
// Do not react to everyday chat or arbitrary photographs. A plausible result marker
// is enough to mark a malformed share or OCR result for another attempt.
export function looksLikeScore(value){
  return typeof value==='string'&&(/(?:\b\d+\s+orbs?\s+earned\b|\bkrillion\s*#|\bmaptap\.gg\b|\bsize\s+it\s+up\s*#|magnitudle\.com\/size-it-up)/i.test(value)||(/\bdaily\s*orbs\b/i.test(value)&&(/dailyorbs\.com\/\d{4}-\d{2}-\d{2}/i.test(value)||/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?[,]?\s+\d{4}\b/i.test(value)&&/[🟠🟢🔵🟣🧡💚💙💜🏆]/u.test(value))));
}
export function reactionFor(status){
  if(status==='saved'||status==='registered')return '✅';
  if(['unreadable','failed','unknown'].includes(status))return '🌀';
  if(['duplicate','conflict','unmapped','invalid-alias','denied'].includes(status))return '❌';
  return null;
}
async function apiResult(response,register=false){
  if(response.status===403)return 'unmapped';
  if(response.status===409)return 'conflict';
  if([400,401,404,422].includes(response.status))return 'denied';
  if(!response.ok)return 'failed';
  try{
    const data=await response.json();
    return (register?['registered']:['saved','duplicate','conflict']).includes(data.status)?data.status:'unknown';
  }catch{return 'failed'}
}
// Ephemeral test results: no network or database calls. Bounded to avoid memory growth.
export function createDryRun(){
  const scores=new Map();
  return {
    score(sender,score){
      const key=JSON.stringify([sender,score.game,score.date]);
      if(scores.has(key))return scores.get(key)===score.score?'duplicate':'conflict';
      if(scores.size>=2000)scores.delete(scores.keys().next().value);
      scores.set(key,score.score);
      return 'saved';
    }
  };
}
export function messageGroup(msg,production,test=''){
  const group=msg?.key?.remoteJid;
  return groupJid(production)&&group===production?production:
    groupJid(test)&&test!==production&&group===test?test:null;
}
export async function ingest({msg,groupId,baseUrl,token,readImage,fetcher=fetch,anchors=defaults,now=()=>new Date(),dryRun=null}){
  const selected=selectMessage(msg,groupId);
  if(!selected)return 'ignored';
  let value=selected.text;
  const command=!selected.image?registrationCommand(value):null;
  if(command&&!command.name)return 'invalid-alias';
  const ids={groupId,senderId:selected.sender,alternateSenderId:selected.alternateSenderId};
  const send=async(payload)=>fetcher(baseUrl.replace(/\/$/,'')+'/api/gateway',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({...ids,...payload}),signal:AbortSignal.timeout(15000)});
  if(command){
    if(dryRun)return 'registered';
    try{return await apiResult(await send({action:'register',name:command.name}),true)}catch{return 'failed'}
  }
  let ocr=false;
  const captionCandidate=looksLikeScore(value);
  if(selected.image){
    const caption=validateSubmission(value,dayAt(now()),{anchors});
    if(caption.error){
      try{value=await readImage(msg);ocr=true;}catch{return captionCandidate?'unreadable':'ignored'}
    }else if(caption.score.game==='orbs'&&!parseRounds(value,caption.score)){
      // A valid text caption used to suppress OCR entirely, losing color breakdowns.
      // Keep the accepted caption if an image cannot independently verify the same day and total.
      try{
        const candidate=await readImage(msg),image=validateSubmission(candidate,dayAt(now()),{anchors,ocr:true});
        if(!image.error&&image.score.game==='orbs'&&image.score.date===caption.score.date&&image.score.score===caption.score.score&&parseRounds(candidate,image.score,{ocr:true})){
          value=candidate;ocr=true;
        }
      }catch{}
    }
  }
  const parsed=validateSubmission(value,dayAt(now()),{anchors,ocr});
  if(parsed.error){
    if(!captionCandidate&&!looksLikeScore(value)&&!(ocr&&/\bdaily\s*orbs\b/i.test(value)&&/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?[,]?\s+\d{4}\b/i.test(value)))return 'ignored';
    return parsed.error.includes('30 días')?'denied':'unreadable';
  }
  if(dryRun)return dryRun.score(selected.sender,parsed.score);
  try{return await apiResult(await send({action:'score',text:value,ocr,displayName:selected.displayName}))}catch{return 'failed'}
}
// A failed reaction must never rerun or undo a saved score.
export function queryCommand(value){
  const stats=parseStatsCommand(value);if(stats)return stats;
  const match=typeof value==='string'&&value.trim().match(/^!(help|daily|monthly|yearly|records|web|cope)$/i);
  return match?match[1].toLowerCase():null;
}
export async function processMessage(options,react,reply){
  const selected=selectMessage(options.msg,options.groupId);
  const query=selected&&!selected.image?queryCommand(selected.text):null;
  let result;
  if(query==='cope'){
    try{await reply(options.msg.key,copeForGroup(options.groupId));result='replied';}catch{result='failed';}
  }else if(query){
    try{
      const response=await (options.fetcher||fetch)(options.baseUrl.replace(/\/$/,'')+'/api/gateway',{method:'POST',headers:{Authorization:'Bearer '+options.token,'Content-Type':'application/json'},body:JSON.stringify({action:'command',command:query,groupId:options.groupId,senderId:selected.sender,alternateSenderId:selected.alternateSenderId}),signal:AbortSignal.timeout(15000)});
      if(response.ok){
        const data=await response.json();
        if(data.status!=='reply'||typeof data.text!=='string'||!data.text.trim()||data.text.length>25000)result='failed';
        else{
          const label=options.dryRun?'🧪 *Modo prueba — datos oficiales (solo lectura).*':'';
          let image=null;
          if(query.startsWith('stats')&&data.image?.mimeType==='image/png'&&typeof data.image.base64==='string'&&data.image.base64.length<=2800000&&/^[A-Za-z0-9+/]+={0,2}$/.test(data.image.base64)){
            const bytes=Buffer.from(data.image.base64,'base64');
            if(bytes.length<=2*1024*1024&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))image=bytes;
          }
          if(image&&options.replyImage){
            try{await options.replyImage(options.msg.key,image,label);result='replied';}
            catch{await reply(options.msg.key,(label?label+'\n\n':'')+data.text);result='replied';}
          }else{await reply(options.msg.key,(label?label+'\n\n':'')+data.text);result='replied';}
        }
      }else result=await apiResult(response);
    }catch{result='failed'}
  }else result=await ingest(options);
  const emoji=reactionFor(result);
  if(emoji)try{await react(options.msg.key,emoji)}catch{/* connection failure; score remains committed */}
  return result;
}
