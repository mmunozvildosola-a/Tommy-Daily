import test from 'node:test';
import assert from 'node:assert/strict';
import {leaderboardImageElement,renderLeaderboardImage} from '../lib/leaderboard-image.js';
import {leaderboardReply} from '../lib/leaderboard-reply.js';
import {monthlyRankMovement} from '../lib/server.js';
import {reportTick,decodeReportImage} from '../lib/report.js';
const date='2026-12-27';
const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
const image={mimeType:'image/png',base64:png.toString('base64')};
const board=[{id:'a',name:'A',total:90,rank:1},{id:'b',name:'B',total:80,rank:2},{id:'c',name:'C',total:70,rank:3},{id:'d',name:'D',total:70,rank:3},{id:'e',name:'E',total:60,rank:5}];
const daily=board.map(r=>({...r,monthly:{rank:r.rank,delta:r.rank===1?2:r.rank===2?-1:r.rank===3?0:null}}));
const tables={overall:daily,krillion:board,magnitudle:[],maptap:[],orbs:[]};
function nodes(root){
 const out=[];
 function visit(n){if(Array.isArray(n))n.forEach(visit);else if(n&&typeof n==='object'&&n.props){out.push(n);visit(n.props.children)}}
 visit(root);return out;
}
test('closing image adds rank movement, manual report has no movement, includes ties and empty games',()=>{
 const closing=nodes(leaderboardImageElement(date,'daily',tables).element);
 for(const v of ['Pos. mes','Cambio','#1','#2','Sin resultados','D'])assert.ok(closing.some(n=>n.props.children===v),v);
 const header=closing.find(n=>n.props.children==='Pos. mes');
 const rank=closing.find(n=>n.props.children==='#1');
 assert.equal(header.props.style.left,rank.props.style.left);
 assert.equal(header.props.style.width,rank.props.style.width);
 assert.equal(rank.props.style.justifyContent,'center');
 const change=closing.find(n=>n.props.children==='Cambio');
 assert.equal(change.props.style.left,header.props.style.left+header.props.style.width);
 assert.ok(!closing.some(n=>n.props.children==='E'));
 assert.ok(closing.some(n=>n.props.stroke==='#70d68e'));
 assert.ok(closing.some(n=>n.props.stroke==='#ff747c'));
 assert.ok(closing.some(n=>n.props.children==='Posición mensual al cierre · cambio respecto de ayer'));
 const manual=nodes(leaderboardImageElement(date,'daily',{...tables,overall:board}).element);
 assert.ok(!manual.some(n=>n.props.children==='Pos. mes'));
 for(const p of ['monthly','yearly'])assert.ok(nodes(leaderboardImageElement(date,p,{...tables,overall:board}).element).some(n=>n.props.children==='E'));
});
test('all report periods use podium medals, retain numeric lower ranks and share medals on ties',()=>{
 for(const period of ['daily','monthly','yearly']){
  const output=nodes(leaderboardImageElement(date,period,tables).element);
  const medals=output.filter(n=>n.type==='img'&&['🥇','🥈','🥉'].includes(n.props.alt));
  assert.deepEqual(medals.map(n=>n.props.alt),['🥇','🥈','🥉','🥉','🥇','🥈','🥉','🥉']);
  assert.ok(medals.every(n=>n.props.src.startsWith('data:image/png;base64,')&&n.props.width===38));
  assert.ok(!output.some(n=>['01','02','03'].includes(n.props.children)));
  assert.equal(output.filter(n=>n.props.children==='05').length,period==='daily'?0:2);
 }
});
test('season congratulations are included in the image header only on closing reports',()=>{
 for(const p of ['monthly','yearly']){
  const message='🏆 ¡A y B ganaron '+(p==='yearly'?'el año 2026!':'la liga de Diciembre de 2026!')+' 🎉';
  const manual=leaderboardImageElement(date,p,tables);
  const closing=leaderboardImageElement(date,p,tables,{celebration:message});
  const lines=nodes(closing.element).filter(n=>typeof n.props.children==='string'&&n.props.style?.fontWeight===800&&n.props.style?.color==='#edbf66');
  assert.equal(lines.map(n=>n.props.children).join(' '),message.replace(/^🏆\s*/u,'').replace(/\s*🎉$/u,''));
  assert.ok(lines.every(n=>n.props.style.justifyContent==='center'&&n.props.style.fontSize>38&&n.props.style.fontFamily==='Champion Bold'));
  const banner=nodes(closing.element).find(n=>n.props.style?.backgroundColor==='#353129'&&n.props.style?.width===1024);
  assert.equal(banner.props.style.height,Math.max(162,lines.length*72+18));
  const label=p==='yearly'?'2026':'Diciembre de 2026';
  assert.ok(nodes(closing.element).some(n=>n.props.children===label));
  assert.ok(!nodes(closing.element).some(n=>typeof n.props.children==='string'&&n.props.children.includes(' · al ')));
  assert.ok(closing.height>manual.height);
  for(const reminder of ['10 pts por jugar + 10 por cada rival superado','1.º y podios: posiciones generales diarias con rivales']){
   assert.ok(nodes(manual.element).some(n=>n.props.children===reminder));
   assert.ok(!nodes(closing.element).some(n=>n.props.children===reminder));
  }
  assert.ok(!nodes(manual.element).some(n=>n.props.style?.fontWeight===800&&n.props.style?.color==='#edbf66'));
 }
});
test('rank movement uses stable IDs, competition ties, no carryover from earlier month',async()=>{
 const old=[{player_id:'b',name:'B',total:100},{player_id:'a',name:'Old name',total:90},{player_id:'c',name:'C',total:60}];
 const current=[{player_id:'a',name:'A',total:110},{player_id:'b',name:'B',total:100},{player_id:'c',name:'C',total:60},{player_id:'d',name:'D',total:60}];
 const calls=[];
 const client={rpc:async(n,a)=>{calls.push(a);return {data:a.p_end===date||a.p_end==='2027-01-01'?current:old}}};
 const rows=await monthlyRankMovement(client,date,board);
 assert.deepEqual(rows.map(r=>r.monthly),[{rank:1,delta:1},{rank:2,delta:-1},{rank:3,delta:0},{rank:3,delta:null},undefined]);
 assert.deepEqual(calls.map(r=>r.p_end).sort(),['2026-12-26','2026-12-27']);
 calls.length=0;
 const first=await monthlyRankMovement(client,'2027-01-01',board);
 assert.equal(first[0].monthly.delta,null);assert.deepEqual(calls,[{p_start:'2027-01-01',p_end:'2027-01-01'}]);
});
test('real report images for all periods, closing and full 20-player roster are bounded PNGs',async()=>{
 const roster=Array.from({length:20},(_,i)=>({name:'Player '+i,id:String(i),rank:i+1,total:1000-i*10,victories:i,podiums:i+1}));
 const full=Object.fromEntries(['overall','krillion','magnitudle','maptap','orbs'].map(g=>[g,roster]));
 for(const [p,t] of [['daily',tables],['daily',{...tables,overall:board}],['monthly',full],['yearly',full]]){
  const bytes=await renderLeaderboardImage(date,p,t,{celebration:p==='daily'?'':'🏆 ¡Player 0 ganó la liga de Diciembre de 2026! 🎉'});
  assert.ok(bytes.subarray(0,8).equals(png.subarray(0,8)));
  assert.equal(bytes.readUInt32BE(16),1080);assert.ok(bytes.length<2*1024*1024);
  assert.ok(bytes.readUInt32BE(20)<=4096);
 }
});
test('command vs closing report payload, fallback, no rank comparisons for manual daily',async()=>{
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push([name,args]);return {data:name==='leaderboard_rows'?[]:[{player_id:'a',name:'A',total:40,victories:1,podiums:1}]}}};
 const opts={client,command:'daily',date};
 const result=await leaderboardReply({...opts,renderer:async(d,p,t)=>{assert.equal(t.overall[0].monthly,undefined);return png}});
 assert.equal(calls.length,2);assert.equal(result.image.mimeType,'image/png');assert.doesNotMatch(result.text,/Mes #/);
 const closing=await leaderboardReply({...opts,closing:true,renderer:async(d,p,t)=>{assert.deepEqual(t.overall[0].monthly,{rank:1,delta:0});return png}});
 assert.match(closing.text,/Mes #1/);assert.equal(closing.image.mimeType,'image/png');
 const fallback=await leaderboardReply({...opts,renderer:async()=>{throw Error('test')}});
 assert.equal(fallback.status,'reply');assert.equal(fallback.image,undefined);
});
test('worker sends image once, acknowledges after send, uses text fallback for invalid or absent image',async()=>{
 for(const im of [image,undefined,{...image,base64:'abc'}]){
  const calls=[],sent=[];
  const options={baseUrl:'https://example.test',token:'fake',groupId:'test',now:()=>new Date('2026-12-28T02:58:00Z'),fetcher:async(_u,opts)=>{const {action}=JSON.parse(opts.body);calls.push(action);return Response.json(action==='claim'?{claimId:'claim',date,text:'fallback',image:im}:{status:'sent'})},sendText:async(id,t)=>sent.push(['text',id,t]),sendImage:async(id,b)=>sent.push(['image',id,b])};
  assert.equal(await reportTick(options),'sent');
  assert.deepEqual(calls,['claim','ack']);assert.deepEqual(sent,[im===image?['image','test',png]:['text','test','fallback']]);
 }
 assert.equal(decodeReportImage({mimeType:'image/jpeg',base64:image.base64}),null);
});
test('ambiguous scheduled image failure never attempts duplicate text send or acknowledges',async()=>{
 const actions=[];
 const options={baseUrl:'https://example.test',token:'fake',groupId:'test',now:()=>new Date('2026-12-28T02:58:00Z'),fetcher:async(_u,opts)=>{actions.push(JSON.parse(opts.body).action);return Response.json({claimId:'claim',date,text:'fallback',image})},sendText:async()=>assert.fail('must not resend'),sendImage:async()=>{throw Error('network')}};
 await assert.rejects(()=>reportTick(options));assert.deepEqual(actions,['claim']);
});
