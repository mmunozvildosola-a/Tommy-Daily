import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRounds} from '../lib/rounds.js';
import {profileStats} from '../lib/profile.js';
import {extractContinents,continentFor} from '../lib/maptap-meta.js';
test('round details match native score, invalid detail does not replace total',()=>{
 assert.deepEqual(parseRounds('maptap.gg December 24\n80 90 100 95 85\nFinal score: 910',{game:'maptap',score:910}),[80,90,100,95,85]);
 assert.equal(parseRounds('maptap.gg December 24\n80 90 100 95 85\nFinal score: 911',{game:'maptap',score:911}),null);
 assert.deepEqual(parseRounds('Score: 124/500\n🟥 65\n🟥 25\n⬜ 7\n🟥 17\n🟥 10',{game:'magnitudle',score:124}),[65,25,7,17,10]);
});
test('continent mapping uses indexed rounds, rejects wrong date and duplicates',()=>{
 const stories=[{id:'2026-12-24-x',places:['Paris, France','Santiago, Chile','Tokyo, Japan','Lima, Peru','Cairo, Egypt'],locIndex:[2,0,1,4,3]}];
 const html='window.DAY_STORIES = '+JSON.stringify(stories)+';';
 assert.deepEqual(extractContinents(html,'2026-12-24'),['South America','Asia','Europe','Africa','South America']);
 assert.equal(extractContinents(html,'2026-12-25'),null);
 assert.equal(continentFor('Istanbul, Türkiye'),'Unknown');
 assert.equal(continentFor('Pointe-à-Pitre, Guadeloupe, France'),'North America');
});
test('profile stats use native scores, shared podiums, exclude solo victories and unknown continents',()=>{
 const r=profileStats({name:'A',public_id:'a'},[
 {game:'maptap',played_on:'2026-12-24',score:950,round_scores:[95,95,95,95,95],continents:['Europe','Asia','Unknown','Europe','Oceania'],opponents:[{id:'b',name:'B',score:950},{id:'c',name:'C',score:900}]},
 {game:'maptap',played_on:'2026-12-25',score:900,opponents:[]},
 {game:'krillion',played_on:'2026-12-24',score:501,opponents:[]}
 ],'2026-12-26').periods.monthly.games.maptap;
 assert.equal(r.average,925);assert.equal(r.victories,1);assert.equal(r.winRate,100);assert.equal(r.current,2);assert.equal(r.leagueEfficiency,15);assert.equal(r.extra.classified,4);assert.equal(r.extra.nearPerfect,100);assert.equal(r.history.length,2);
});

test('Orbs color detail accepts matching emoji shares and trusted OCR counts only',()=>{
 const result={game:'orbs',score:9,date:'2026-12-26'};
 const text='DailyOrbs December 26 2026\nhttps://dailyorbs.com/2026-12-26?utm_source=share\n🟠🟠🧡🧡🧡🟢🟢💚🟢🔵🏆🔵💙💙💙🟣🟣💜💜💜';
 assert.deepEqual(parseRounds(text,result),[2,3,2,2]);
 assert.equal(parseRounds(text,{...result,score:8}),null);
 const ocr='Daily Orbs December 25th, 2026\n7 orbs earned\nOrbs by color: 2,2,3,0';
 const screenshot={game:'orbs',score:7,date:'2026-12-25'};
 assert.deepEqual(parseRounds(ocr,screenshot,{ocr:true}),[2,2,3,0]);
 assert.equal(parseRounds(ocr,screenshot),null);
 assert.equal(parseRounds(ocr.replace('2,2,3,0','2,2,2,0'),screenshot,{ocr:true}),null);
});
test('Orbs averages infer perfect and zero days, exclude ambiguous missing breakdowns, count verified zeros',()=>{
 const r=profileStats({name:'A',public_id:'a'},[
 {game:'orbs',played_on:'2026-12-24',score:9,round_scores:[2,3,2,2]},
 {game:'orbs',played_on:'2026-12-25',score:7,round_scores:[2,2,3,0]},
 {game:'orbs',played_on:'2026-12-26',score:12,round_scores:null}
 ],'2026-12-26').periods.monthly.games.orbs;
 assert.equal(r.played,3);assert.equal(r.extra.perfect,1);
 assert.deepEqual(r.extra.colorAverages,[7/3,8/3,8/3,5/3]);assert.equal(r.extra.details,3);
 assert.equal(r.extra.accuracy,undefined);
 const actual=profileStats({name:'A',public_id:'a'},[
 {game:'orbs',played_on:'2026-12-26',score:9,round_scores:null},
 {game:'orbs',played_on:'2026-12-27',score:6,round_scores:[2,2,0,2]},
 {game:'orbs',played_on:'2026-12-28',score:12,round_scores:null}
 ],'2026-12-28');
 for(const period of ['monthly','yearly','alltime']){
   const e=actual.periods[period].games.orbs.extra;
   assert.deepEqual(e.colorAverages,[2.5,2.5,1.5,2.5]);assert.equal(e.details,2);
 }
 assert.deepEqual(parseRounds('Daily Orbs December 28 2026\n12 orbs earned',{game:'orbs',date:'2026-12-28',score:12},{ocr:true}),[3,3,3,3]);
 assert.deepEqual(parseRounds('Daily Orbs December 28 2026\n0 orbs earned',{game:'orbs',date:'2026-12-28',score:0}),[0,0,0,0]);
 assert.equal(parseRounds('Daily Orbs December 28 2026\n6 orbs earned',{game:'orbs',date:'2026-12-28',score:6},{ocr:true}),null);
 const empty=profileStats({name:'A',public_id:'a'},[],'2026-12-26').periods.monthly.games.orbs.extra;
 assert.deepEqual(empty.colorAverages,[null,null,null,null]);
});

test('personal Orbs history counts in trends but not LP efficiency, opponents, victories or podiums',()=>{
 const profile=profileStats({name:'A',public_id:'a'},[
   {game:'orbs',played_on:'2026-10-17',score:12,round_scores:[3,3,3,3],stats_only:true,opponents:[{id:'b',name:'B',score:8}]},
   {game:'orbs',played_on:'2026-10-18',score:8,round_scores:[2,2,2,2],stats_only:true},
   {game:'orbs',played_on:'2026-12-24',score:10,round_scores:[2,3,3,2],stats_only:false,opponents:[{id:'b',name:'B',score:9}]}
 ],'2026-12-28');
 const s=profile.periods.alltime.games.orbs;
 assert.equal(s.played,3);assert.equal(s.statsOnly,2);assert.equal(s.average,10);assert.equal(s.best,12);
 assert.equal(s.leagueEfficiency,20);assert.equal(s.victories,1);assert.equal(s.podiums,1);assert.equal(s.competitive,1);
 assert.deepEqual(s.headToHead,[{id:'b',name:'B',won:1,lost:0,tied:0}]);
 assert.deepEqual(s.history.map(x=>x.statsOnly===true),[true,true,false]);assert.deepEqual(s.extra.colorAverages,[7/3,8/3,8/3,7/3]);
 const solo=profileStats({name:'A',public_id:'a'},[{game:'orbs',played_on:'2026-10-17',score:8,stats_only:true}], '2026-12-28').periods.alltime.games.orbs;
 assert.equal(solo.leagueEfficiency,null);assert.equal(solo.victories,0);assert.equal(solo.podiums,0);
});
