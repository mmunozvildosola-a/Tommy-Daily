import React from 'react';
import {ImageResponse} from 'next/og.js';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {championBoldBase64} from './fonts/champion-bold.js';
import {GameMark,markColors} from './game-marks.js';
import {medalImages} from './medal-images.js';
const h=React.createElement;
const W=1080,pad=28,gap=18,full=W-2*pad,half=(full-gap)/2;
const bg='#101318',card='#1c212a',fg='#f4f6fa',muted='#aab3c2',line='#374151',gold='#edbf66',silver='#bbc9da',bronze='#dba478';
const names={krillion:'Krillion',magnitudle:'Size It Up',maptap:'MapTap',orbs:'Daily Orbs'};
const fmt=n=>Number(n).toLocaleString('es-CL');
const box=(x,y,w,height,children,style={})=>h('div',{style:{position:'absolute',display:'flex',left:x,top:y,width:w,height,...style}},children);
const txt=(x,y,w,height,value,style={})=>box(x,y,w,height,String(value),{alignItems:'center',justifyContent:'center',textAlign:'center',fontSize:30,color:fg,whiteSpace:'nowrap',...style});
const rect=(x,y,w,height,color,r=0)=>box(x,y,w,height,null,{backgroundColor:color,borderRadius:r});
const rankColor=r=>[null,gold,silver,bronze][r]||muted;
function titleIcon(overall,g,x,y){
  if(!overall)return box(x,y,48,48,h(GameMark,{game:g,size:42,surface:card}),{alignItems:'center',justifyContent:'center'});
  const trophy=h('svg',{viewBox:'0 0 48 48',width:45,height:45},[
    h('path',{d:'M14 7 H34 V20 C34 30 14 30 14 20 Z M14 11 H5 V17 Q5 24 14 24 M34 11 H43 V17 Q43 24 34 24 M24 29 V38 M15 40 H33',stroke:gold,strokeWidth:3,fill:'none',strokeLinecap:'round',strokeLinejoin:'round'}),
    h('path',{d:'M14 7 H34 V20 Q34 28 24 28 Q14 28 14 20Z',fill:gold,fillOpacity:.22})
  ]);
  return box(x,y,48,48,trophy,{alignItems:'center',justifyContent:'center'});
}
function makePanel(g,rows,x,y,w,period,maxRows){
  const overall=g==='overall',daily=period==='daily',details=overall&&!daily;
  const movement=overall&&daily&&rows.some(r=>r.monthly!=null);
  const color=overall?gold:markColors[g];
  const rowH=overall?48:45,head=106,panelHeight=head+Math.max(rows.length,maxRows??rows.length,1)*rowH+16;
  const elements=[rect(0,0,w,panelHeight,card,20)];
  const title=overall?'Clasificación general':names[g];
  const titleWidth=overall?374:(g==='orbs'?215: g==='magnitudle'?205:165);
  elements.push(titleIcon(overall,g,(w-titleWidth-53)/2,14),txt((w-titleWidth-53)/2+53,14,titleWidth,48,title,{fontSize:overall?36:31,fontWeight:700,color:fg}));
  const widths=details?[100,394,182,138,182]:movement?[100,374,206,150,194]:overall?[110,594,300]:[66,w-66-145,145];
  const starts=widths.map((_,i)=>widths.slice(0,i).reduce((a,b)=>a+b,0));
  const unit=overall||!daily?'Pts liga':g==='orbs'?'Orbs':'Puntos';
  const labels=details?['Pos.','Jugador',unit,'1.º','Podios']:movement?['Pos.','Jugador',unit,'Pos. mes','Cambio']:['Pos.','Jugador',unit];
  labels.forEach((label,i)=>elements.push(txt(starts[i],66,widths[i],33,label,{fontSize:22,color:muted,fontWeight:600})));
  elements.push(rect(18,101,w-36,1,line));
  const valueColor=overall?gold:color;
  if(!rows.length)elements.push(txt(0,head,w,rowH,'Sin resultados',{fontSize:24,color:muted}));
  rows.forEach((r,i)=>{
    const ry=head+i*rowH;
    if(r.rank===1)elements.push(rect(13,ry+3,w-26,rowH-6,overall?'#353129':g==='krillion'?'#35282f':g==='magnitudle'?'#26382e':g==='maptap'?'#243746':'#342b42',9));
    else if(i)elements.push(rect(20,ry,w-40,1,'#2b3340'));
    const medal=medalImages[r.rank];
    if(medal)elements.push(box(starts[0],ry,widths[0],rowH,h('img',{src:medal,alt:['','🥇','🥈','🥉'][r.rank],width:38,height:38}),{alignItems:'center',justifyContent:'center'}));
    else elements.push(txt(starts[0],ry,widths[0],rowH,String(r.rank).padStart(2,'0'),{fontSize:28,color:rankColor(r.rank),fontWeight:700}));
    elements.push(txt(starts[1]+3,ry,widths[1]-6,rowH,r.name,{fontSize:Math.min(overall?34:29,Math.floor((widths[1]-18)/(Math.max(1,[...r.name].length)*.61))),fontWeight:r.rank===1?700:500}));
    elements.push(txt(starts[2],ry,widths[2],rowH,fmt(r.total)+(daily&&g==='magnitudle'?'/500':''),{fontSize:overall?34:29,fontWeight:700,color:valueColor}));
    if(movement){
      const m=r.monthly, cx=starts[4], cw=widths[4], delta=m?.delta;
      elements.push(txt(starts[3],ry,widths[3],rowH,m?'#'+m.rank:'—',{fontSize:29,fontWeight:600}));
      const color=delta>0?'#70d68e':delta<0?'#ff747c':muted;
      // Draw arrows as vectors so they remain crisp across fonts and platforms.
      if(delta){
        const digits=String(Math.abs(delta)),numberWidth=digits.length*17+4,arrowX=cx+cw/2-(24+5+numberWidth)/2;
        elements.push(box(arrowX,ry+12,24,24,h('svg',{viewBox:'0 0 24 24',width:24,height:24},h('path',{d:delta>0?'M12 21 V3 M4 11 L12 3 L20 11':'M12 3 V21 M4 13 L12 21 L20 13',stroke:color,strokeWidth:3,strokeLinecap:'round',strokeLinejoin:'round',fill:'none'}))));
        elements.push(txt(arrowX+29,ry,numberWidth,rowH,digits,{fontSize:28,fontWeight:700,color}));
      }else elements.push(txt(cx,ry,cw,rowH,m?.delta===null?'Nuevo':'—',{fontSize:25,color}));
    }
    if(details)for(const [v,j] of [[r.victories,3],[r.podiums,4]])elements.push(txt(starts[j],ry,widths[j],rowH,fmt(v),{fontSize:29,fontWeight:600}));
  });
  return {element:box(x,y,w,panelHeight,elements),height:panelHeight};
}
const periodTitles={daily:'RESULTADOS DEL DÍA',monthly:'CLASIFICACIÓN MENSUAL',yearly:'CLASIFICACIÓN ANUAL'};
const longDate=d=>new Intl.DateTimeFormat('es-CL',{dateStyle:'long',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
// Wrap the actual celebration text in a centered, readable header. The
// original message is kept in the text fallback, without duplicating a caption.
function celebrationLines(message){
  const plain=message.replace(/^🏆\s*/u,'').replace(/\s*🎉$/u,'').trim();
  const lines=[];
  let current='';
  for(const word of plain.split(/\s+/u)){
    const parts=Array.from(word);
    while(parts.length>32){
      if(current){lines.push(current);current='';}
      lines.push(parts.splice(0,32).join(''));
    }
    const tail=parts.join('');
    if(current&&Array.from(current+' '+tail).length>32){lines.push(current);current='';}
    current=current?current+' '+tail:tail;
  }
  if(current)lines.push(current);
  return lines;
}
export function leaderboardImageElement(date,period,tables,{celebration=''}={}){
  const title=periodTitles[period];
  if(!title)throw Error('Invalid report period');
  const month=new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  const label=period==='daily'?longDate(date):period==='monthly'?month.charAt(0).toUpperCase()+month.slice(1):date.slice(0,4);
  const rows=g=>(tables[g]||[]).filter(r=>period!=='daily'||r.rank<=3);
  const els=[
    txt(0,15,W,36,'DAILY BOIS',{fontSize:25,fontWeight:700,color:muted,letterSpacing:3}),
    txt(0,50,W,54,title,{fontSize:42,fontWeight:800}),
    txt(0,105,W,37,label,{fontSize:26,color:muted})
  ];
  let y=160;
  if(period!=='daily'&&celebration){
    const lines=celebrationLines(celebration);
    const bannerHeight=Math.max(162,lines.length*72+18);
    const lineHeight=72, textTop=y+(bannerHeight-lines.length*lineHeight)/2;
    els.push(rect(pad,y,full,bannerHeight,'#353129',20));
    lines.forEach((part,i)=>els.push(txt(pad+20,textTop+i*lineHeight,full-40,lineHeight,part,{fontSize:Math.min(60,Math.floor((full-60)/(Math.max(1,Array.from(part).length)*.65))),fontFamily:"Champion Bold",fontWeight:800,color:gold})));
    y+=bannerHeight+gap;
  }
  const overall=makePanel('overall',rows('overall'),pad,y,full,period);
  els.push(overall.element);y+=overall.height+gap;
  for(const pair of [['krillion','magnitudle'],['maptap','orbs']]){
    const n=Math.max(...pair.map(g=>rows(g).length));
    const panels=pair.map((g,i)=>makePanel(g,rows(g),pad+i*(half+gap),y,half,period,n));
    els.push(...panels.map(p=>p.element));y+=panels[0].height+gap;
  }
  const showMovement=period==='daily'&&rows('overall').some(r=>r.monthly!=null);
  const seasonClosing=period!=='daily'&&Boolean(celebration);
  if(!seasonClosing){
    els.push(txt(16,y-4,W-32,31,period==='daily'?'General: puntos de liga · Juegos: puntajes originales':'10 pts por jugar + 10 por cada rival superado',{fontSize:23,color:muted}));
    if(period!=='daily')els.push(txt(16,y+26,W-32,31,'1.º y podios: posiciones generales diarias con rivales',{fontSize:21,color:muted}));
    else if(showMovement)els.push(txt(16,y+26,W-32,31,'Posición mensual al cierre · cambio respecto de ayer',{fontSize:21,color:muted}));
  }
  const height=y+(seasonClosing?10:period==='daily'&&!showMovement?39:70);
  const element=h('div',{style:{display:'flex',position:'relative',backgroundColor:bg,color:fg,width:W,height,fontFamily:'sans-serif'}},els);
  return {element,width:W,height};
}
export async function renderLeaderboardImage(date,period,tables,options){
  const {element,width,height}=leaderboardImageElement(date,period,tables,options);
  // Larger-than-usual rosters receive the full text fallback rather than a truncated board.
  if(height>4096)throw Error('Report image exceeds height limit');
  const fonts=period!=='daily'&&options?.celebration?[
    {name:'Geist',data:readFileSync(join(process.cwd(),'node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf')),weight:400,style:'normal'},
    {name:'Champion Bold',data:inflateSync(Buffer.from(championBoldBase64,'base64')),weight:800,style:'normal'}
  ]:undefined;
  const img=new ImageResponse(element,{width,height,...(fonts?{fonts}:{})});
  return Buffer.from(await img.arrayBuffer());
}
