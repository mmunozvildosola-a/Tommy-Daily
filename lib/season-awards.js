import {shift,validDate} from './games.js';

const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const awardNames={1:'Champion',2:'2.º lugar',3:'3.er lugar'};
export const awardMedals={1:'🥇',2:'🥈',3:'🥉'};
export function seasonLabel(award){
  return award.period==='yearly'?award.key:months[Number(award.key.slice(5,7))-1]+' '+award.key.slice(0,4);
}


function monthEnd(date){
  const year=Number(date.slice(0,4)),month=Number(date.slice(5,7));
  const nextYear=month===12?year+1:year,nextMonth=month===12?1:month+1;
  return shift(String(nextYear).padStart(4,'0')+'-'+String(nextMonth).padStart(2,'0')+'-01',-1);
}

// Only seasons in which this player has official competitive results;
// a season is complete once Chile's calendar has moved past its last day.
export function completedSeasons(rows,date){
  if(!validDate(date))throw Error('Invalid date');
  const seasons=new Map();
  for(const row of rows){
    const played=row.played_on;
    if(row.stats_only===true||!validDate(played)||played>date)continue;
    const year=played.slice(0,4),month=played.slice(0,7);
    for(const [period,key,end] of [['yearly',year,year+'-12-31'],['monthly',month,monthEnd(played)]]){
      // November 2026 was pre-launch: no monthly title, but its scores still count.
      if(period==='monthly'&&key==='2026-11')continue;
      if(end&&end<date)seasons.set(period+':'+key,{period,key,end});
    }
  }
  // Annual medals first, newest first within each group.
  return [...seasons.values()].sort((a,b)=>Number(b.period==='yearly')-Number(a.period==='yearly')||b.end.localeCompare(a.end));
}

export async function seasonAwards(rows,id,date,loadBoard){
  const seasons=completedSeasons(rows,date),awards=[];
  // Limit concurrency and reuse the exact same official overall standings as reports.
  for(let i=0;i<seasons.length;i+=4){
    const results=await Promise.all(seasons.slice(i,i+4).map(async season=>{
      const board=await loadBoard(season.period,season.end);
      const row=board.find(r=>r.id===id);
      return row&&[1,2,3].includes(row.rank)?{...season,rank:row.rank}:null;
    }));
    awards.push(...results.filter(Boolean));
  }
  return awards;
}
