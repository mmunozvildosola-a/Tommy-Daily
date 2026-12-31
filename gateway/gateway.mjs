import makeWASocket,{DisconnectReason,useMultiFileAuthState,downloadMediaMessage} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import {createWorker} from 'tesseract.js';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {mkdir,access,writeFile} from 'node:fs/promises';
import {processMessage,groupJid,selectMessage,MAX_IMAGE,createDryRun,messageGroup} from './core.mjs';
import {reportTick,sendClosingPreviews,validPreviewRequest,sendStatsPreview,validStatsPreview} from '../lib/report.js';
import {defaults,dayAt} from '../lib/games.js';
import {enrichOrbsOCR,recoverOrbsOCR} from './orbs-image.mjs';
import {validateSubmission} from '../lib/submission.js';
import {nativeImageOCR} from './native-ocr.mjs';
import {parseRounds} from '../lib/rounds.js';
const discover=process.argv.includes('--discover'),identify=process.argv.includes('--identify');
const groupId=process.env.WHATSAPP_GROUP_ID||'';
const testGroupId=process.env.WHATSAPP_TEST_GROUP_ID||'';
if(testGroupId&&(!groupJid(testGroupId)||testGroupId===groupId))throw Error('WHATSAPP_TEST_GROUP_ID must be a different valid group.');
const testRun=createDryRun();
const baseUrl=process.env.TOMMY_BASE_URL||'https://tommy-daily.vercel.app';
const token=process.env.GATEWAY_TOKEN||'';
const authDir=resolve(process.env.WHATSAPP_AUTH_DIR||'.wa-auth');
const reports=process.env.ENABLE_REPORTS==='true';
if(!discover&&!groupJid(groupId))throw Error('Set WHATSAPP_GROUP_ID to the exact test group identifier.');
if(!discover&&!identify&&(!/^https:\/\//.test(baseUrl)||token.length<32))throw Error('Set HTTPS TOMMY_BASE_URL and GATEWAY_TOKEN (at least 32 characters).');
const anchors=Object.fromEntries(Object.entries(defaults).map(([g,v])=>[g,{date:process.env[g.toUpperCase()+'_ANCHOR_DATE']||v.date,number:Number(process.env[g.toUpperCase()+'_ANCHOR_NUMBER']||v.number)}]));
// Session files contain sensitive authentication material. Keep them private.
await mkdir(authDir,{recursive:true,mode:0o700});
const {state,saveCreds}=await useMultiFileAuthState(authDir);
const logger=pino({level:'silent'});
let active,connected=false,stopping=false,working=false,reportBusy=false,worker,workerIdleTimer,queue=[],timer,reconnect,attempts=0;
// Optional one-shot deployment rehearsal. Only new marker files in the persistent
// session volume are touched; no WhatsApp authentication files are read or changed.
const previewRequest=process.env.REPORT_PREVIEW_REQUEST||'';
const previewSelection=process.env.REPORT_PREVIEW_PERIODS?.trim();
const selectedPreviewPeriods=previewSelection?previewSelection.split(',').map(p=>p.trim()):undefined;
let previewBusy=false;
async function rehearseClosings(){
  if(previewBusy||!validPreviewRequest(previewRequest,dayAt())||!testGroupId||testGroupId===groupId)return;
  previewBusy=true;
  const marker=period=>resolve(authDir,'.report-preview-'+previewRequest+'-'+period);
  try{
    const sent=await sendClosingPreviews({
      baseUrl,token,productionGroup:groupId,testGroup:testGroupId,requestId:previewRequest,periods:selectedPreviewPeriods,
      alreadyAttempted:async period=>{try{await access(marker(period));return true}catch(e){if(e.code==='ENOENT')return false;throw e}},
      reserve:async period=>{try{await writeFile(marker(period),'attempted',{flag:'wx',mode:0o600});return true}catch(e){if(e.code==='EEXIST')return false;throw e}},
      sendImage:async(id,image,caption)=>{if(!connected||id!==testGroupId)throw Error('Disconnected');await active.sendMessage(id,{image,mimetype:'image/png',caption});},
      sendText:async(id,text)=>{if(!connected||id!==testGroupId)throw Error('Disconnected');await active.sendMessage(id,{text});},
      fetcher:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(15000)})
    });
    if(sent.length)console.log('Closing report previews sent:',sent.join(', '));
  }catch{console.error('Closing report preview interrupted. Check test group before retrying.');}
  finally{previewBusy=false;}
}
// A separate request allows a stats rehearsal without re-triggering closing reports.
const statsPreviewRequest=process.env.STATS_PREVIEW_REQUEST||'';
const statsPreviewPlayer=process.env.STATS_PREVIEW_PLAYER_ID||'';
let statsPreviewBusy=false;
async function rehearseStats(){
  if(statsPreviewBusy||!validStatsPreview(statsPreviewRequest,statsPreviewPlayer,dayAt())||!testGroupId||testGroupId===groupId)return;
  statsPreviewBusy=true;
  const marker=resolve(authDir,'.stats-preview-'+statsPreviewRequest);
  try{
    const sent=await sendStatsPreview({
      baseUrl,token,productionGroup:groupId,testGroup:testGroupId,requestId:statsPreviewRequest,playerId:statsPreviewPlayer,
      alreadyAttempted:async()=>{try{await access(marker);return true}catch(e){if(e.code==='ENOENT')return false;throw e}},
      reserve:async()=>{try{await writeFile(marker,'attempted',{flag:'wx',mode:0o600});return true}catch(e){if(e.code==='EEXIST')return false;throw e}},
      sendImage:async(id,image,caption)=>{if(!connected||id!==testGroupId)throw Error('Disconnected');await active.sendMessage(id,{image,mimetype:'image/png',caption});},
      fetcher:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(20000)})
    });
    if(sent)console.log('Stats preview sent to test group.');
  }catch{console.error('Stats preview interrupted. Check test group before retrying.');}
  finally{statsPreviewBusy=false;}
}
function releaseIdleWorker(){
  clearTimeout(workerIdleTimer);
  if(!worker||stopping)return;
  workerIdleTimer=setTimeout(async()=>{
    const idle=worker;worker=undefined;
    if(idle)await idle.terminate().catch(()=>{});
  },120000);
  workerIdleTimer.unref?.();
}
async function imageText(msg){
  clearTimeout(workerIdleTimer);
  try{
    const bytes=await downloadMediaMessage(msg,'buffer',{}, {logger});
    if(!Buffer.isBuffer(bytes)||bytes.length>MAX_IMAGE) return '';
    const validate=value=>validateSubmission(value,dayAt(),{anchors,ocr:true});
    const native=await nativeImageOCR(bytes);
    const first=validate(native.text);
    const hasColors=(value,result)=>!result.error&&result.score.game==='orbs'&&!!parseRounds(value,result.score,{ocr:true});
    const log=(engine,result,value)=>console.log('Image OCR:',engine,result.error?'unreadable':result.score.game,hasColors(value,result)?'colors-verified':'no-colors');
    if(!first.error&&(first.score.game!=='orbs'||hasColors(native.text,first))){
      log('native',first,native.text);return native.text;
    }
    try{
      if(!worker)worker=await createWorker('eng',1,{langPath:fileURLToPath(new URL('./node_modules/@tesseract.js-data/eng/4.0.0_best_int',import.meta.url)),cacheMethod:'none',gzip:true});
      const {data}=await worker.recognize(bytes,{}, {text:true,imageColor:true});
      const enriched=enrichOrbsOCR(data.text,data.imageColor);
      let candidate=enriched;
      if(validate(candidate).error)candidate=await recoverOrbsOCR(data.text,data.imageColor,async rectangle=>{
        const {data:part}=await worker.recognize(bytes,{rectangle},{text:true});return part.text;
      });
      const second=validate(candidate);
      if(!second.error&&(first.error||(hasColors(candidate,second)&&first.score.game===second.score.game&&first.score.date===second.score.date&&first.score.score===second.score.score))){
        log('wasm',second,candidate);return candidate;
      }
      if(!first.error){log('native',first,native.text);return native.text;}
      log(native.available?'both':'wasm',second,candidate);
      return candidate||native.text;
    }catch{
      log('native-only',first,native.text);return native.text;
    }
  }finally{releaseIdleWorker();}
}
async function drain(){
  if(working)return;working=true;
  try{
    while(queue.length&&!stopping){
      const msg=queue.shift();
      const destination=messageGroup(msg,groupId,testGroupId);
      if(!destination)continue;
      const dryRun=destination===testGroupId?testRun:null;
      try{
        const replyImage=async(key,image,caption)=>{if(!connected||key.remoteJid!==destination)throw Error('Disconnected');await active.sendMessage(destination,{image,mimetype:'image/png',...(caption?{caption}:{})},{quoted:msg});console.log('Command image: sent');};
        const result=await processMessage({msg,groupId:destination,baseUrl,token,readImage:imageText,anchors,dryRun,replyImage},
          async(key,emoji)=>{if(!connected||key.remoteJid!==destination)throw Error('Disconnected');await active.sendMessage(destination,{react:{text:emoji,key}});},
          async(key,text)=>{if(!connected||key.remoteJid!==destination)throw Error('Disconnected');await active.sendMessage(destination,{text},{quoted:msg});});
        if(dryRun&&result!=='ignored')console.log('Test group (no database writes):',result);
        else if(result==='replied')console.log('Command: replied');
        else if(result==='registered')console.log('Player: alias updated');
        else if(result==='invalid-alias')console.log('Player: invalid alias');
        else if(result!=='ignored')console.log('Score:',result);
      }
      catch{console.error('Score processing failed; resend the score if necessary.');}
    }
  }finally{working=false;}
}
async function connect(){
  const socket=makeWASocket({auth:state,logger,markOnlineOnConnect:false,syncFullHistory:false,shouldSyncHistoryMessage:()=>false});
  active=socket;
  socket.ev.on('creds.update',saveCreds);
  socket.ev.on('connection.update',async ({connection,qr,lastDisconnect})=>{
    if(active!==socket||stopping)return;
    if(qr){console.log('Scan ONLY with the dedicated WhatsApp SIM, in Linked devices. Never share this QR.');qrcode.generate(qr,{small:true});}
    if(connection==='open'){
      connected=true;attempts=0;
      console.log('WhatsApp connected.');
      if(discover){
        try{const groups=await socket.groupFetchAllParticipating();console.log('Groups (private, local console only):');for(const g of Object.values(groups))console.log(g.subject,'|',g.id);}
        catch{console.error('Unable to list groups.');}
        // Discovery is read-only and exits after showing the list.
        await stop();
      }else if(identify)console.log('Identification mode. Send a message to the selected test group. Sender IDs are output locally only.');
      else{console.log('Listening to production group. Automatic reports:',reports?'ON':'OFF');if(testGroupId)console.log('Listening to test group. Dry run: ON. Database writes: OFF.');void rehearseClosings();void rehearseStats();}
    }
    if(connection==='close'){
      connected=false;
      const code=lastDisconnect?.error?.output?.statusCode;
      if(code===DisconnectReason.loggedOut||code===DisconnectReason.connectionReplaced||code===DisconnectReason.badSession){console.error('Session ended or replaced. Review Linked devices before reconnecting.');await stop();return;}
      if(stopping)return;
      reconnect=setTimeout(()=>connect().catch(()=>stop()),Math.min(60000,1000*2**Math.min(attempts++,6)));
    }
  });
  socket.ev.on('messages.upsert',({type,messages})=>{
    if(active!==socket||!connected||stopping||discover||type!=='notify')return;
    for(const msg of messages){
      const destination=messageGroup(msg,groupId,identify?'':testGroupId);
      const selected=destination?selectMessage(msg,destination):null;
      if(!selected)continue;
      if(identify){console.log('Sender ID (private, local only):',selected.sender);continue;}
      if(queue.length<100)queue.push(msg);
    }
    if(!identify)void drain();
  });
}
async function stop(){
  if(stopping)return;stopping=true;connected=false;clearTimeout(reconnect);clearInterval(timer);clearTimeout(workerIdleTimer);
  queue=[];if(active)active.end(undefined);
  if(worker)await worker.terminate().catch(()=>{});
  process.exit(0);
}
process.once('SIGINT',stop);process.once('SIGTERM',stop);
if(!discover&&!identify&&reports)timer=setInterval(async ()=>{
  if(!connected||reportBusy||stopping)return;
  reportBusy=true;
  try{const result=await reportTick({baseUrl,token,groupId,sendText:async(id,text)=>{if(!connected||id!==groupId)throw Error('Disconnected');await active.sendMessage(id,{text});},sendImage:async(id,image,caption)=>{if(!connected||id!==groupId)throw Error('Disconnected');await active.sendMessage(id,{image,mimetype:'image/png',...(caption?{caption}:{})});},fetcher:(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(10000)})});if(result==='sent')console.log('Closing report sent.');}
  catch{console.error('Report failed. Check report state before retrying manually.');}
  finally{reportBusy=false;}
},1000);
await connect();
