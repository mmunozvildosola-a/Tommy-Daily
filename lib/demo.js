import {games,shift} from './games.js';
export const demoPlayer='demo-me';
const people=[['demo-a','Jugador 1'],['demo-me','Jugador 2'],['demo-b','Jugador 3'],['demo-c','Jugador 4'],['demo-d','Jugador 5']];
export function demoResults(today){
  const rows=[];
  for(let d=1;d<=25;d++){
    const date=shift(today,-d);
    for(const [i,[player,name]] of people.entries()){
      if((d+i)%7===0)continue;
      for(const [j,game] of Object.keys(games).entries()){
        const salt=(d*97+i*51+j*37)%100;
        const score=game==='orbs'?5+salt%8:game==='krillion'?250+salt*7:game==='maptap'?750+salt*2:150+salt*3;
        rows.push({game,date,puzzle:date,player,name,score});
      }
    }
  }
  return rows;
}
export function samples(date){
  const monthDay=new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'});
  const year=date.slice(0,4);
  const delta=Math.round((Date.parse(date)-Date.parse('2026-12-24'))/86400000);
  return {
    orbs:'Daily Orbs\n'+monthDay+' '+year+'\n7 orbs earned · 12 hearts lost',
    krillion:'Krillion #'+(162+delta)+' 🦐\n360\n🐟🐟',
    maptap:'www.maptap.gg '+monthDay+'\n86 94 94 92 90\nFinal score: 914',
    magnitudle:'Size It Up #'+(137+delta)+'\n\nScore: 124/500\n\nhttps://magnitudle.com/size-it-up'
  };
}
