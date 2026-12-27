import test from 'node:test';
import assert from 'node:assert/strict';
import {closingPeriod,closingCelebration,reportTick} from '../lib/report.js';
import {leaderboardReply} from '../lib/leaderboard-reply.js';
const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
const image={mimeType:'image/png',base64:png.toString('base64')};
test('calendar selects exactly one report, with year end precedence and leap years',()=>{
 for(const [day,period] of [
  ['2026-12-27','daily'],['2026-12-30','daily'],['2026-12-31','yearly'],['2027-01-01','daily'],
  ['2027-01-31','monthly'],['2027-02-28','monthly'],['2028-02-28','daily'],['2028-02-29','monthly'],
  ['2027-04-30','monthly'],['2027-11-30','monthly'],['2027-12-31','yearly']
 ])assert.equal(closingPeriod(day),period);
 assert.throws(()=>closingPeriod('2027-02-29'));
});
test('celebration uses all overall winners, handles ties and excludes lower ranked players',()=>{
 const rows=[{name:'A',rank:1},{name:'B',rank:1},{name:'C',rank:3}];
 assert.match(closingCelebration('2026-12-31','yearly',rows),/¡A y B ganaron el año 2026!/);
 assert.match(closingCelebration('2027-02-28','monthly',[rows[0],rows[2]]),/¡A ganó la liga de febrero de 2027!/);
 assert.doesNotMatch(closingCelebration('2026-12-31','yearly',rows),/\bC\b/);
 assert.equal(closingCelebration('2026-12-30','daily',rows),'');
 assert.match(closingCelebration('2026-12-31','yearly',[]),/Sin resultados/);
});
test('automatic monthly/yearly report has full ranking and winner caption; command report does not',async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push(name);return {data:name==='overall_leaderboard_rows'?[{player_id:'a',name:'A',total:100,victories:2,podiums:3},{player_id:'b',name:'B',total:100,victories:1,podiums:3}]:[]}}};
 for(const [date,command] of [['2026-12-31','yearly'],['2027-02-28','monthly']]){
  calls.length=0;
  const opts={date,command,client,renderer:async(_d,p,t)=>{assert.equal(p,command);assert.equal(t.overall.length,2);assert.ok(t.overall.every(r=>!r.monthly));return png}};
  const auto=await leaderboardReply({...opts,closing:true});
  assert.match(auto.caption,/A y B ganaron/);assert.ok(auto.text.startsWith(auto.caption));assert.equal(auto.image.mimeType,'image/png');
  assert.deepEqual(calls.sort(),['league_leaderboard_rows','overall_leaderboard_rows']);
  const manual=await leaderboardReply(opts);assert.equal(manual.caption,undefined);assert.doesNotMatch(manual.text,/ganaron/);
  const fallback=await leaderboardReply({...opts,closing:true,renderer:async()=>{throw Error('test')}});
  assert.ok(fallback.text.startsWith(auto.caption));assert.equal(fallback.image,undefined);
 }
});
test('period closing worker sends caption in the same image at 23:59 Chile, never a second message',async()=>{
 for(const [date,time] of [['2026-12-31','2027-01-01T02:59:00Z'],['2027-06-30','2027-07-01T03:59:00Z']]){
  const sent=[],actions=[];
  const caption='🏆 ¡Ganador!';
  const opts={baseUrl:'https://example.test',token:'fake',groupId:'group',now:()=>new Date(time),fetcher:async(_u,opts)=>{const p=JSON.parse(opts.body);actions.push(p.action);return Response.json(p.action==='claim'?{claimId:'claim',date,period:closingPeriod(date),image,caption,text:caption+'\nReport'}:{status:'sent'})},sendText:async()=>assert.fail('must not send another message'),sendImage:async(...args)=>sent.push(args)};
  assert.equal(await reportTick(opts),'sent');
  assert.deepEqual(actions,['claim','ack']);assert.deepEqual(sent,[['group',png,caption]]);
  sent.length=0;actions.length=0;
  assert.equal(await reportTick({...opts,now:()=>new Date(Date.parse(time)-1000)}),'expired');
  assert.deepEqual(actions,['claim']);assert.equal(sent.length,0);
 }
});
