import {games,dayAt} from './games.js';
export function santiagoClock(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const n=k=>Number(parts.find(x=>x.type===k).value);
  return n('hour')*3600+n('minute')*60+n('second');
}
export function inReportWindow(now=new Date()){
  const seconds=santiagoClock(now);
  return seconds>=23*3600+57*60&&seconds<=23*3600+59*60+30;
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
  if(!inReportWindow(now())||dayAt(now())!==report.date)return 'expired';
  const image=decodeReportImage(report.image);
  if(image&&sendImage)await sendImage(groupId,image);
  else await sendText(groupId,report.text);
  await post({action:'ack',claimId:report.claimId});
  return 'sent';
}
