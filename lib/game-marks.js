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
  // A compact, original shrimp silhouette: two antennae, curved shell, tail fan.
  h('path',{key:'antennae',d:'M7.4 11.1 C1.6 8.2 3.8 2.7 10.8 2.1 Q14.9 1.4 17.7 3.3 M8.5 10.8 Q6.9 5.2 15.4 5.2',fill:'none',stroke:'#f35a78',strokeWidth:1.45,strokeLinecap:'round'}),
  h('path',{key:'tail',d:'M11.8 21.2 Q8.8 20.8 6.1 17.8 Q5.8 21.6 9.4 23.4 Q6.5 23 5.2 23.8 Q9.4 26.1 13.2 24.2Z',fill:'#eb3560',stroke:'#a82849',strokeWidth:.65,strokeLinejoin:'round'}),
  h('path',{key:'legs',d:'M11.9 13.8 Q8.4 17.1 9.6 18.4 M14.1 14.7 Q10.7 18.1 12.1 19.2 M16.1 15.7 Q13.4 18.7 14.8 19.4',fill:'none',stroke:'#e64363',strokeWidth:1.1,strokeLinecap:'round'}),
  h('path',{key:'shell',d:'M12 9.7 C17.8 8.7 23.3 12.1 23.3 17.3 C23.3 22.5 18.1 25.2 12 24.2 L11.2 21.1 C15.7 21.5 18.3 19.4 17.4 16.7 Q16.6 14.6 11.8 14.2Z',fill:'#f04565',stroke:'#ac274b',strokeWidth:.8,strokeLinejoin:'round'}),
  h('path',{key:'segments',d:'M16.3 10.2 Q15.1 13.5 16.5 15.6 M20.3 12.3 Q18.5 15.6 17.7 16.9 M23 17.3 Q20.2 18.4 17.9 18.1 M20.8 22.2 Q17.8 21.8 16.8 20.7 M16.6 24 Q14.5 23 14.1 21.2',fill:'none',stroke:'#b7294c',strokeWidth:.9,strokeLinecap:'round'}),
  h('path',{key:'shell-light',d:'M17.1 11.4 Q19.4 12 20.6 13.2 M21 15.4 L21.4 16.6 M20.5 19.9 L19.5 20.6 M15.8 22.7 L14.5 22.7',fill:'none',stroke:'#ff8c9d',strokeWidth:1.15,strokeLinecap:'round'}),
  h('path',{key:'head',d:'M3 11.9 L7.9 10.2 Q10.6 8.4 14.2 9.1 Q17.5 9.7 16.4 13.4 Q15.5 16.3 11.8 16.1 Q8.8 15.8 6.4 13.5Z',fill:'#ff647f',stroke:'#b6294d',strokeWidth:.8,strokeLinejoin:'round'}),
  h('path',{key:'head-highlight',d:'M8.6 10.7 Q11.9 9.9 14.2 10.5',fill:'none',stroke:'#ffadba',strokeWidth:1.2,strokeLinecap:'round'}),
  h('circle',{key:'eye',cx:8.9,cy:12.2,r:1.05,fill:'#34152c'}),
  h('circle',{key:'eye-light',cx:8.62,cy:11.9,r:.28,fill:'#ffd5db'})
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
