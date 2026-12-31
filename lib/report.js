import {games,dayAt,shift,validDate} from './games.js';
export function santiagoClock(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const n=k=>Number(parts.find(x=>x.type===k).value);
  return n('hour')*3600+n('minute')*60+n('second');
}
export function inReportWindow(now=new Date()){
  const seconds=santiagoClock(now);
  return seconds>=23*3600+57*60&&seconds<=23*3600+59*60+30;
}
// Calendar precedence: year end overrides month end; month end overrides daily.
export function closingPeriod(date){
  if(!validDate(date))throw Error('Invalid report date');
  if(date.endsWith('-12-31'))return 'yearly';
  return shift(date,1).endsWith('-01')?'monthly':'daily';
}
export function closingCelebration(date,period,rows){
  if(period==='daily')return '';
  const winners=rows.filter(r=>r.rank===1).map(r=>String(r.name).replace(/[\r\n*_~`]/g,' ').trim());
  const month=new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  const label=period==='yearly'?'el año '+date.slice(0,4):'la liga de '+month.charAt(0).toUpperCase()+month.slice(1);
  if(!winners.length)return '🏆 Cierre '+(period==='yearly'?'anual':'mensual')+' · Sin resultados.';
  const names=new Intl.ListFormat('es-CL',{style:'long',type:'conjunction'}).format(winners);
  const caption='🏆 ¡'+names+' '+(winners.length===1?'ganó':'ganaron')+' '+label+'! 🎉';
  // The full winners remain in the leaderboard if a very large tie exceeds caption limits.
  return caption.length<=950?caption:'🏆 ¡'+winners.length+' campeones comparten el primer lugar! 🎉';
}
export function overallReportLines(rows,topOnly=false){
  const leaders=topOnly?rows.filter(r=>r.rank<=3):rows;
  return ['', '*🏆 Clasificación general*', ...(leaders.length?leaders.map(r=>{
    const alias=r.name.replace(/[\r\n*_~`]/g,' ').trim();
    return (['','🥇','🥈','🥉'][r.rank]||r.rank+'.')+' '+alias+' — '+Number(r.total).toLocaleString('es-CL')+' pts liga'+(r.monthly?' · Mes #'+r.monthly.rank+' ('+(r.monthly.delta===null?'Nuevo':r.monthly.delta>0?'↑'+r.monthly.delta:r.monthly.delta<0?'↓'+Math.abs(r.monthly.delta):'—')+')':'');
  }):['Sin resultados.'])];
}
export function formatReport(date,tables){
  const dateLabel=new Intl.DateTimeFormat('es-CL',{dateStyle:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  const lines=['🏆 *Daily Bois*','Resultados del '+dateLabel];
  for(const [game,info] of Object.entries(games)){
    lines.push('', '*'+info.name+'*');
    // Competition ranking: all players tied at third place are included.
    const leaders=(tables[game]||[]).filter(r=>r.rank<=3);
    if(!leaders.length)lines.push('Sin resultados.');
    for(const r of leaders){
      const alias=r.name.replace(/[\r\n*_~`]/g,' ').trim();
      const unit=game==='orbs'?' orbs':game==='magnitudle'?'/500':' pts';
      lines.push((['','🥇','🥈','🥉'][r.rank]||r.rank+'.')+' '+alias+' — '+Number(r.total).toLocaleString('es-CL')+unit);
    }
  }
  if(tables.overall)lines.push(...overallReportLines(tables.overall,true));
  return lines.join('\n');
}
// Shared bounded PNG envelope for commands and scheduled reports; no image dependencies here.
export function decodeReportImage(image){
  if(image?.mimeType!=='image/png'||typeof image.base64!=='string'||image.base64.length>2800000||!/^[A-Za-z0-9+/]+={0,2}$/.test(image.base64))return null;
  const bytes=Buffer.from(image.base64,'base64');
  return bytes.length<=2*1024*1024&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?bytes:null;
}
const previewPeriods=['daily','monthly','yearly'];
// One-day, explicitly triggered rehearsal: no official claim/ack and test group only.
export function validPreviewRequest(id,date){return typeof id==='string'&&/^\d{4}-\d{2}-\d{2}-[a-f0-9]{12}$/.test(id)&&id.slice(0,10)===date;}
export async function sendClosingPreviews({baseUrl,token,productionGroup,testGroup,requestId,periods=previewPeriods,alreadyAttempted,reserve,sendImage,sendText,fetcher=fetch,now=()=>new Date()}){
  if(!/^\d+(?:-\d+)?@g\.us$/.test(testGroup||'')||testGroup===productionGroup||!validPreviewRequest(requestId,dayAt(now())))return [];
  // A malformed explicit selection must not fall back to sending all reports.
  if(!Array.isArray(periods)||!periods.length||periods.some(p=>!previewPeriods.includes(p)))return [];
  const post=async(action,period)=>{
    const response=await fetcher(baseUrl.replace(/\/$/,'')+'/api/gateway/report',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({groupId:testGroup,action,period,requestId})});
    if(!response.ok)throw Error('Preview API: '+response.status);
    return response.json();
  };
  const sent=[];
  for(const period of previewPeriods.filter(p=>periods.includes(p))){
    if(!validPreviewRequest(requestId,dayAt(now())))break;
    if(await alreadyAttempted(period))continue;
    const reply=await post('preview',period);
    if(reply.status!=='reply'||typeof reply.text!=='string')throw Error('Invalid preview');
    // Mark before the send to avoid duplicate deliveries if the connection drops.
    if(!await reserve(period))continue;
    const label='🧪 *PRUEBA · Cierre '+{daily:'diario',monthly:'mensual',yearly:'anual'}[period]+'*';
    const image=decodeReportImage(reply.image);
    if(image&&sendImage)await sendImage(testGroup,image,label+(reply.caption?'\n\n'+reply.caption:''));
    else await sendText(testGroup,label+'\n\n'+reply.text);
    sent.push(period);
    try{await post('previewAck',period);}catch{console.error('Preview receipt unavailable.');}
  }
  return sent;
}
// One-shot, tomorrow-as-of-today stats preview, strictly test-group only.
export function validStatsPreview(requestId,playerId,date){
  return validPreviewRequest(requestId,date)&&typeof playerId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(playerId);
}
export async function sendStatsPreview({baseUrl,token,productionGroup,testGroup,requestId,playerId,alreadyAttempted,reserve,sendImage,fetcher=fetch,now=()=>new Date()}){
  const date=dayAt(now());
  if(!/^\d+(?:-\d+)?@g\.us$/.test(testGroup||'')||testGroup===productionGroup||!validStatsPreview(requestId,playerId,date))return false;
  if(await alreadyAttempted())return false;
  const response=await fetcher(baseUrl.replace(/\/$/,'')+'/api/gateway/report',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({groupId:testGroup,action:'statsPreview',requestId,playerId})});
  if(!response.ok)throw Error('Stats preview API: '+response.status);
  const reply=await response.json(),image=decodeReportImage(reply.image);
  if(reply.status!=='reply'||!image)throw Error('Stats preview image unavailable');
  if(!validStatsPreview(requestId,playerId,dayAt(now()))||!await reserve())return false;
  await sendImage(testGroup,image,'🧪 *PRUEBA · !stats de '+shift(date,1)+'*\nResultados registrados hasta '+date+'. Podios provisionales.');
  return true;
}
// Transport-neutral worker. No WhatsApp credentials or dependency are required for tests.
// Caller must provide a persistent running transport with sendText(groupId, text).
export async function reportTick({baseUrl,token,groupId,sendText,sendImage,fetcher=fetch,now=()=>new Date()}){
  // Prepare the persisted random schedule in advance, then poll every second during the window.
  const current=now(), seconds=santiagoClock(current);
  if(seconds<23*3600+56*60||seconds>23*3600+59*60+30)return 'outside';
  const post=async payload=>{
    const response=await fetcher(baseUrl.replace(/\/$/,'')+'/api/gateway/report',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({groupId,...payload})});
    if(!response.ok)throw Error('Report API: '+response.status);
    return response.json();
  };
  const report=await post({action:'claim'});
  if(!report.claimId)return 'pending';
  const sendTime=now();
  if(!inReportWindow(sendTime)||dayAt(sendTime)!==report.date)return 'expired';
  if(closingPeriod(report.date)!=='daily'&&santiagoClock(sendTime)<23*3600+59*60)return 'expired';
  const image=decodeReportImage(report.image);
  if(image&&sendImage){
    if(typeof report.caption==='string'&&report.caption)await sendImage(groupId,image,report.caption);
    else await sendImage(groupId,image);
  }
  else await sendText(groupId,report.text);
  await post({action:'ack',claimId:report.claimId});
  return 'sent';
}
