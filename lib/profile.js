import {games,shift,validDate} from './games.js';
import {span} from './rank.js';
import {orbsBreakdown} from './rounds.js';
const percent=(n,d)=>d?100*n/d:null;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
export function streaks(dates,today){
  const days=[...new Set(dates)].sort();
  let longest=0,current=0,last=null;
  for(const date of days){current=last&&shift(last,1)===date?current+1:1;longest=Math.max(longest,current);last=date;}
  if(last!==today&&last!==shift(today,-1))current=0;
  return {current,longest};
}
function overview(rows,today,start){
  const active=rows.map(r=>r.played_on);
  const dates=[...new Set(active)].sort();
  const from=start==='0001-01-01'?dates[0]:start;
  const elapsed=from?Math.floor((Date.parse(today)-Date.parse(from))/86400000)+1:0;
  const victories=rows.filter(r=>r.opponents.length>0&&r.opponents.every(o=>o.score<=r.score)).length;
  const podiums=rows.filter(r=>r.opponents.length>0&&r.opponents.filter(o=>o.score>r.score).length<3).length;
  const competitive=rows.filter(r=>r.opponents.length>0).length;
  return {played:rows.length,statsOnly:rows.filter(r=>r.stats_only===true).length,victories,podiums,competitive,winRate:percent(victories,competitive),podiumRate:percent(podiums,competitive),participation:percent(dates.length,elapsed),...streaks(dates,today)};
}
function gameStats(rows,game,date,start){
  const scores=rows.map(r=>r.score);
  const orbDetails=game==='orbs'?rows.map(r=>orbsBreakdown(r.score,r.round_scores)).filter(Boolean):[];
  const details=rows.filter(r=>Array.isArray(r.round_scores)&&r.round_scores.length===5);
  const rounds=details.flatMap(r=>r.round_scores);
  const h2h=new Map();
  const continent=new Map();
  for(const r of rows){
    for(const o of r.opponents){
      const p=h2h.get(o.id)||{id:o.id,name:o.name,won:0,lost:0,tied:0};
      p[r.score>o.score?'won':r.score<o.score?'lost':'tied']++;h2h.set(o.id,p);
    }
    if(game==='maptap'&&details.includes(r)&&Array.isArray(r.continents))for(let i=0;i<5;i++){
      const c=r.continents[i];if(!c||c==='Unknown')continue;
      const v=continent.get(c)||[];v.push(r.round_scores[i]);continent.set(c,v);
    }
  }
  const continents=[...continent.entries()].map(([name,v])=>({name,accuracy:mean(v),rounds:v.length})).sort((a,b)=>b.accuracy-a.accuracy||a.name.localeCompare(b.name));
  return {...overview(rows,date,start),average:mean(scores),best:scores.length?Math.max(...scores):null,
    leagueEfficiency:mean(rows.filter(r=>r.stats_only!==true).map(r=>10*(1+r.opponents.filter(o=>o.score<r.score).length))),
    history:rows.map(r=>({date:r.played_on,score:r.score,...(r.stats_only===true?{statsOnly:true}:{})})).sort((a,b)=>a.date.localeCompare(b.date)),
    headToHead:[...h2h.values()].sort((a,b)=>a.name.localeCompare(b.name)),
    extra:game==='krillion'?{milestones:[400,450,500].map(n=>({threshold:n,rate:percent(scores.filter(x=>x>n).length,scores.length)}))}:
      game==='magnitudle'?{accuracy:scores.length?mean(scores)/5:null,details:details.length,perfectRounds:rounds.filter(r=>r===100).length,rounds:rounds.length}:
      game==='maptap'?{details:details.length,rounds:rounds.length,nearPerfect:percent(rounds.filter(r=>r>=95).length,rounds.length),continents,classified:continents.reduce((n,r)=>n+r.rounds,0)}:
      {perfect:scores.filter(n=>n===12).length,details:orbDetails.length,colorAverages:[0,1,2,3].map(i=>mean(orbDetails.map(counts=>counts[i])))}
  };
}
export function profileStats(player,raw,date){
  const rows=raw.filter(r=>Object.hasOwn(games,r.game)&&validDate(r.played_on)&&r.played_on<=date).map(r=>({...r,opponents:r.stats_only!==true&&Array.isArray(r.opponents)?r.opponents:[]}));
  const periods={};
  for(const period of ['monthly','yearly','alltime']){
    const [start]=span(period,date);
    const selected=rows.filter(r=>r.played_on>=start);
    periods[period]={summary:overview(selected,date,start),games:Object.fromEntries(Object.keys(games).map(g=>[g,gameStats(selected.filter(r=>r.game===g),g,date,start)]))};
  }
  return {player:{id:player.public_id,name:player.name},date,periods};
}
