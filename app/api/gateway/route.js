import {db,gatewayAuthorized,today,fail,anchors,body,storeScore,HttpError} from '../../../lib/server.js';
import {validateSubmission} from '../../../lib/submission.js';
export async function POST(request){
  try{
    if(!gatewayAuthorized(request)) throw new HttpError(401,'No autorizado.');
    const input=await body(request);
    if(!process.env.WHATSAPP_GROUP_ID||input.groupId!==process.env.WHATSAPP_GROUP_ID) throw new HttpError(403,'Grupo no autorizado.');
    if(typeof input.senderId!=='string'||input.senderId.length>150) throw new HttpError(400,'Remitente no válido.');
    const client=db();
    const {data:player,error}=await client.from('players').select('id').eq('whatsapp_id',input.senderId).maybeSingle();
    if(error) throw error;
    if(!player) throw new HttpError(403,'Jugador no habilitado.');
    const parsed=validateSubmission(input.text,today(),{anchors:anchors(),ocr:input.ocr===true});
    if(parsed.error) throw new HttpError(400,parsed.error);
    const status=await storeScore(client,player.id,parsed.score,'whatsapp');
    return Response.json({status,score:parsed.score},{status:status==='conflict'?409:200});
  }catch(e){return fail(e)}
}
