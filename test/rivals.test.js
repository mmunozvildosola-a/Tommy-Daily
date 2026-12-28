import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRival} from '../lib/rivals.js';
const rival=(id,name,won,lost,tied=0)=>({id,name,won,lost,tied});
test('default rival is closest to an even head-to-head, not alphabetical',()=>{
  const opponents=[rival('a','Alpha',9,1),rival('b','Beta',5,4),rival('z','Zulu',6,6)];
  assert.equal(selectRival(opponents).id,'z');
  assert.equal(selectRival(opponents,'a').id,'a');
  assert.equal(selectRival(opponents,'missing').id,'z');
  assert.deepEqual(opponents.map(r=>r.id),['a','b','z']);
});
test('draws count as half a win; equally close rivals prefer more games',()=>{
  const opponents=[rival('a','Alpha',1,1),rival('b','Beta',4,4,2),rival('c','Charlie',0,0,3)];
  assert.equal(selectRival(opponents).id,'b');
  assert.equal(selectRival([rival('a','Alpha',2,0,8),rival('b','Beta',3,2)]).id,'a');
  assert.equal(selectRival([rival('z','Zulu',5,5),rival('a','Alpha',5,5)]).id,'a');
});
test('no rivals or no played duels yield no selection',()=>{
  assert.equal(selectRival(),undefined);
  assert.equal(selectRival([rival('a','Alpha',0,0)]),undefined);
});
