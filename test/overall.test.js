import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize,summarizeOverall} from '../lib/rank.js';
import {formatReport} from '../lib/report.js';
import {formatLeaderboard} from '../lib/commands.js';
import {overallFor,playerOverall,reportTables} from '../lib/server.js';
const date='2026-12-27';
const row=(player,game,score,date='2026-12-27')=>({player,name:player,game,score,date});
const rows=[
 row('A','orbs',12),row('B','orbs',8),row('C','orbs',8),row('D','orbs',0),
 row('A','krillion',100),row('B','krillion',200),row('D','krillion',200),
 row('C','maptap',900),row('B','orbs',0,'2026-12-26'),
 row('A','orbs',8,'2026-11-30'),row('C','orbs',8,'2026-11-30'),
 row('D','orbs',12,'2027-01-01')
];
test('overall sums per-game league points, preserves ties, counts daily overall wins/podiums only with rivals',()=>{
 const daily=summarizeOverall(rows,'daily',date);
 assert.deepEqual(daily.map(r=>[r.name,r.total,r.rank,r.victories,r.podiums]),[['A',50,1,1,1],['B',40,2,0,1],['C',30,3,0,1],['D',30,3,0,1]]);
 for(const period of ['monthly','yearly']){
   const overall=summarizeOverall(rows,period,date);
   const perGame=Object.values(summarize(rows,period,date)).flat();
   for(const r of overall)assert.equal(r.total,perGame.filter(x=>x.id===r.id).reduce((sum,x)=>sum+x.total,0));
 }
 assert.equal(summarizeOverall(rows,'monthly',date).find(r=>r.id==='B').total,50);
 assert.equal(summarizeOverall(rows,'monthly',date).find(r=>r.id==='B').victories,0);
 assert.equal(summarizeOverall(rows,'yearly',date).find(r=>r.id==='A').victories,2);
 assert.deepEqual(summarizeOverall([], 'daily',date),[]);
});
test('reports preserve native daily scores, show overall top three including ties; month/year show all',()=>{
 const overall=[{id:'a',name:'A',rank:1,total:90},{id:'b',name:'B',rank:2,total:80},{id:'c',name:'C',rank:3,total:70},{id:'d',name:'D',rank:3,total:70},{id:'e',name:'E',rank:5,total:60}];
 const tables={orbs:[{name:'A',rank:1,total:9}],overall};
 const daily=formatReport(date,tables);
 assert.match(daily,/A — 9 orbs/);assert.match(daily,/Clasificación general/);assert.match(daily,/A — 90 pts liga/);assert.match(daily,/D — 70 pts liga/);assert.doesNotMatch(daily,/E —/);
 for(const period of ['monthly','yearly'])assert.match(formatLeaderboard(date,period,tables),/5\. E — 60 pts liga/);
 assert.match(formatReport(date,{overall:[]}),/Clasificación general\*\nSin resultados/);
});
test('server overall uses public IDs, date bounds, and gives unranked players null rank',async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push([name,args]);return {data:name==='overall_leaderboard_rows'?[{player_id:'a',name:'A',total:80,victories:2,podiums:3,private:'secret'}]:[]}}};
 assert.deepEqual(await overallFor(client,'daily',date),[{id:'a',name:'A',total:80,victories:2,podiums:3,rank:1}]);
 assert.deepEqual(calls[0],['overall_leaderboard_rows',{p_start:date,p_end:date}]);
 const own=await playerOverall(client,'a',date);assert.equal(own.monthly.rank,1);assert.equal(own.yearly.total,80);
 assert.deepEqual((await playerOverall(client,'missing',date)).monthly,{rank:null,total:0,victories:0,podiums:0});
 assert.equal((await reportTables(client,'daily',date)).overall[0].total,80);
});
