import React from 'react';
import {ImageResponse} from 'next/og.js';
import {games,shift} from './games.js';
import {GameMark,markColors} from './game-marks.js';
import {medalImages} from './medal-images.js';
import {seasonLabel,awardNames} from './season-awards.js';

const h=React.createElement;
const palette=markColors;
const names={krillion:'Krillion',magnitudle:'Size It Up',maptap:'MapTap',orbs:'Daily Orbs'};
const fg='#f4f6fa',muted='#aab3c2',line='#374151',bg='#101318',card='#1c212a';
const fmt=n=>n==null||!Number.isFinite(n)?'—':Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
const pct=n=>n==null?'—':fmt(n)+'%';
const box=(x,y,w,height,children,style={})=>h('div',{style:{position:'absolute',left:x,top:y,width:w,height,display:'flex',...style}},children);
function text(x,y,w,height,value,style={}){
  return box(x,y,w,height,String(value),{alignItems:'center',justifyContent:'center',textAlign:'center',fontSize:30,color:fg,whiteSpace:'nowrap',...style});
}
const rect=(x,y,w,height,color,radius=0)=>box(x,y,w,height,null,{backgroundColor:color,borderRadius:radius});
const dateShort=d=>d.slice(8,10)+'/'+d.slice(5,7);
function chartBounds(game,history){
  const observed=Math.max(0,...history.map(p=>p.score));
  const max=game==='orbs'?12:game==='magnitudle'?500:game==='maptap'?Math.max(1000,Math.ceil(observed/200)*200):Math.max(100,Math.ceil(observed/100)*100);
  const step=game==='orbs'?3:game==='magnitudle'?125:max/4;
  return {max,step};
}
export function chartPoints(game,history,start,end,w,height){
  const {max,step}=chartBounds(game,history);
  const days=(Date.parse(end)-Date.parse(start))/86400000;
  const points=history.filter(p=>p.date>=start&&p.date<=end).map(p=>({date:p.date,score:p.score,x:days?(Date.parse(p.date)-Date.parse(start))/86400000/days*w:w/2,y:height*(1-p.score/max)}));
  return {max,step,points};
}
function chart(game,history,start,end,x,y,w,height){
  const left=80,right=23,top=12,bottom=46,areaW=w-left-right,areaH=height-top-bottom;
  const {max,step,points}=chartPoints(game,history,start,end,areaW,areaH);
  const color=palette[game],els=[];
  for(let i=0;i<=4;i++){
    const yy=areaH*i/4;
    els.push(h('line',{key:'g'+i,x1:0,y1:yy,x2:areaW,y2:yy,stroke:line,strokeWidth:1.5}));
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if((Date.parse(b.date)-Date.parse(a.date))/86400000===1)els.push(h('line',{key:'p'+i,x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:color,strokeWidth:3,strokeLinecap:'round'}));
  }
  for(const [i,p] of points.entries())els.push(h('circle',{key:'c'+i,cx:p.x,cy:p.y,r:points.length>90?2.4:4.2,fill:color}));
  const result=[box(left-6,top-6,areaW+12,areaH+12,h('svg',{width:areaW+12,height:areaH+12,viewBox:`-6 -6 ${areaW+12} ${areaH+12}`},els))];
  for(let i=0;i<=4;i++)result.push(text(0,top+areaH*i/4-13,left-10,26,fmt(max-i*step),{color:muted,fontSize:20,justifyContent:'flex-end'}));
  const days=Math.round((Date.parse(end)-Date.parse(start))/86400000);
  const tickCount=Math.min(4,Math.max(0,days));
  for(let i=0;i<=tickCount;i++){
    const d=shift(start,Math.round(tickCount?days*i/tickCount:0));
    const px=left+areaW*(tickCount?i/tickCount:0.5);
    result.push(text(px-48,top+areaH+8,96,28,dateShort(d),{fontSize:20,color:muted}));
  }
  if(!points.length)result.push(text(left,top,areaW,areaH,'Sin resultados en el período',{color:muted,fontSize:25}));
  return box(x,y,w,height,result);
}
function statsTable(month,year,x,y,w){
  const cols=[0.18,0.27,0.27,0.28],starts=cols.map((_,i)=>cols.slice(0,i).reduce((a,b)=>a+b,0)*w);
  const headers=['','Games','Avg','PB'];
  const rows=[month,year];
  const result=[rect(0,39,w,1,line),rect(0,87,w,1,line)];
  for(let i=0;i<4;i++)result.push(text(starts[i],0,cols[i]*w,38,headers[i],{color:muted,fontSize:25,fontWeight:600}));
  for(const [j,s] of rows.entries()){
    const vals=[j?'Año':'Mes',fmt(s.played),fmt(s.average),fmt(s.best)];
    vals.forEach((v,i)=>result.push(text(starts[i],39+j*48,cols[i]*w,47,v,{fontSize:31,fontWeight:i?600:400,color:i?fg:muted})));
  }
  return box(x,y,w,136,result);
}
function extras(game,stats){
  const e=stats.extra;
  if(game==='krillion')return e.milestones.map(m=>({label:'Más de '+m.threshold,value:pct(m.rate)}));
  if(game==='magnitudle')return [{label:'Precisión global',value:pct(e.accuracy)},{label:'Rondas perfectas',value:e.details?fmt(e.perfectRounds)+' / '+fmt(e.rounds):'—'}];
  if(game==='maptap')return e.continents.length?e.continents.map(c=>({label:({Europe:'Europa',Asia:'Asia',Africa:'África','North America':'Norteamérica','South America':'Sudamérica',Oceania:'Oceanía',Antarctica:'Antártida'}[c.name]||c.name),value:pct(c.accuracy)})):[{label:'Precisión por continente',value:'Sin datos'}];
  return ['#ff941c','#56b862','#46a9ed','#b35bd0'].map((color,i)=>({value:fmt(e.colorAverages?.[i]),color,orb:true}));
}
function extraGrid(items,y,w){
  const n=Math.min(4,items.length),rows=Math.ceil(items.length/n),cell=w/n;
  return box(0,y,w,rows*85,items.map((item,i)=>box((i%n)*cell+(w-Math.min(n,items.length-Math.floor(i/n)*n)*cell)/2,Math.floor(i/n)*85,cell,85,[
    item.orb?rect((cell-32)/2,2,32,32,item.color,16):text(0,0,cell,36,item.label,{fontSize:23,color:item.color||muted}),
    text(0,36,cell,45,item.value,{fontSize:32,fontWeight:600})
  ])));
}
export function statsReportGames(profile,game=null){
  return (game?[game]:Object.keys(games)).filter(g=>profile.periods.alltime.games[g]?.played>0);
}
// Compact, centered overall championship medals, using the web/report medal artwork.
function awardBanners(awards,pad,y,w){
  const cols=3,gap=12,rowH=88,rows=Math.ceil(awards.length/cols);
  const colors={1:['#edbf66','#353129'],2:['#bbc9da','#2b3441'],3:['#dba478','#382e2b']};
  const entries=awards.map((a,i)=>{
    const first=Math.floor(i/cols)*cols,n=Math.min(cols,awards.length-first);
    const cell=Math.min(450,(w-gap*(n-1))/n);
    const pos=pad+(w-n*cell-gap*(n-1))/2+(i%cols)*(cell+gap);
    const [tone,surface]=colors[a.rank];
    const label=seasonLabel(a),title=awardNames[a.rank];
    const labelSize=Math.min(23,Math.floor((cell-68)/Math.max(1,label.length)/.6));
    return box(pos,y+Math.floor(i/cols)*(rowH+gap),cell,rowH,[
      rect(0,0,cell,rowH,surface,13),
      rect(0,0,5,rowH,tone,2),
      box(12,16,50,56,h('img',{src:medalImages[a.rank],width:48,height:48,alt:''}),{alignItems:'center',justifyContent:'center'}),
      text(64,10,cell-76,31,label,{fontSize:labelSize,color:muted,fontWeight:600}),
      text(64,42,cell-76,36,title,{fontSize:29,color:tone,fontWeight:700})
    ]);
  });
  return {entries,height:rows?rows*(rowH+gap)+4:0};
}
export function statsImageElement(profile,game=null){
  const W=1000,pad=28,cardW=W-pad*2;
  const honors=awardBanners(profile.awards||[],pad,158,cardW),headerH=160+honors.height;
  const all=!game,keys=statsReportGames(profile,game),cardH=all?420:780;
  if(!keys.length)throw Error('No games with registered scores');
  const month=profile.periods.monthly.games,year=profile.periods.yearly.games;
  const title=[...String(profile.player.name)].slice(0,60).join('');
  const els=[
    text(0,15,W,39,'DAILY BOIS',{fontSize:25,fontWeight:700,color:muted,letterSpacing:3}),
    text(26,52,W-52,62,title,{fontSize:Math.min(48,Math.floor(900/Math.max(1,title.length)/0.85)),fontWeight:700}),
    text(0,113,W,32,'Estadísticas · '+dateShort(profile.date)+'/'+profile.date.slice(0,4),{fontSize:25,color:muted})
  ];
  els.push(...honors.entries);
  for(const [index,g] of keys.entries()){
    const v=year[g], recent=shift(profile.date,-29), yearStart=profile.date.slice(0,4)+'-01-01';
    const first=v.history[0]?.date||recent;
    const start=all?recent:[yearStart,first<recent?first:recent].sort().at(-1);
    const end=profile.date;
    const history=(all?profile.periods.alltime.games[g].history:v.history);
    const details=[
      rect(0,0,cardW,cardH,card,20),
      box(24,12,56,56,h(GameMark,{game:g,size:39,surface:card}),{backgroundColor:g==='orbs'?'#303531':({krillion:'#412d35',magnitudle:'#293e32',maptap:'#263a48'}[g]),borderRadius:13,alignItems:'center',justifyContent:'center'}),
      text(45,15,cardW-90,52,names[g],{fontSize:35,fontWeight:700}),
      statsTable(month[g],v,30,70,cardW-60),
      text(0,208,cardW,30,(all?'Últimos 30 días':'Puntajes del año')+' · '+(g==='orbs'?'orbs':'puntos'),{fontSize:22,color:muted}),
      chart(g,history,start,end,29,all?239:251,cardW-58,all?172:325)
    ];
    if(!all){
      details.push(rect(30,588,cardW-60,1,line));
      details.push(text(0,598,cardW,38,g==='orbs'?'Avg orbs por categoría · Año':g==='maptap'?'Precisión por continente · Año':'Estadísticas adicionales · Año',{fontSize:25,color:muted,fontWeight:600}));
      details.push(extraGrid(extras(g,v),640,cardW));
      if(g==='orbs')details.push(text(20,731,cardW-40,28,v.extra.details?fmt(v.extra.details)+' / '+fmt(v.played)+' partidas con colores verificados':'Sin desglose de colores verificado',{fontSize:20,color:muted}));
    }
    const actualH=!all&&g==='maptap'&&extras(g,v).length>4?835:cardH;
    if(actualH!==cardH)details[0]=rect(0,0,cardW,actualH,card,20);
    els.push(box(pad,headerH+index*(cardH+16),cardW,actualH,details));
  }
  const height=headerH+keys.length*(cardH+16)+pad+(!all&&game==='maptap'&&extras(game,year[game]).length>4?55:0);
  return {element:h('div',{style:{display:'flex',position:'relative',backgroundColor:bg,color:fg,width:W,height,fontFamily:'sans-serif'}},els),width:W,height};
}
export async function renderStatsImage(profile,game=null){
  const {element,width,height}=statsImageElement(profile,game);
  const res=new ImageResponse(element,{width,height});
  return Buffer.from(await res.arrayBuffer());
}
