// Extra detail is optional; malformed detail never changes an accepted native score.
export function parseRounds(text,result){
  if(!result||typeof text!=='string')return null;
  const s=text.replace(/\r/g,'');
  let scores;
  if(result.game==='maptap'){
    const match=s.match(/(?:^|\n)\s*(?:https?:\/\/)?(?:www\.)?maptap\.gg\/?[^\n]*\n([^\n]+)\n\s*Final\s+score\s*:/i);
    scores=match?.[1].match(/\d+/g)?.map(Number);
  }else if(result.game==='magnitudle'){
    const match=s.match(/Score\s*:\s*\d+\s*\/\s*500\s*\n\s*([^\n]+)\n([^\n]+)\n([^\n]+)\n([^\n]+)\n([^\n]+)/i);
    scores=match?.slice(1).map(line=>Number(line.match(/(\d+)\s*$/)?.[1]));
  }else return null;
  if(scores?.length!==5||!scores.every(n=>Number.isInteger(n)&&n>=0&&n<=100))return null;
  const weights=result.game==='maptap'?[1,1,2,3,3]:[1,1,1,1,1];
  return scores.reduce((total,n,i)=>total+n*weights[i],0)===result.score?scores:null;
}
