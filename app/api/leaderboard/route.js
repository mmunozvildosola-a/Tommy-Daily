import {db,member,bearer,today,fail,getDashboard,getAvailableDates,HttpError} from '../../../lib/server.js';
import {resolveDashboardDate} from '../../../lib/calendar.js';
import {periods} from '../../../lib/rank.js';
export const dynamic='force-dynamic';
export async function GET(request){
  try{
    const client=db();
    const memberRow=bearer(request)?await member(request,client):null;
    const player=memberRow?.published?{id:memberRow.public_id,name:memberRow.name}:null;
    const params=new URL(request.url).searchParams;
    const period=params.get('period')||'daily';
    if(!periods.includes(period)) throw new HttpError(400,'Período no válido.');
    const current=today(),date=resolveDashboardDate(period,params.get('date'),current);
    if(!date)throw new HttpError(400,'Fecha no válida.');
    const [dashboard,availableDates]=await Promise.all([getDashboard(client,date,period),period==='daily'?getAvailableDates(client,current):Promise.resolve([])]);
    return Response.json({...dashboard,today:current,availableDates,player},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return fail(e)}
}
