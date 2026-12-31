import {after} from 'next/server.js';
import {shift} from '../../../../lib/games.js';
import {syncMaptapDay} from '../../../../lib/maptap-sync.js';
import {db,gatewayAuthorized,fail,body,HttpError,today} from '../../../../lib/server.js';
import {closingPeriod,validPreviewRequest} from '../../../../lib/report.js';
import {statsReplyForPlayer} from '../../../../lib/stats-reply.js';
import {validStatsPreview} from '../../../../lib/report.js';
import {leaderboardReply} from '../../../../lib/leaderboard-reply.js';
export const dynamic='force-dynamic';
export async function POST(request){
  try{
    if(!gatewayAuthorized(request))throw new HttpError(401,'No autorizado.');
    const input=await body(request);
    if(input?.action==='statsPreview'){
      const test=process.env.WHATSAPP_TEST_GROUP_ID,production=process.env.WHATSAPP_GROUP_ID;
      const date=today();
      if(!test||test===production||input.groupId!==test)throw new HttpError(403,'Grupo de prueba no autorizado.');
      if(!validStatsPreview(input.requestId,input.playerId,date))throw new HttpError(400,'Prueba no válida.');
      const client=db();
      const {data:player,error}=await client.from('players').select('public_id,name').eq('public_id',input.playerId).eq('published',true).maybeSingle();
      if(error)throw error;
      if(!player)throw new HttpError(404,'Jugador no encontrado.');
      return Response.json(await statsReplyForPlayer({client,player,date:shift(date,1),dataEnd:date}),{headers:{'Cache-Control':'no-store'}});
    }
    if(['preview','previewAck'].includes(input?.action)){
      const test=process.env.WHATSAPP_TEST_GROUP_ID, production=process.env.WHATSAPP_GROUP_ID;
      if(!test||test===production||input.groupId!==test)throw new HttpError(403,'Grupo de prueba no autorizado.');
      const date=today();
      if(!['daily','monthly','yearly'].includes(input.period)||!validPreviewRequest(input.requestId,date))throw new HttpError(400,'Prueba no válida.');
      if(input.action==='previewAck'){
        console.log('REPORT_PREVIEW_SENT '+input.requestId+' '+input.period);
        return Response.json({status:'sent'});
      }
      return Response.json(await leaderboardReply({command:input.period,client:db(),date,closing:true}),{headers:{'Cache-Control':'no-store'}});
    }
    if(!process.env.WHATSAPP_GROUP_ID||input?.groupId!==process.env.WHATSAPP_GROUP_ID)throw new HttpError(403,'Grupo no autorizado.');
    const client=db();
    if(input.action==='ack'){
      if(typeof input.claimId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.claimId))throw new HttpError(400,'Identificador no válido.');
      const {data,error}=await client.rpc('ack_daily_report',{p_claim:input.claimId});
      if(error)throw error;
      if(!data)throw new HttpError(404,'Reporte no encontrado.');
      const date=today();after(()=>syncMaptapDay(client,shift(date,-1),date));
      return Response.json({status:'sent'});
    }
    if(input.action!=='claim')throw new HttpError(400,'Acción no válida.');
    const {data,error}=await client.rpc('claim_daily_report');
    if(error)throw error;
    const claim=data?.[0];
    if(!claim)return Response.json({status:'pending'});
    const period=closingPeriod(claim.report_date);
    const report=await leaderboardReply({command:period,client,date:claim.report_date,closing:true});
    return Response.json({claimId:claim.claim_id,date:claim.report_date,period,text:report.text,...(report.image?{image:report.image}:{}),...(report.caption?{caption:report.caption}:{})});
  }catch(e){return fail(e)}
}
