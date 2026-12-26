import test from 'node:test';
import assert from 'node:assert/strict';
import {commands,commandReply,formatLeaderboard,formatStats,formatRecords,findStatsPlayer} from '../lib/commands.js';
import {POST} from '../app/api/gateway/route.js';
const date='2026-12-24';
const rows=[{rank:1,id:'mine',name:'Mi Alias',total:19,played:2,average:9.5,best:10},{rank:2,id:'other',name:'Otro',total:12,played:1,average:12,best:12},{rank:3,id:'third',name:'Tres',total:8,played:1,average:8,best:8},{rank:4,id:'fourth',name:'Cuatro',total:7,played:1,average:7,best:7}];
const leaderboard={orbs:rows};
const scopes={monthly:leaderboard,yearly:leaderboard,alltime:leaderboard};
test('help documents all available commands and web points to public dashboard',async()=>{
 const help=await commandReply({command:'help'});
 for(const c of [...commands,'register','registro'])assert.ok(help.includes('!'+c));
 assert.match(await commandReply({command:'web'}),/https:\/\/tommy-daily\.vercel\.app/);
});
test('monthly and yearly show all rankings while daily remains top three',()=>{
 for(const p of ['monthly','yearly'])assert.match(formatLeaderboard(date,p,leaderboard),/4\. Cuatro — 7 pts/);
 assert.doesNotMatch(formatLeaderboard(date,'daily',leaderboard),/Cuatro/);
 assert.match(formatLeaderboard(date,'daily',leaderboard),/Mi Alias — 19 orbs/);
});
test('stats includes only the exact player and native units, records show single-game highs',()=>{
 const out=formatStats({name:'Mi Alias',public_id:'mine'},scopes);
 assert.doesNotMatch(out,/Otro|other|Cuatro|mine/);
 assert.match(out,/Mes: 2 partidas · Avg 9,5 · mejor 10/);
 assert.match(out,/Año: 2 partidas · Avg 9,5 · mejor 10/);
 assert.doesNotMatch(out,/Histórico:|#1|19 orbs|prom\./);
 const r=formatRecords(scopes);
 assert.match(r,/Mes: 12 orbs — Otro/);
 assert.doesNotMatch(r,/19 orbs/);
});
function fakeClient(mapped,legacy,profile){
 return {from(table){
   return {select(){return {in(col,ids){assert.deepEqual(ids,['1@lid','2@s.whatsapp.net']);return Promise.resolve({data:table==='whatsapp_identities'?mapped:legacy})},eq(col,id){assert.equal(id,'player');return {maybeSingle:async()=>({data:profile})}}}}};
 }};
}
test('stats resolves private identities without matching aliases, denies ambiguity, no automatic registration',async()=>{
 const player={name:'Mi Alias',public_id:'mine',published:true};
 for(const [mapped,legacy,expected] of [
   [[{player_id:'player'}],[{id:'player'}],player],
   [[{player_id:'player'}],[{id:'someone-else'}],null],
   [[],[],null],
 ])assert.deepEqual(await findStatsPlayer(fakeClient(mapped,legacy,player),'1@lid','2@s.whatsapp.net'),expected);
 assert.equal(await findStatsPlayer(fakeClient([{player_id:'player'}],[],{...player,published:false}),'1@lid','2@s.whatsapp.net'),null);
 const message=await commandReply({command:'stats',client:fakeClient([],[],null),date,senderId:'1@lid',alternateSenderId:'2@s.whatsapp.net'});
 assert.match(message,/!register Nombre/);
});
test('command endpoint validates bearer, group, sender and exact command',async()=>{
 const token='a'.repeat(40), group='123@g.us';
 const old={token:process.env.GATEWAY_TOKEN,group:process.env.WHATSAPP_GROUP_ID};
 process.env.GATEWAY_TOKEN=token;process.env.WHATSAPP_GROUP_ID=group;
 const req=(payload,key=token)=>new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer '+key},body:JSON.stringify({action:'command',command:'help',groupId:group,senderId:'1@lid',...payload})});
 try{
   assert.equal((await POST(req({},'bad'))).status,401);
   assert.equal((await POST(req({groupId:'999@g.us'}))).status,403);
   assert.equal((await POST(req({senderId:'invalid'}))).status,400);
   assert.equal((await POST(req({command:'not-a-command'}))).status,400);
   const response=await POST(req({}));
   assert.equal(response.status,200);assert.match((await response.json()).text,/!stats/);
 }finally{
   if(old.token===undefined)delete process.env.GATEWAY_TOKEN;else process.env.GATEWAY_TOKEN=old.token;
   if(old.group===undefined)delete process.env.WHATSAPP_GROUP_ID;else process.env.WHATSAPP_GROUP_ID=old.group;
 }
});
