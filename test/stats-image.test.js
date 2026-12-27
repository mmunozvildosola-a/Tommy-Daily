import test from 'node:test';
import assert from 'node:assert/strict';
import {profileStats} from '../lib/profile.js';
import {renderStatsImage,chartPoints,statsImageElement,statsReportGames} from '../lib/stats-image.js';
import {statsReply} from '../lib/stats-reply.js';
const date='2026-12-27';
const player={public_id:'private-test-id',name:'Example',published:true};
const rows=[{game:'orbs',played_on:'2026-12-26',score:0,round_scores:[0,0,0,0],opponents:[]},{game:'orbs',played_on:date,score:12,round_scores:[3,3,3,3],opponents:[]}];
test('charts preserve zero, max and actual dates; no fabricated points',()=>{
 const p=chartPoints('orbs',[{date:'2026-12-26',score:0},{date:'2026-12-27',score:12}],'2026-12-25',date,100,100);
 assert.equal(p.max,12);assert.equal(p.step,3);
 assert.deepEqual(p.points.map(x=>[x.x,x.y]),[[50,100],[100,0]]);
 assert.equal(chartPoints('orbs',[],date,date,100,100).points.length,0);
});
test('all image reports render valid bounded PNGs with registered scores and missing round details',async()=>{
 const profile=profileStats(player,[...rows,...['krillion','magnitudle','maptap'].map(game=>({game,score:100,played_on:date,opponents:[]}))],date);
 for(const g of [null,'krillion','magnitudle','maptap','orbs']){
  const png=await renderStatsImage(profile,g);
  assert.ok(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
  assert.equal(png.readUInt32BE(16),1000);
  assert.ok(png.length<2*1024*1024);
 }
});
test('authenticated image response uses exact linked profile and handles renderer failure',async()=>{
 const calls=[];
 const client={from(table){return {select(){return {in:async()=>({data:table==='whatsapp_identities'?[{player_id:'one'}]:[]}),eq:()=>({maybeSingle:async()=>({data:player})})}}}},rpc(name,args){calls.push([name,args]);return {order(){return this},range:async()=>({data:rows})}}};
 const opts={command:'stats orbs',client,date,senderId:'1@lid'};
 const r=await statsReply({...opts,renderer:async(profile,game)=>{assert.equal(game,'orbs');assert.equal(profile.periods.yearly.games.orbs.average,6);return Buffer.from([137,80,78,71,13,10,26,10,1])}});
 assert.equal(r.image.mimeType,'image/png');assert.match(r.text,/Avg 6/);assert.doesNotMatch(JSON.stringify(r),/private-test-id|1@lid/);
 assert.equal(calls[0][0],'player_profile_rows');assert.equal(calls[0][1].p_public_id,player.public_id);
 const absent=await statsReply({...opts,command:'stats map',renderer:async()=>assert.fail('must not render empty game')});
 assert.equal(absent.image,undefined);assert.match(absent.text,/No tienes resultados registrados en MapTap/);
 const fallback=await statsReply({...opts,renderer:async()=>{throw Error('test')}});
 assert.equal(fallback.status,'reply');assert.equal(fallback.image,undefined);
});

test('games with no historical results are omitted; zero scores still count',()=>{
 const profile=profileStats(player,rows,date);
 assert.deepEqual(statsReportGames(profile),['orbs']);
 assert.deepEqual(statsReportGames(profile,'maptap'),[]);
 assert.equal(statsImageElement(profile).height,624);
 const zero=profileStats(player,[rows[0]],date);
 assert.deepEqual(statsReportGames(zero),['orbs']);
 assert.throws(()=>statsImageElement(profile,'maptap'),/No games/);
});
test('Orbs stats distinguish verified zero, missing data and show four drawn color circles',async()=>{
 const verified=profileStats(player,[rows[0],{game:'orbs',played_on:date,score:8,round_scores:null}],date);
 const report=statsImageElement(verified,'orbs');
 const nodes=[];
 function collect(node){if(Array.isArray(node))node.forEach(collect);else if(node&&typeof node==='object'&&node.props){nodes.push(node);collect(node.props.children)}}
 collect(report.element);
 for(const color of ['#ff941c','#56b862','#46a9ed','#b35bd0'])assert.ok(nodes.some(n=>n.props.style?.backgroundColor===color&&n.props.style?.borderRadius===16));
 assert.ok(nodes.some(n=>n.props.children==='1 / 2 partidas con colores verificados'));
 for(const label of ['Naranja','Verde','Azul','Morado'])assert.ok(!nodes.some(n=>n.props.children===label));
 assert.equal(verified.periods.yearly.games.orbs.extra.colorAverages[0],0);
});
