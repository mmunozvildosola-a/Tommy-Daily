import {after} from 'next/server.js';
import {shift} from '../../../lib/games.js';
import {syncMaptapDay} from '../../../lib/maptap-sync.js';
import {parseRounds} from '../../../lib/rounds.js';
import {db,gatewayAuthorized,today,fail,anchors,body,storeScore,HttpError} from '../../../lib/server.js';
import {validateSubmission} from '../../../lib/submission.js';
import {publicAlias,whatsappSender} from '../../../lib/identity.js';
import {commands,commandReply} from '../../../lib/commands.js';
import {acceptedStatsCommands} from '../../../lib/stats-command.js';
import {isH2HCommand} from '../../../lib/h2h-command.js';
import {h2hReply} from '../../../lib/h2h-reply.js';
import {statsReply} from '../../../lib/stats-reply.js';
import {leaderboardReply} from '../../../lib/leaderboard-reply.js';
export async function POST(request){
  try{
    if(!gatewayAuthorized(request))throw new HttpError(401,'No autorizado.');
    const input=await body(request);
    const production=process.env.WHATSAPP_GROUP_ID;
    const testGroup=process.env.WHATSAPP_TEST_GROUP_ID;
    const isProduction=Boolean(production&&input?.groupId===production);
    const isTest=Boolean(testGroup&&testGroup!==production&&input?.groupId===testGroup);
    // Defense in depth: even a misconfigured gateway cannot submit test scores or aliases.
    if(!isProduction&&!(isTest&&input?.action==='command'))throw new HttpError(403,'Grupo no autorizado.');
    if(!whatsappSender(input.senderId)||(input.alternateSenderId!=null&&!whatsappSender(input.alternateSenderId)))throw new HttpError(400,'Remitente no válido.');
    if(input.action==='command'){
      if(!commands.includes(input.command)&&!acceptedStatsCommands.includes(input.command)&&!isH2HCommand(input.command))throw new HttpError(400,'Comando no válido.');
      const client=['help','web','cope'].includes(input.command)?null:db();
      const opts={command:input.command,client,date:today(),senderId:input.senderId,alternateSenderId:input.alternateSenderId,groupId:input.groupId};
      if(isH2HCommand(input.command))return Response.json(await h2hReply(opts),{headers:{'Cache-Control':'no-store'}});
      if(acceptedStatsCommands.includes(input.command))return Response.json(await statsReply(opts),{headers:{'Cache-Control':'no-store'}});
      if(['daily','monthly','yearly'].includes(input.command))return Response.json(await leaderboardReply(opts),{headers:{'Cache-Control':'no-store'}});
      const text=await commandReply(opts);
      return Response.json({status:'reply',text});
    }
    if(input.action!=null&&!['register','score'].includes(input.action))throw new HttpError(400,'Acción no válida.');
    const rename=input.action==='register';
    const name=publicAlias(rename?input.name:input.displayName);
    if(rename&&!name)throw new HttpError(400,'Alias no válido. Evita teléfonos, correos y enlaces.');
    // Never create users for unrelated messages or invalid results.
    const parsed=rename?null:validateSubmission(input.text,today(),{anchors:anchors(),ocr:input.ocr===true});
    if(parsed?.error)throw new HttpError(400,parsed.error);
    const client=db();
    const {data:player,error}=await client.rpc('resolve_whatsapp_player',{
      p_sender:input.senderId,p_alt:input.alternateSenderId??null,p_name:name,p_rename:rename,
      p_allow_create:rename||process.env.WHATSAPP_AUTO_REGISTER==='true'
    });
    if(error)throw error;
    if(!player)throw new HttpError(403,'Jugador no habilitado.');
    if(rename)return Response.json({status:'registered'});
    const status=await storeScore(client,player,parsed.score,'whatsapp',parseRounds(input.text,parsed.score,{ocr:input.ocr===true}));
    if(parsed.score.game==='maptap'&&status!=='conflict'){const date=today();after(async()=>{await syncMaptapDay(client,shift(date,-1),date);if(parsed.score.date<date&&parsed.score.date!==shift(date,-1))await syncMaptapDay(client,parsed.score.date,date);});}
    return Response.json({status,score:parsed.score},{status:status==='conflict'?409:200});
  }catch(e){return fail(e)}
}
