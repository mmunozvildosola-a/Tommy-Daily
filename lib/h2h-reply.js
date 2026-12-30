import {findStatsPlayer} from './commands.js';
import {h2hTarget} from './h2h-command.js';
import {duelReport,matchingPlayers,formatDuel} from './h2h-data.js';
import {renderH2HImage} from './h2h-image.js';
import {decodeReportImage} from './report.js';

export async function h2hReply({command,client,date,senderId,alternateSenderId,renderer=renderH2HImage}){
  const reply=text=>({status:'reply',text});
  const name=h2hTarget(command);
  if(!name)return reply('Usa !h2h Nombre para comparar tus resultados con otro jugador.');
  const player=await findStatsPlayer(client,senderId,alternateSenderId);
  if(!player)return reply('No encontré un perfil vinculado a tu WhatsApp. Usa !register Nombre en el grupo oficial o consulta al administrador.');
  const players=[];
  for(let start=0;;start+=500){
    const {data,error}=await client.from('players').select('public_id,name').eq('published',true).order('public_id').range(start,start+499);
    if(error)throw error;
    players.push(...data);
    if(data.length<500)break;
  }
  const matches=matchingPlayers(players,name);
  if(!matches.length)return reply('No encontré ese alias. Revisa el nombre del jugador en !web.');
  if(matches.length!==1)return reply('Hay más de un jugador con ese alias. Pídeles usar nombres únicos con !register.');
  const opponent=matches[0];
  if(player.public_id===opponent.public_id)return reply('Elige a otro jugador para comparar tus resultados.');
  const rows=[];
  for(let start=0;;start+=500){
    const {data,error}=await client.rpc('player_profile_with_history',{p_public_id:player.public_id,p_end:date}).gte('played_on',date.slice(0,4)+'-01-01').order('played_on').order('game').range(start,start+499);
    if(error)throw error;
    rows.push(...data);
    if(data.length<500)break;
  }
  const report=duelReport(player,opponent,rows,date),text=formatDuel(report);
  try{
    const png=await renderer(report);
    if(!Buffer.isBuffer(png)||png.length>2*1024*1024)throw Error('Invalid PNG');
    const image={mimeType:'image/png',base64:png.toString('base64')};
    if(!decodeReportImage(image))throw Error('Invalid PNG');
    return {status:'reply',text,image};
  }catch{console.error('H2H image rendering failed; using text fallback.');return reply(text);}
}
