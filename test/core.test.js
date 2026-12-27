import test from 'node:test';
import assert from 'node:assert/strict';
import {parse,dayAt} from '../lib/games.js';
import {validateSubmission} from '../lib/submission.js';
import {summarize,groupRecords,saveMemory,span} from '../lib/rank.js';
import {demoResults,samples} from '../lib/demo.js';
import {gatewayAuthorized} from '../lib/server.js';
const day='2026-12-24';
for(const [game,score] of Object.entries({orbs:7,krillion:360,maptap:914,magnitudle:124}))test('parse '+game,()=>{
  const r=validateSubmission(samples(day)[game],day);
  assert.equal(r.score.game,game);assert.equal(r.score.score,score);assert.equal(r.score.date,day);
});
test('native orbs ignores hearts; OCR without title works',()=>{
  assert.deepEqual(validateSubmission('December 24 2026\n7 orbs earned - 12 hearts lost',day,{ocr:true}).score,{game:'orbs',date:day,puzzle:day,score:7});
});
test('reject unrecognized results, invalid scores, future dates, very late results',()=>{
  for(const text of ['Connections\nPuzzle #1292','Size It Up #137\nScore: 501/500','Krillion #163\n360','Krillion #100\n1','Daily Orbs\nDecember 24 2026\n13 orbs earned'])assert.ok(validateSubmission(text,day).error,text);
});
test('ties use total only, stats independent',()=>{
  const rows=[{player:'a',name:'A',game:'orbs',date:'2026-12-23',score:3},{player:'a',name:'A',game:'orbs',date:day,score:7},{player:'b',name:'B',game:'orbs',date:day,score:10},{player:'c',name:'C',game:'orbs',date:'2025-12-24',score:12}];
  const m=summarize(rows,'monthly',day);
  assert.deepEqual(m.orbs.map(r=>[r.rank,r.total,r.average,r.best]),[[1,20,5,7],[1,20,10,10]]);
  assert.equal(groupRecords(m).orbs.best,10);
  assert.deepEqual(groupRecords(m).orbs.players,['B']);
  assert.equal(summarize(rows,'alltime',day).orbs[0].name,'B');
});
test('duplicates and conflicts preserve original',()=>{
  const score=parse(samples(day).orbs,{today:day})[0];
  const r=saveMemory([],'p','P',score);
  assert.equal(r.status,'saved');
  assert.equal(saveMemory(r.rows,'p','P',score).status,'duplicate');
  const conflict=saveMemory(r.rows,'p','P',{...score,score:9});
  assert.equal(conflict.status,'conflict');assert.equal(conflict.rows[0].score,7);
});
test('local date and period boundaries',()=>{
  assert.equal(dayAt(new Date('2026-12-25T02:59:00Z')),day);
  assert.deepEqual(span('monthly',day),['2026-12-01',day]);
  assert.deepEqual(span('yearly',day),['2026-01-01',day]);
  assert.throws(()=>span('bad',day));
});
test('demo data separate from real; samples for selected date',()=>{
  const rows=demoResults(day);
  assert.ok(rows.length>100);
  assert.equal(summarize(rows,'daily',day).orbs.length,0);
  assert.equal(validateSubmission(samples('2026-12-25').krillion,'2026-12-25').score.puzzle,'163');
});
test('gateway accepts distinct PC and Railway credentials; rejects absent, short and wrong credentials',()=>{
  const keys=['GATEWAY_TOKEN','RAILWAY_GATEWAY_TOKEN'];
  const old=keys.map(k=>process.env[k]);
  process.env.GATEWAY_TOKEN='a'.repeat(40);
  process.env.RAILWAY_GATEWAY_TOKEN='c'.repeat(64);
  const authorized=token=>gatewayAuthorized(new Request('http://localhost',{headers:token?{authorization:'Bearer '+token}:{}}));
  try{
    assert.equal(authorized(''),false);
    assert.equal(authorized('b'.repeat(40)),false);
    assert.equal(authorized('a'.repeat(40)),true);
    assert.equal(authorized('c'.repeat(64)),true);
    process.env.RAILWAY_GATEWAY_TOKEN='short';
    assert.equal(authorized('short'),false);
    delete process.env.GATEWAY_TOKEN;
    assert.equal(authorized('a'.repeat(40)),false);
  }finally{keys.forEach((k,i)=>{if(old[i]===undefined)delete process.env[k];else process.env[k]=old[i];});}
});

import {formatReport,inReportWindow,reportTick} from '../lib/report.js';
import {tableFor} from '../lib/server.js';
import {GET as leaderboard} from '../app/api/leaderboard/route.js';
import {POST as reportRoute} from '../app/api/gateway/report/route.js';
test('report window follows Santiago summer and winter time',()=>{
  for(const t of ['2026-12-25T02:57:00Z','2026-07-25T03:59:30Z'])assert.equal(inReportWindow(new Date(t)),true);
  for(const t of ['2026-12-25T02:56:59Z','2026-07-25T03:59:31Z'])assert.equal(inReportWindow(new Date(t)),false);
});
test('Spanish daily top three, ties included, native units',()=>{
  const rows=[{rank:1,name:'A',total:10},{rank:2,name:'B',total:9},{rank:3,name:'C',total:8},{rank:3,name:'D',total:8},{rank:5,name:'E',total:7}];
  const output=formatReport(day,{orbs:rows,magnitudle:[{rank:1,name:'F',total:124}]});
  assert.ok(output.indexOf('*Krillion*')<output.indexOf('*Magnitudle – Size It Up*')&&output.indexOf('*Magnitudle – Size It Up*')<output.indexOf('*MapTap*')&&output.indexOf('*MapTap*')<output.indexOf('*Daily Orbs*'));assert.match(output,/A — 10 orbs/);assert.match(output,/D — 8 orbs/);assert.doesNotMatch(output,/E —/);assert.match(output,/F — 124\/500/);
});
test('worker claims, sends and acknowledges only within allowed time',async()=>{
  const calls=[], sent=[];
  const fetcher=async(_url,init)=>{const p=JSON.parse(init.body);calls.push(p);return Response.json(p.action==='claim'?{claimId:'fake',date:day,text:'Hola'}:{status:'sent'})};
  const opts={baseUrl:'https://example.test',token:'fake',groupId:'test',fetcher,sendText:async(...args)=>sent.push(args)};
  assert.equal(await reportTick({...opts,now:()=>new Date('2026-12-25T02:55:00Z')}),'outside');
  assert.equal(await reportTick({...opts,now:()=>new Date('2026-12-25T02:58:00Z')}),'sent');
  assert.deepEqual(calls.map(x=>x.action),['claim','ack']);assert.deepEqual(sent,[['test','Hola']]);
});
test('public aggregation maps only public identifiers',async()=>{
  const c={rpc:async()=>({data:[{game:'orbs',player_id:'opaque-public-id',name:'Alias',total:7,played:1,average:7,best:7,whatsapp_id:'private',auth_user_id:'private'}]})};
  const out=await tableFor(c,'daily',day);
  assert.equal(out.orbs[0].id,'opaque-public-id');assert.doesNotMatch(JSON.stringify(out),/private|whatsapp_id|auth_user_id/);
});
test('report endpoint rejects absent credentials',async()=>{
  const res=await reportRoute(new Request('https://example.test',{method:'POST',body:'{}'}));
  assert.equal(res.status,401);
});

test('league points: strict wins per game and day, ties, zero and solo scores',()=>{
 const row=(player,score,date=day,game='orbs')=>({player,name:player,game,date,score});
 const rows=[row('a',12),row('b',8),row('c',8),row('d',0),row('a',0,'2026-12-23'),row('b',100,day,'krillion'),row('c',12,'2026-11-30')];
 const month=summarize(rows,'monthly',day);
 assert.deepEqual(month.orbs.map(r=>[r.name,r.total,r.rank,r.played,r.average,r.best]),[['a',50,1,2,6,12],['b',20,2,1,8,8],['c',20,2,1,8,8],['d',10,4,1,0,0]]);
 assert.equal(month.krillion[0].total,10);
 assert.equal(summarize(rows,'yearly',day).orbs.find(r=>r.name==='c').total,30);
 assert.equal(summarize(rows,'daily',day).orbs[0].total,12);
 assert.equal(summarize(rows,'alltime',day).orbs.find(r=>r.name==='c').total,20);
});
test('server uses league RPC only for monthly and yearly aggregates',async()=>{
 const calls=[];
 const c={rpc:async(name,args)=>{calls.push([name,args]);return {data:[]}}};
 for(const period of ['daily','monthly','yearly','alltime'])await tableFor(c,period,day);
 assert.deepEqual(calls.map(x=>x[0]),['leaderboard_rows','league_leaderboard_rows','league_leaderboard_rows','historical_leaderboard_rows']);
});

test('native DailyOrbs emoji shares count only circles, validate both dates and ignore hearts/trophies',()=>{
 const share='DailyOrbs December 26 2026\nhttps://dailyorbs.com/2026-12-26?utm_source=share\n🟠🟠🧡🧡🧡🟢🟢💚🟢🔵🏆🔵💙💙💙🟣🟣💜💜💜';
 assert.deepEqual(validateSubmission(share,'2026-12-26').score,{game:'orbs',date:'2026-12-26',puzzle:'2026-12-26',score:9});
 assert.ok(validateSubmission(share.replace('2026-12-26?','2026-12-25?'),'2026-12-26').error);
 assert.ok(validateSubmission(share.replace('🟠🟠','🟠🟠🟠🟠'),'2026-12-26').error);
 assert.ok(validateSubmission('Daily Orbs','2026-12-26').error);
 assert.equal(validateSubmission('Daily Orbs\nFriday, December 25th, 2026\n7 orbs earned','2026-12-26',{ocr:true}).score.score,7);
});

test('historical ranks by first places then podiums, not cumulative score; shared ranks and solo excluded',()=>{
 const row=(player,score,date=day)=>({player,name:player,game:'krillion',date,score});
 const rows=[row('A',100),row('B',100),row('C',90),row('D',80),
 row('A',90,'2026-12-23'),row('B',80,'2026-12-23'),row('C',100,'2026-12-23'),row('D',20,'2026-12-23'),
 row('D',700,'2026-12-22')];
 const board=summarize(rows,'alltime',day).krillion;
 assert.deepEqual(board.map(r=>[r.name,r.victories,r.podiums,r.rank]),[['A',1,2,1],['B',1,2,1],['C',1,2,1],['D',0,0,4]]);
 assert.equal(board.at(-1).total,800);
 const second=summarize([...rows,row('A',90,'2026-12-21'),row('B',100,'2026-12-21'),row('C',80,'2026-12-21'),row('D',50,'2026-12-21'),row('A',60,'2026-12-20'),row('D',70,'2026-12-20')],'alltime',day).krillion;
 assert.deepEqual(second.map(r=>[r.name,r.victories,r.podiums,r.rank]),[['B',2,3,1],['A',1,4,2],['C',1,3,3],['D',1,1,4]]);
});
