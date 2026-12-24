import {parse,defaults,validDate,shift} from './games.js';
export function validateSubmission(text,date,{anchors=defaults,ocr=false}={}){
  if(typeof text!=='string'||text.length>12000||!validDate(date)) return {error:'Texto o fecha no válidos.'};
  const scores=parse(text,{today:date,anchors,ocr});
  if(scores.length!==1) return {error:'Comparte un solo resultado reconocible.'};
  const score=scores[0];
  if(score.date<shift(date,-30)) return {error:'Resultado de hace más de 30 días. Consulta al administrador.'};
  return {score};
}
