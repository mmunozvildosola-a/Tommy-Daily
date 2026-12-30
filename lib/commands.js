import {games} from './games.js';
import {groupRecords} from './rank.js';
import {tableFor,reportTables} from './server.js';
import {formatReport,overallReportLines} from './report.js';
import {statsCommands} from './stats-command.js';
import {copeForGroup} from './cope.js';

export const commands=['help','daily','monthly','yearly',...statsCommands,'h2h','records','web','cope'];
const url='https://tommy-daily.vercel.app';
const fmt=n=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
const unit=g=>g==='orbs'?'orbs':'pts';
const alias=s=>String(s).replace(/[\r\n*_~`]/g,' ').trim();
const dateLabel=d=>new Intl.DateTimeFormat('es-CL',{dateStyle:'long',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
export const helpText=[
  '🤖 *Daily Bois — Comandos*',
  '!register Nombre / !registro Nombre — Registra o cambia tu alias.',
  '!help — Muestra esta lista.',
  '!daily — Top 3 de hoy por juego y general.',
  '!monthly — Clasificación del mes por juego y general.',
  '!yearly — Clasificación del año por juego y general.',
  '!stats — Imagen con tus estadísticas del mes y año y últimos 30 días.',
  '!stats krill / !stats size / !stats map / !stats orbs — Imagen detallada de cada juego.',
  '!h2h Nombre — Imagen de tus duelos contra otro jugador, mes y año por juego y general.',
  '!records — Récords del mes, año e histórico.',
  '!web — Enlace al sitio.',
  '!cope — Excusa oficial para justificar tu puntaje.',
  '', 'Comparte tus resultados directamente; el bot los registra automáticamente.'
].join('\n');

export function formatLeaderboard(date,period,tables){
  if(period==='daily')return formatReport(date,tables);
  const title=period==='monthly'?'Clasificación mensual · '+date.slice(0,7):'Clasificación anual · '+date.slice(0,4);
  const lines=['🏆 *Daily Bois*',title,'Hasta el '+dateLabel(date),'10 pts por jugar + 10 por cada jugador superado.'];
  for(const [g,info] of Object.entries(games)){
    lines.push('', '*'+info.name+'*');
    const rows=tables[g]||[];
    if(!rows.length)lines.push('Sin resultados.');
    for(const r of rows)lines.push((['','🥇','🥈','🥉'][r.rank]||r.rank+'.')+' '+alias(r.name)+' — '+fmt(r.total)+' pts');
  }
  if(tables.overall)lines.push(...overallReportLines(tables.overall));
  return lines.join('\n');
}

const scopes=[['monthly','Mes'],['yearly','Año'],['alltime','Histórico']];
export function formatStats(player,tables){
  const lines=['📊 *Estadísticas de '+alias(player.name)+'*'];
  for(const [g,info] of Object.entries(games)){
    lines.push('', '*'+info.name+'*');
    for(const [scope,label] of scopes.slice(0,2)){
      const row=(tables[scope]?.[g]||[]).find(r=>r.id===player.public_id);
      lines.push(row?label+': '+row.played+' Games · Avg '+fmt(row.average)+' · PB '+fmt(row.best):label+': Sin resultados.');
    }
  }
  return lines.join('\n');
}
export function formatRecords(tables){
  const records=Object.fromEntries(scopes.map(([p])=>[p,groupRecords(tables[p])]));
  const lines=['🏆 *Daily Bois — Récords*'];
  for(const [g,info] of Object.entries(games)){
    lines.push('', '*'+info.name+'*');
    for(const [p,label] of scopes){
      const r=records[p][g];
      lines.push(label+': '+(r.best==null?'Sin resultados.':fmt(r.best)+' '+unit(g)+' — '+r.players.map(alias).join(', ')));
    }
  }
  return lines.join('\n');
}
// Exact private identity lookup, never an alias match or an automatic registration.
export async function findStatsPlayer(client,senderId,alternateSenderId){
  const ids=[...new Set([senderId,alternateSenderId].filter(Boolean))];
  const [mapped,legacy]=await Promise.all([
    client.from('whatsapp_identities').select('player_id').in('jid',ids),
    client.from('players').select('id').in('whatsapp_id',ids)
  ]);
  if(mapped.error)throw mapped.error;
  if(legacy.error)throw legacy.error;
  const players=[...new Set([...mapped.data.map(x=>x.player_id),...legacy.data.map(x=>x.id)])];
  if(players.length!==1)return null;
  const {data,error}=await client.from('players').select('name,public_id,published').eq('id',players[0]).maybeSingle();
  if(error)throw error;
  return data?.published?data:null;
}
export async function commandReply({command,client,date,senderId,alternateSenderId,groupId}){
  if(command==='cope')return copeForGroup(groupId||'api');
  if(command==='help')return helpText;
  if(command==='web')return '🌐 *Daily Bois*\n'+url;
  if(['daily','monthly','yearly'].includes(command))return formatLeaderboard(date,command,await reportTables(client,command,date));
  if(!['stats','records'].includes(command))throw Error('Unknown command');
  const player=command==='stats'?await findStatsPlayer(client,senderId,alternateSenderId):null;
  if(command==='stats'&&!player)return 'No encontré un perfil vinculado a tu WhatsApp. Usa !register Nombre o consulta al administrador si ya tienes un historial.';
  const tables=Object.fromEntries(await Promise.all((command==='stats'?scopes.slice(0,2):scopes).map(async ([p])=>[p,await tableFor(client,p,date)])));
  return command==='stats'?formatStats(player,tables):formatRecords(tables);
}
