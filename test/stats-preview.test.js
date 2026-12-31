import test from 'node:test';
import assert from 'node:assert/strict';
import {sendStatsPreview,validStatsPreview} from '../lib/report.js';
import {statsReplyForPlayer} from '../lib/stats-reply.js';

const date='2026-12-31',now=()=>new Date('2026-12-31T15:00:00Z'),requestId=date+'-0123456789ab',playerId='12345678-1234-1234-1234-123456789abc';
const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
test('preview sends one image exclusively to the test group, with a tomorrow and provisional label',async()=>{
 let marked=false,calls=0,sends=0;
 const opts={now,requestId,playerId,baseUrl:'https://example.invalid',token:'test',productionGroup:'1@g.us',testGroup:'2@g.us',
 alreadyAttempted:async()=>marked,reserve:async()=>{if(marked)return false;marked=true;return true;},
 fetcher:async(url,{body})=>{calls++;assert.deepEqual(JSON.parse(body),{groupId:'2@g.us',action:'statsPreview',requestId,playerId});return {ok:true,json:async()=>({status:'reply',image:{mimeType:'image/png',base64:png.toString('base64')}})};},
 sendImage:async(group,image,caption)=>{sends++;assert.equal(group,'2@g.us');assert.deepEqual(image,png);assert.match(caption,/2027-01-01/);assert.match(caption,/provisionales/);}};
 assert.equal(await sendStatsPreview({...opts,testGroup:opts.productionGroup}),false);
 assert.equal(await sendStatsPreview({...opts,requestId:'2026-12-30-0123456789ab'}),false);
 assert.equal(await sendStatsPreview({...opts,playerId:'invalid'}),false);
 assert.equal(await sendStatsPreview(opts),true);
 assert.equal(await sendStatsPreview(opts),false);
 assert.equal(calls,1);assert.equal(sends,1);
 assert.equal(validStatsPreview(requestId,playerId,date),true);
});
test('preview uses actual historical rows only, reset stats, and official end-of-season results',async()=>{
 const player={public_id:playerId,name:'Example'};
 const rows=[{game:'krillion',played_on:date,score:400,opponents:[]}];
 const client={rpc(name,args){
   if(name==='player_profile_with_history'){assert.equal(args.p_end,date);return {order(){return this},range:async()=>({data:rows})};}
   assert.equal(name,'overall_leaderboard_rows');assert.equal(args.p_end,date);
   return Promise.resolve({data:[{player_id:playerId,name:player.name,total:10,victories:0,podiums:0}]});
 }};
 const result=await statsReplyForPlayer({client,player,date:'2027-01-01',dataEnd:date,renderer:async(profile)=>{
  assert.equal(profile.periods.yearly.games.krillion.played,0);
  assert.equal(profile.periods.monthly.games.krillion.played,0);
  assert.equal(profile.periods.alltime.games.krillion.played,1);
  assert.deepEqual(profile.awards.map(a=>[a.key,a.rank]),[['2026',1],['2026-12',1]]);
  return png;
 }});
 assert.ok(result.image);
});
