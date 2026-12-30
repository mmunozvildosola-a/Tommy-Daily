import {games} from './games.js';
import {profileStats} from './profile.js';
export const duelPeriods=['monthly','yearly'];
export const duelKeys=['overall',...Object.keys(games)];
export const duelNames={overall:'General',krillion:'Krillion',magnitudle:'Size It Up',maptap:'MapTap',orbs:'Daily Orbs'};
export const formats=['won','tied','lost'];
const empty=()=>({won:0,tied:0,lost:0});
const normalize=s=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('es-CL');
export function matchingPlayers(players,name){
  return players.filter(p=>typeof p.name==='string'&&normalize(p.name)===normalize(name));
}
export function duelReport(player,opponent,rows,date){
  const profile=profileStats(player,rows,date);
  const periods=Object.fromEntries(duelPeriods.map(period=>{
    const results={overall:empty()};
    for(const game of Object.keys(games)){
      const duel=profile.periods[period].games[game].headToHead.find(p=>p.id===opponent.public_id);
      results[game]=Object.fromEntries(formats.map(k=>[k,duel?.[k]??0]));
      for(const k of formats)results.overall[k]+=results[game][k];
    }
    return [period,results];
  }));
  return {player:player.name,opponent:opponent.name,date,periods};
}
export function duelTotal(row){return formats.reduce((sum,k)=>sum+row[k],0)}
const alias=s=>String(s).replace(/[\r\n*_~`]/g,' ').trim();
const tuple=row=>duelTotal(row)?formats.map(k=>row[k]).join(' / '):'Sin duelos';
export function formatDuel(report){
  const lines=['⚔️ *Daily Bois — H2H*',alias(report.player)+' vs '+alias(report.opponent),'Wins / Ties / Losses (W / T / L)',''];
  for(const g of duelKeys)lines.push('*'+duelNames[g]+'*','Mes: '+tuple(report.periods.monthly[g])+' · Año: '+tuple(report.periods.yearly[g]));
  lines.push('','Perspectiva de '+alias(report.player)+'. General = suma de duelos por juego.');
  return lines.join('\n');
}
