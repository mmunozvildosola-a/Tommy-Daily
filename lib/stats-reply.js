import {findStatsPlayer} from './commands.js';
import {games} from './games.js';
import {profileStats} from './profile.js';
import {overallFor} from './server.js';
import {seasonAwards,awardNames,awardMedals,seasonLabel} from './season-awards.js';
import {statsGame} from './stats-command.js';
import {renderStatsImage,statsReportGames} from './stats-image.js';
const fmt=n=>n==null?'—':Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
export async function statsReply({command,client,date,senderId,alternateSenderId,renderer=renderStatsImage}){
  const player=await findStatsPlayer(client,senderId,alternateSenderId);
  if(!player)return {status:'reply',text:'No encontré un perfil vinculado a tu WhatsApp. Usa !register Nombre en el grupo oficial o consulta al administrador.'};
  return statsReplyForPlayer({command,client,date,player,renderer});
}
// Reuse exactly the same statistics renderer for an authenticated test preview.
export async function statsReplyForPlayer({command='stats',client,date,player,dataEnd=date,renderer=renderStatsImage}){
  const rows=[];
  for(let start=0;;start+=500){
    const {data,error}=await client.rpc('player_profile_with_history',{p_public_id:player.public_id,p_end:dataEnd}).order('played_on').order('game').range(start,start+499);
    if(error)throw error;
    rows.push(...data);
    if(data.length<500)break;
  }
  const profile=profileStats(player,rows,date),game=statsGame(command);
  const sections=statsReportGames(profile,game);
  if(!sections.length)return {status:'reply',text:game?'No tienes resultados registrados en '+games[game].name+'.':'Todavía no tienes resultados registrados.'};
  const lines=['📊 *Estadísticas de '+player.name.replace(/[\r\n*_~`]/g,' ')+'*'];
  profile.awards=await seasonAwards(rows,player.public_id,date,(period,end)=>overallFor(client,period,end));
  for(const award of profile.awards)lines.push(awardMedals[award.rank]+' '+seasonLabel(award)+' · '+awardNames[award.rank]);
  for(const g of sections){
    lines.push('', '*'+games[g].name+'*');
    for(const [period,label] of [['monthly','Mes'],['yearly','Año']]){
      const s=profile.periods[period].games[g];
      lines.push(label+': '+s.played+' Games · Avg '+fmt(s.average)+' · PB '+fmt(s.best)+(s.statsOnly?' · '+s.statsOnly+' sin LP':''));
    }
  }
  if(game==='orbs'){const e=profile.periods.yearly.games.orbs.extra;lines.push('', 'Avg orbs por color · Año', ['🟠','🟢','🔵','🟣'].map((orb,i)=>orb+' '+fmt(e.colorAverages?.[i])).join(' · '),e.details?e.details+' partidas con colores verificados':'Sin desglose de colores verificado');}
  const text=lines.join('\n');
  try{
    const png=await renderer(profile,game);
    if(!Buffer.isBuffer(png)||png.length>2*1024*1024||png.length<8)throw Error('Image unavailable');
    return {status:'reply',text,image:{mimeType:'image/png',base64:png.toString('base64')}};
  }catch{console.error('Stats image rendering failed; using text fallback.');return {status:'reply',text};}
}
