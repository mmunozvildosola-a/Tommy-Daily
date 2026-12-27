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
 assert.match(closingCelebration('2027-02-28','monthly',[rows[0],rows[2]]),/¡A ganó la liga de Febrero de 2027!/);
 assert.doesNotMatch(closingCelebration('2026-12-31','yearly',rows),/\bC\b/);
 assert.equal(closingCelebration('2026-12-30','daily',rows),'');
 assert.match(closingCelebration('2026-12-31','yearly',[]),/Sin resultados/);
});
test('automatic monthly/yearly report has full ranking and winner image header; command report does not',async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push(name);return {data:name==='overall_leaderboard_rows'?[{player_id:'a',name:'A',total:100,victories:2,podiums:3},{player_id:'b',name:'B',total:100,victories:1,podiums:3}]:[]}}};
 for(const [date,command] of [['2026-12-31','yearly'],['2027-02-28','monthly']]){
  calls.length=0;
  let celebration;
  const opts={date,command,client,renderer:async(_d,p,t,options)=>{celebration=options.celebration;assert.equal(p,command);assert.equal(t.overall.length,2);assert.ok(t.overall.every(r=>!r.monthly));return png}};
  const auto=await leaderboardReply({...opts,closing:true});
  assert.match(celebration,/A y B ganaron/);const heading=celebration;assert.ok(auto.text.startsWith(heading));assert.equal(auto.caption,undefined);assert.equal(auto.image.mimeType,'image/png');
  assert.deepEqual(calls.sort(),['league_leaderboard_rows','overall_leaderboard_rows']);
  const manual=await leaderboardReply(opts);assert.equal(manual.caption,undefined);assert.equal(celebration,'');assert.doesNotMatch(manual.text,/ganaron/);
  const fallback=await leaderboardReply({...opts,closing:true,renderer:async()=>{throw Error('test')}});
  assert.ok(fallback.text.startsWith(heading));assert.equal(fallback.image,undefined);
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

import {sendClosingPreviews} from '../lib/report.js';
import {POST as reportRoute} from '../app/api/gateway/report/route.js';
test('authorized rehearsal sends three labeled reports only to test group, never claims schedule, repeat suppressed',async()=>{
 const requestId='2026-12-27-123456abcdef',testGroup='555@g.us',productionGroup='123@g.us',sent=[],calls=[],marks=new Set();
 const opts={requestId,testGroup,productionGroup,token:'x',baseUrl:'https://example.test',now:()=>new Date('2026-12-27T16:00:00Z'),alreadyAttempted:async p=>marks.has(p),reserve:async p=>{if(marks.has(p))return false;marks.add(p);return true},fetcher:async(_u,o)=>{const p=JSON.parse(o.body);calls.push(p);assert.equal(p.groupId,testGroup);return Response.json(p.action==='preview'?{status:'reply',text:'fallback',image,caption:p.period==='daily'?undefined:'champion'}:{status:'sent'})},sendImage:async(...args)=>sent.push(args),sendText:async()=>assert.fail('unexpected text')};
 assert.deepEqual(await sendClosingPreviews(opts),['daily','monthly','yearly']);
 assert.equal(sent.length,3);assert.ok(sent.every(([id,b,c])=>id===testGroup&&b.equals(png)&&c.includes('PRUEBA')));
 assert.deepEqual(calls.map(p=>p.action),['preview','previewAck','preview','previewAck','preview','previewAck']);
 assert.deepEqual(await sendClosingPreviews(opts),[]);assert.equal(sent.length,3);
 assert.deepEqual(await sendClosingPreviews({...opts,testGroup:productionGroup}),[]);
 assert.deepEqual(await sendClosingPreviews({...opts,requestId:'2026-12-26-123456abcdef'}),[]);
 marks.clear();sent.length=0;calls.length=0;
 assert.deepEqual(await sendClosingPreviews({...opts,periods:['monthly','yearly']}),['monthly','yearly']);
 assert.deepEqual(calls.map(p=>p.period),['monthly','monthly','yearly','yearly']);
 assert.equal(sent.length,2);assert.ok(sent.every(([id])=>id===testGroup));
 marks.clear();sent.length=0;calls.length=0;
 assert.deepEqual(await sendClosingPreviews({...opts,periods:['monthly','invalid']}),[]);
 assert.deepEqual(await sendClosingPreviews({...opts,periods:[]}),[]);
 assert.equal(calls.length,0);assert.equal(sent.length,0);
});
test('preview API rejects production group or wrong credentials before accessing the database',async()=>{
 const keys=['GATEWAY_TOKEN','WHATSAPP_GROUP_ID','WHATSAPP_TEST_GROUP_ID'],old=keys.map(k=>process.env[k]);
 Object.assign(process.env,{GATEWAY_TOKEN:'a'.repeat(40),WHATSAPP_GROUP_ID:'123@g.us',WHATSAPP_TEST_GROUP_ID:'555@g.us'});
 const req=(group,token='a'.repeat(40))=>new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({action:'preview',groupId:group,requestId:'2026-12-27-123456abcdef',period:'yearly'})});
 try{assert.equal((await reportRoute(req('123@g.us'))).status,403);assert.equal((await reportRoute(req('999@g.us'))).status,403);assert.equal((await reportRoute(req('555@g.us','bad'))).status,401);}
 finally{keys.forEach((k,i)=>old[i]===undefined?delete process.env[k]:process.env[k]=old[i]);}
});
