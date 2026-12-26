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
