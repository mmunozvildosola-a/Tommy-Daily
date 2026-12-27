import {shift,validDate} from './games.js';

export function resolveDashboardDate(period,requested,today){
  if(requested===null||requested===undefined)return today;
  if(period!=='daily'||!validDate(requested)||requested>today)return null;
  return requested;
}
export function adjacentDate(date,offset,available,today){
  const next=shift(date,offset);
  return next&&next<=today&&available.has(next)?next:null;
}
export function shiftMonth(month,offset){
  const d=new Date(month+'-01T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth()+offset);
  return d.toISOString().slice(0,7);
}
export function monthCells(month){
  const first=month+'-01';
  const leading=(new Date(first+'T12:00:00Z').getUTCDay()+6)%7;
  const length=Number(shift(shiftMonth(month,1)+'-01',-1).slice(8));
  return [...Array(leading).fill(null),...Array.from({length},(_,i)=>shift(first,i))];
}
export const dateLabel=date=>new Date(date+'T12:00:00Z').toLocaleDateString('es-CL',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
export const monthLabel=month=>new Date(month+'-01T12:00:00Z').toLocaleDateString('es-CL',{month:'long',year:'numeric',timeZone:'UTC'});
