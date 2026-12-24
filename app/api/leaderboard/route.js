import {db,member,bearer,today,fail,getDashboard,HttpError} from '../../../lib/server.js';
import {periods} from '../../../lib/rank.js';
export const dynamic='force-dynamic';
export async function GET(request){
  try{
    const client=db();
    const memberRow=bearer(request)?await member(request,client):null;
    const player=memberRow?.published?{id:memberRow.public_id,name:memberRow.name}:null;
    const period=new URL(request.url).searchParams.get('period')||'monthly';
    if(!periods.includes(period)) throw new HttpError(400,'Período no válido.');
    return Response.json({...await getDashboard(client,today(),period),player},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return fail(e)}
}
