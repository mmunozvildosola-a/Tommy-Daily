import test from 'node:test';
import assert from 'node:assert/strict';
import {parseH2HCommand,isH2HCommand,h2hTarget} from '../lib/h2h-command.js';
import {duelReport,matchingPlayers,formatDuel} from '../lib/h2h-data.js';
import {processMessage,queryCommand,createDryRun} from '../gateway/core.mjs';
const player={public_id:'mine',name:'Player One'},rival={public_id:'rival',name:'Player Two'};
const date='2026-12-30',opp=score=>({id:rival.public_id,name:rival.name,score});
const r=(game,played_on,score,opponents,extra={})=>({game,played_on,score,opponents,...extra});
test('command is case insensitive, preserves multiword names and rejects unsafe input',()=>{
  assert.equal(queryCommand(' !H2H  Player Two '),'h2h Player Two');
  assert.equal(parseH2HCommand('!h2h'),'h2h');
  assert.equal(h2hTarget('h2h Player Two'),'Player Two');
  assert.equal(queryCommand('!h2hx Player Two'),null);
  assert.equal(parseH2HCommand('!h2h 56998752315'),'h2h');
  assert.equal(isH2HCommand('h2h https://example.com'),false);
  assert.equal(isH2HCommand('h2h Player\nTwo'),false);
  assert.deepEqual(matchingPlayers([rival,player],'PLAYER TWO'),[rival]);
  assert.equal(matchingPlayers([rival,player],'Player').length,0);
  assert.equal(matchingPlayers([rival,{...rival,public_id:'duplicate'}],'Player Two').length,2);
});
test('global totals sum only shared competitive games in each calendar period',()=>{
  const rows=[
    r('krillion','2026-12-15',100,[opp(80)]),
    r('krillion','2026-11-15',100,[opp(150)]),
    r('magnitudle','2026-12-15',400,[opp(400)]),
    r('maptap','2026-12-15',0,[opp(25)]),
    r('orbs','2026-12-15',0,[opp(0)]),
    r('orbs','2026-12-16',12,[opp(2)],{stats_only:true}),
    r('orbs','2026-12-17',9,[]),
    r('krillion','2026-12-17',100,[{id:'other',name:'Other',score:50}]),
    r('krillion','2025-12-15',100,[opp(20)]),
    r('krillion','2026-12-31',100,[opp(20)])
  ];
  const report=duelReport(player,rival,rows,date);
  assert.deepEqual(report.periods.monthly.overall,{won:1,tied:2,lost:1});
  assert.deepEqual(report.periods.yearly.overall,{won:1,tied:2,lost:2});
  assert.deepEqual(report.periods.monthly.orbs,{won:0,tied:1,lost:0});
  assert.deepEqual(duelReport(player,rival,rows,'2027-01-01').periods.yearly.overall,{won:0,tied:0,lost:0});
  assert.match(formatDuel(report),/Mes: 1 \/ 2 \/ 1 · Año: 1 \/ 2 \/ 2/);
  assert.doesNotMatch(JSON.stringify(report),/"mine"|"rival"/);
});
test('gateway sends a PNG reply, preserves test-group read-only label, falls back to text',async()=>{
  const groupId='123@g.us',msg={key:{remoteJid:groupId,participant:'1@lid'},message:{conversation:'!h2h Player Two'}};
  const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
  const writes=[];
  const opts={msg,groupId,baseUrl:'https://example.test',token:'fake',dryRun:createDryRun(),fetcher:async(url,options)=>{
    const body=JSON.parse(options.body);
    assert.equal(body.command,'h2h Player Two');assert.equal(body.action,'command');assert.equal(body.senderId,'1@lid');
    return new Response(JSON.stringify({status:'reply',text:'H2H',image:{mimeType:'image/png',base64:png.toString('base64')}}));
  },replyImage:async(key,image,label)=>{writes.push([image,label])}};
  const react=async()=>assert.fail('no reactions for command responses');
  const reply=async(key,text)=>writes.push(text);
  assert.equal(await processMessage(opts,react,reply),'replied');
  assert.deepEqual(writes[0][0],png);assert.match(writes[0][1],/solo lectura/);
  assert.equal(await processMessage({...opts,replyImage:async()=>{throw Error('send failed')}},react,reply),'replied');
  assert.match(writes[1],/H2H/);
});
