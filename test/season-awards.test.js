import test from 'node:test';
import assert from 'node:assert/strict';
import {completedSeasons,seasonAwards} from '../lib/season-awards.js';
import {rank} from '../lib/rank.js';
const row=(played_on,stats_only=false)=>({played_on,stats_only});
test('seasons appear only after Chile calendar changes, with December and year both preserved',()=>{
 const rows=[row('2026-12-01'),row('2026-12-31'),row('2027-01-01')];
 assert.deepEqual(completedSeasons(rows,'2026-12-31'),[]);
 assert.deepEqual(completedSeasons(rows,'2027-01-01'),[
 {period:'yearly',key:'2026',end:'2026-12-31'},
 {period:'monthly',key:'2026-12',end:'2026-12-31'}]);
});
test('dedupes seasons, handles leap years, excludes future and personal-only rows',()=>{
 const rows=[row('2024-02-01'),row('2024-02-29'),row('2024-03-01',true),row('2024-05-01'),row('2023-12-31',true)];
 assert.deepEqual(completedSeasons(rows,'2024-04-01'),[{period:'monthly',key:'2024-02',end:'2024-02-29'}]);
});
test('awards use competition ranking: ties share medals, fourth place gets none',async()=>{
 const rows=[row('2026-12-05')];
 const data=[{id:'a',name:'A',total:100},{id:'b',name:'B',total:100},{id:'c',name:'C',total:80},{id:'d',name:'D',total:50}];
 const seen=[],load=async(period,end)=>{seen.push([period,end]);return rank(data,'daily')};
 assert.deepEqual((await seasonAwards(rows,'b','2027-01-01',load)).map(x=>x.rank),[1,1]);
 assert.deepEqual((await seasonAwards(rows,'c','2027-01-01',load)).map(x=>x.rank),[3,3]);
 assert.deepEqual(await seasonAwards(rows,'d','2027-01-01',load),[]);
 assert.equal(seen.length,6);
 assert.deepEqual(await seasonAwards([row('2026-12-05',true)],'a','2027-01-01',()=>{throw Error('No query expected')}),[]);
});
test('November 2026 award is hidden, but participation still qualifies for 2026 annual title and future Novembers',()=>{
 const rows=[row('2026-11-27'),row('2027-11-30')];
 assert.deepEqual(completedSeasons(rows,'2026-12-31'),[]);
 assert.deepEqual(completedSeasons(rows,'2027-01-01'),[{period:'yearly',key:'2026',end:'2026-12-31'}]);
 assert.deepEqual(completedSeasons(rows,'2027-12-01').map(s=>s.key),['2026','2027-11']);
});
