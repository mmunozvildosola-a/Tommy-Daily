// One vector version of the dashboard's original geometric marks, used on web
// and in server-rendered WhatsApp reports. Not the official game artwork.
import React from 'react';
const h=React.createElement;
export const markColors={krillion:'#ef6265',magnitudle:'#56b862',maptap:'#46a9ed',orbs:'#b35bd0'};
const orbColors=['#ff941c','#56b862','#46a9ed','#b35bd0'];
function arc(start,end){
 const p=a=>[13+11.15*Math.cos((a-90)*Math.PI/180),13+11.15*Math.sin((a-90)*Math.PI/180)];
 const [x,y]=p(start),[xx,yy]=p(end);
 return `M ${x} ${y} A 11.15 11.15 0 0 1 ${xx} ${yy}`;
}
export function GameMark({game,size=26,surface='#202422'}){
 const c=markColors[game];
 let parts;
 if(game==='krillion')parts=[
  h('path',{key:'body',d:'M20.3 9.3 A7.5 6 0 1 0 20.3 17.7',fill:'none',stroke:c,strokeWidth:5,transform:'rotate(-25 15 13.5)'}),
  h('path',{key:'tail',d:'M1 15 L10 17 L7.2 24 L4.9 20Z',fill:c}),
  h('path',{key:'antenna',d:'M16 1 H20 Q25 1 25 7',fill:'none',stroke:c,strokeWidth:1.7,transform:'rotate(-25 20 4)'}),
  h('circle',{key:'eye',cx:18.75,cy:9.25,r:1.25,fill:surface})
 ];
 else if(game==='magnitudle')parts=[
  h('rect',{key:'small',x:2,y:13,width:7,height:8,rx:1,fill:c,fillOpacity:.30,stroke:c,strokeWidth:2}),
  h('rect',{key:'large',x:13,y:2,width:11,height:19,rx:1,fill:c,fillOpacity:.55,stroke:c,strokeWidth:2}),
  h('path',{key:'arrow',d:'M2 3 H10 V11',stroke:c,strokeWidth:2,fill:'none',transform:'rotate(-15 6 7)'})
 ];
 else if(game==='maptap')parts=[
  h('circle',{key:'outer',cx:13,cy:13,r:11.5,fill:c,fillOpacity:.13,stroke:c,strokeWidth:2}),
  h('ellipse',{key:'meridian',cx:13,cy:13,rx:5.5,ry:11.5,fill:'none',stroke:c,strokeWidth:1.3}),
  h('path',{key:'latitude',d:'M2 11 H24',stroke:c,strokeWidth:1.5}),
  h('path',{key:'pin',d:'M17.5 14.5 C16 12.2 13.4 10.1 13.4 7.5 A4.7 4.7 0 1 1 22.8 7.5 C22.8 10.1 19.7 12.9 17.5 14.5Z',fill:c,stroke:surface,strokeWidth:1})
 ];
 else parts=orbColors.map((color,i)=>h('path',{key:i,d:arc(i*90-42,i*90+41),stroke:color,strokeWidth:3.7,fill:'none'}));
 return h('svg',{width:size,height:size,viewBox:'0 0 26 26','aria-hidden':true,style:{flexShrink:0,display:'block'}},parts);
}
