import {createClient} from '@supabase/supabase-js';
import {timingSafeEqual} from 'node:crypto';
import {dayAt,shift} from './games.js';
import {rank,span,groupRecords,isLeaguePeriod} from './rank.js';
export class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
export const fail=e=>Response.json({error:e instanceof HttpError?e.message:'Error del servicio. Revisa la configuración.'},{status:e instanceof HttpError?e.status:500});
export const today=()=>dayAt(new Date(),'America/Santiago');
export function db(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SECRET_KEY;
  if(!url||!key) throw new HttpError(503,'Supabase no está configurado.');
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export function bearer(request){return request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]||''}
export async function member(request,client){
  const token=bearer(request);
  if(!token) throw new HttpError(401,'Inicia sesión.');
  const {data,error}=await client.auth.getUser(token);
  if(error||!data.user) throw new HttpError(401,'Vuelve a iniciar sesión.');
  const {data:player,error:err}=await client.from('players').select('id,name,public_id,published').eq('auth_user_id',data.user.id).maybeSingle();
  if(err) throw err;
  if(!player) throw new HttpError(403,'Solicita al administrador habilitar tu cuenta.');
  return player;
}
export function anchors(){
  return {krillion:{date:process.env.KRILLION_ANCHOR_DATE||'2026-12-24',number:Number(process.env.KRILLION_ANCHOR_NUMBER||162)},magnitudle:{date:process.env.MAGNITUDLE_ANCHOR_DATE||'2026-12-24',number:Number(process.env.MAGNITUDLE_ANCHOR_NUMBER||137)}};
}
export function gatewayAuthorized(request){
  const b=Buffer.from(bearer(request));
  return [process.env.GATEWAY_TOKEN,process.env.RAILWAY_GATEWAY_TOKEN].some(expected=>{
    const a=Buffer.from(expected||'');
    return a.length>=32&&a.length===b.length&&timingSafeEqual(a,b);
  });
}
export async function body(request){
  if(Number(request.headers.get('content-length')||0)>20000) throw new HttpError(413,'Solicitud demasiado grande.');
  const value=await request.text();
  if(value.length>20000) throw new HttpError(413,'Solicitud demasiado grande.');
  try{return JSON.parse(value)}catch{throw new HttpError(400,'JSON no válido.')}
}
export async function storeScore(client,player,score,source,rounds=null){
  const {data,error}=await client.rpc(rounds?'register_score_rounds':'register_score',{p_player:player,p_game:score.game,p_date:score.date,p_puzzle:score.puzzle,p_score:score.score,p_source:source,...(rounds?{p_rounds:rounds}:{})});
  if(error) throw error;
  return data;
}
export async function tableFor(client,period,date){
  const [start,end]=span(period,date);
  const {data,error}=await client.rpc(period==='alltime'?'historical_leaderboard_rows':isLeaguePeriod(period)?'league_leaderboard_rows':'leaderboard_rows',{p_start:start,p_end:end});
  if(error) throw error;
  const grouped={orbs:[],krillion:[],maptap:[],magnitudle:[]};
  for(const row of data) if(Object.hasOwn(grouped,row.game)) grouped[row.game].push({id:row.player_id,name:row.name,total:Number(row.total),played:Number(row.played),average:Number(row.average),best:Number(row.best),...(period==='alltime'?{victories:Number(row.victories),podiums:Number(row.podiums)}:{})});
  return Object.fromEntries(Object.entries(grouped).map(([g,rows])=>[g,rank(rows,period)]));
}
export async function overallFor(client,period,date){
  const [start,end]=span(period,date);
  const {data,error}=await client.rpc('overall_leaderboard_rows',{p_start:start,p_end:end});
  if(error)throw error;
  return rank(data.map(r=>({id:r.player_id,name:r.name,total:Number(r.total),victories:Number(r.victories),podiums:Number(r.podiums)})),'daily');
}
export async function reportTables(client,period,date){
  const [tables,overall]=await Promise.all([tableFor(client,period,date),overallFor(client,period,date)]);
  return {...tables,overall};
}
// Compare cumulative overall standings within the same calendar month.
export async function monthlyRankMovement(client,date,dailyRows){
  const previousDay=shift(date,-1);
  const [current,previous]=await Promise.all([overallFor(client,'monthly',date),date.endsWith('-01')?Promise.resolve([]):overallFor(client,'monthly',previousDay)]);
  const now=new Map(current.map(r=>[r.id,r.rank])), before=new Map(previous.map(r=>[r.id,r.rank]));
  return dailyRows.map(r=>now.has(r.id)?{...r,monthly:{rank:now.get(r.id),delta:before.has(r.id)?before.get(r.id)-now.get(r.id):null}}:r);
}
export async function playerOverall(client,id,date){
  const periods=['monthly','yearly'];
  return Object.fromEntries(await Promise.all(periods.map(async period=>{
    const board=await overallFor(client,period,date);
    const row=board.find(r=>r.id===id);
    return [period,row?{rank:row.rank,total:row.total,victories:row.victories,podiums:row.podiums}:{rank:null,total:0,victories:0,podiums:0}];
  })));
}
export async function getDashboard(client,date,period){
  const keys=[...new Set([period,'monthly','yearly','alltime'])];
  const [entries,overall]=await Promise.all([Promise.all(keys.map(async p=>[p,await tableFor(client,p,date)])),period==='alltime'?Promise.resolve([]):overallFor(client,period,date)]);
  const tables=Object.fromEntries(entries);
  return {date,period,tables:tables[period],overall,records:Object.fromEntries(['monthly','yearly','alltime'].map(p=>[p,groupRecords(tables[p])]))};
}

export async function getAvailableDates(client,date){
  const {data,error}=await client.rpc('dashboard_available_dates',{p_end:date});
  if(error)throw error;
  return data||[];
}
