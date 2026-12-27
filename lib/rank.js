import {games,validDate,validScore,shift} from './games.js';
export const periods=['daily','monthly','yearly','alltime'];
export const isLeaguePeriod=period=>period==='monthly'||period==='yearly';
export function span(period,date){
  if(!periods.includes(period)||!validDate(date)) throw Error('Invalid period or date');
  return [period==='daily'?date:period==='monthly'?date.slice(0,7)+'-01':period==='yearly'?date.slice(0,4)+'-01-01':'0001-01-01',date];
}
export function rank(rows,period){
  const compare=period==='alltime'?(a,b)=>b.victories-a.victories||b.podiums-a.podiums:(a,b)=>b.total-a.total;
  const sorted=[...rows].sort((a,b)=>compare(a,b)||a.name.localeCompare(b.name)||String(a.id).localeCompare(String(b.id)));
  return sorted.map(r=>({...r,rank:sorted.findIndex(x=>compare(x,r)===0)+1}));
}
export function summarize(results,period,date){
  const [start,end]=span(period,date);
  const buckets=Object.fromEntries(Object.keys(games).map(g=>[g,new Map()]));
  const eligible=results.filter(r=>r.date>=start&&r.date<=end&&validScore(r.game,r.score));
  const league=isLeaguePeriod(period);
  const byDay=new Map();
  if(league||period==='alltime')for(const r of eligible){
    const key=r.game+'|'+r.date;
    if(!byDay.has(key))byDay.set(key,[]);
    byDay.get(key).push(r.score);
  }
  for(const r of eligible){
    const m=buckets[r.game], p=m.get(r.player)||{id:r.player,name:r.name,total:0,played:0,best:0,nativeTotal:0};
    const points=league?10*(1+byDay.get(r.game+'|'+r.date).filter(score=>score<r.score).length):r.score;
    if(period==='alltime'){
      const day=byDay.get(r.game+'|'+r.date),position=1+day.filter(score=>score>r.score).length;
      p.victories=(p.victories??0)+Number(day.length>1&&position===1);
      p.podiums=(p.podiums??0)+Number(day.length>1&&position<=3);
    }
    p.total+=points;p.nativeTotal+=r.score;p.played++;p.best=Math.max(p.best,r.score);m.set(r.player,p);
  }
  return Object.fromEntries(Object.entries(buckets).map(([g,m])=>[g,rank([...m.values()].map(({nativeTotal,...p})=>({...p,average:nativeTotal/p.played})),period)]));
}
// Same scoring as the database RPC; used by the offline demo.
export function summarizeOverall(results,period,date){
  const [start,end]=span(period,date);
  const byDay=new Map();
  for(const r of results){
    if(r.date<start||r.date>end||!validScore(r.game,r.score))continue;
    if(!byDay.has(r.date))byDay.set(r.date,[]);
    byDay.get(r.date).push(r);
  }
  const totals=new Map();
  for(const [day,rows] of byDay){
    const daily=new Map();
    for(const r of rows){
      const p=daily.get(r.player)||{id:r.player,name:r.name,total:0};
      p.total+=10*(1+rows.filter(o=>o.game===r.game&&o.score<r.score).length);
      daily.set(r.player,p);
    }
    for(const r of rank([...daily.values()],'daily')){
      const p=totals.get(r.id)||{id:r.id,name:r.name,total:0,victories:0,podiums:0};
      p.total+=r.total;
      if(daily.size>1){p.victories+=Number(r.rank===1);p.podiums+=Number(r.rank<=3);}
      totals.set(r.id,p);
    }
  }
  return rank([...totals.values()],'daily');
}
export function groupRecords(tables){
  return Object.fromEntries(Object.keys(games).map(g=>{
    const rows=tables[g]||[], best=rows.length?Math.max(...rows.map(r=>r.best)):null;
    return [g,{best,players:rows.filter(r=>r.best===best).map(r=>r.name)}];
  }));
}
export function saveMemory(rows,player,name,result){
  const old=rows.find(r=>r.player===player&&r.game===result.game&&(r.date===result.date||r.puzzle===result.puzzle));
  if(old) return {status:old.date===result.date&&old.puzzle===result.puzzle&&old.score===result.score?'duplicate':'conflict',rows};
  return {status:'saved',rows:[...rows,{...result,player,name}]};
}
