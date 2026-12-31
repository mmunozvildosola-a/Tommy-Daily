import {db,today,fail,HttpError,playerOverall,overallFor} from '../../../../lib/server.js';
import {profileStats} from '../../../../lib/profile.js';
import {seasonAwards} from '../../../../lib/season-awards.js';
export const dynamic='force-dynamic';
export async function GET(request,{params}){
  try{
    const {id}=await params;
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new HttpError(404,'Jugador no encontrado.');
    const client=db(), date=today();
    const {data:player,error}=await client.from('players').select('public_id,name').eq('public_id',id).eq('published',true).maybeSingle();
    if(error)throw error;
    if(!player)throw new HttpError(404,'Jugador no encontrado.');
    const results=[];
    for(let start=0;;start+=500){
      const {data,error}=await client.rpc('player_profile_with_history',{p_public_id:id,p_end:date}).order('played_on').order('game').range(start,start+499);
      if(error)throw error;
      results.push(...data);
      if(data.length<500)break;
    }
    const [overall,awards]=await Promise.all([playerOverall(client,id,date),seasonAwards(results,id,date,(period,end)=>overallFor(client,period,end))]);
    return Response.json({...profileStats(player,results,date),overall,awards},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return fail(e)}
}
