import test from 'node:test';
import assert from 'node:assert/strict';
import {duelReport} from '../lib/h2h-data.js';
import {renderH2HImage} from '../lib/h2h-image.js';
test('head to head image is a bounded PNG including empty rows',async()=>{
  const report=duelReport({name:'One',public_id:'1'},{name:'Two',public_id:'2'},[{game:'krillion',played_on:'2026-12-30',score:200,opponents:[{id:'2',name:'Two',score:100}]}],'2026-12-30');
  const png=await renderH2HImage(report);
  assert.ok(png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
  assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),760);
  assert.ok(png.length<2*1024*1024);
});
