import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSort,toggleSort,sortLeaderboard} from '../lib/table-sort.js';
const rows=[
 {id:'a',name:'Zeta',rank:1,total:10,victories:3,podiums:4,played:5,average:2,best:10},
 {id:'b',name:'Álvaro',rank:2,total:7,victories:2,podiums:5,played:6,average:1.2,best:5},
 {id:'c',name:'Beto',rank:3,total:5,victories:1,podiums:3,played:4,average:1.3,best:3}
];
test('sort toggles both directions on every column; official ranks are preserved',()=>{
 for(const key of Object.keys(rows[0]).filter(x=>x!=='id')){
  let sort=toggleSort(defaultSort,key);
  const first=sortLeaderboard(rows,sort),second=sortLeaderboard(rows,toggleSort(sort,key));
  assert.deepEqual(first.map(r=>r.id),second.map(r=>r.id).reverse());
  for(const r of first)assert.equal(r.rank,rows.find(x=>x.id===r.id).rank);
 }
 assert.deepEqual(rows.map(r=>r.id),['a','b','c']);
 assert.deepEqual(sortLeaderboard(rows,{key:'name',direction:'asc'}).map(r=>r.name),['Álvaro','Beto','Zeta']);
 assert.deepEqual(sortLeaderboard(rows,defaultSort).map(r=>r.rank),[1,2,3]);
});
test('missing values last and ties keep rank order',()=>{
 const tied=[{...rows[2],best:5},{...rows[1],best:5},{...rows[0],best:null}];
 for(const direction of ['asc','desc'])assert.deepEqual(sortLeaderboard(tied,{key:'best',direction}).map(r=>r.id),['b','c','a']);
});
