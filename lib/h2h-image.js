import React from 'react';
import {ImageResponse} from 'next/og.js';
import {GameMark,markColors} from './game-marks.js';
import {duelKeys,duelNames,formats,duelTotal} from './h2h-data.js';
const h=React.createElement;
const W=1080,H=760,bg='#101318',card='#1c212a',fg='#f4f6fa',muted='#aab3c2',line='#374151';
const box=(x,y,w,height,children,style={})=>h('div',{style:{display:'flex',position:'absolute',left:x,top:y,width:w,height,...style}},children);
const text=(x,y,w,height,value,style={})=>box(x,y,w,height,String(value),{alignItems:'center',justifyContent:'center',textAlign:'center',fontSize:28,color:fg,whiteSpace:'nowrap',...style});
const rect=(x,y,w,height,color,radius=0)=>box(x,y,w,height,null,{backgroundColor:color,borderRadius:radius});
const truncate=(s,n)=>[...s].length>n?[...s].slice(0,n-1).join('')+'…':s;
const palette={won:'#78d991',tied:muted,lost:'#ff8185'};
export function h2hImageElement(report){
  const els=[
    text(0,14,W,32,'DAILY BOIS  ·  H2H',{fontSize:24,fontWeight:700,letterSpacing:2,color:muted}),
    text(30,57,477,62,truncate(report.player,25),{fontSize:Math.min(43,Math.floor(450/Math.max(1,[...truncate(report.player,25)].length)/0.9)),fontWeight:700}),
    text(505,57,70,62,'VS',{fontSize:25,color:muted,fontWeight:700}),
    text(573,57,477,62,truncate(report.opponent,25),{fontSize:Math.min(43,Math.floor(450/Math.max(1,[...truncate(report.opponent,25)].length)/0.9)),fontWeight:700}),
    text(0,121,W,35,'Resultados desde la perspectiva de '+truncate(report.player,34),{fontSize:23,color:muted}),
    rect(28,177,1024,498,card,18),
    text(48,186,256,48,'Juego',{color:muted,fontSize:25,fontWeight:700,justifyContent:'flex-start'}),
    text(305,185,360,49,new Intl.DateTimeFormat('es-CL',{month:'long',timeZone:'UTC'}).format(new Date(report.date+'T12:00:00Z')).replace(/^./u,c=>c.toUpperCase())+' '+report.date.slice(0,4),{fontSize:30,fontWeight:700}),
    text(665,185,360,49,report.date.slice(0,4),{fontSize:30,fontWeight:700}),
    rect(305,235,720,1,line),rect(665,186,1,479,line),
    rect(48,281,977,1,line)
  ];
  for(let p=0;p<2;p++)formats.forEach((k,i)=>els.push(text(305+p*360+i*120,237,120,42,({won:'G',tied:'E',lost:'P'})[k],{fontSize:26,fontWeight:700,color:palette[k]})));
  for(const [i,g] of duelKeys.entries()){
    const y=284+i*76;
    if(i===0)els.push(rect(40,y+2,996,72,'#29313e',10));
    if(g!=='overall'){
      els.push(box(48,y+17,42,42,h(GameMark,{game:g,size:37,surface:card}),{alignItems:'center',justifyContent:'center'}));
    }else els.push(text(48,y+12,42,52,'Σ',{fontSize:34,fontWeight:700,color:fg}));
    els.push(text(100,y,205,76,duelNames[g],{fontSize:28,fontWeight:700,color:g==='overall'?fg:markColors[g],justifyContent:'flex-start'}));
    for(const [p,period] of ['monthly','yearly'].entries()){
      const r=report.periods[period][g],x=305+p*360;
      if(!duelTotal(r))els.push(text(x,y,360,76,'Sin duelos',{fontSize:24,color:muted}));
      else formats.forEach((k,j)=>els.push(text(x+j*120,y,120,76,r[k],{fontSize:35,fontWeight:700,color:palette[k]})));
    }
    if(i<duelKeys.length-1)els.push(rect(48,y+76,977,1,line));
  }
  els.push(text(0,686,W,30,'G = Ganadas  ·  E = Empates  ·  P = Perdidas',{fontSize:25,color:muted}));
  els.push(text(0,720,W,30,'General = suma de duelos por juego · Solo partidas compartidas',{fontSize:22,color:muted}));
  return {element:h('div',{style:{display:'flex',position:'relative',backgroundColor:bg,color:fg,width:W,height:H,fontFamily:'sans-serif'}},els),width:W,height:H};
}
export async function renderH2HImage(report){
  const {element,width,height}=h2hImageElement(report);
  const res=new ImageResponse(element,{width,height});
  return Buffer.from(await res.arrayBuffer());
}
