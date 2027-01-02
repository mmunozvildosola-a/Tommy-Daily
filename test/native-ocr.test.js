import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeImageOCR} from '../gateway/native-ocr.mjs';
import {validateSubmission} from '../lib/submission.js';
import {parseRounds} from '../lib/rounds.js';
test('native OCR rejects unsupported or oversized bytes before launching a decoder',async()=>{
 for(const bytes of [Buffer.from('not an image'),Buffer.alloc(8*1024*1024+1),null]){
  assert.deepEqual(await nativeImageOCR(bytes),{text:'',available:false});
 }
});
// A real regression screenshot stays local, never in the public source repo.
test('native OCR recovers year-end score and color breakdown from image file',{skip:!process.env.ORBS_OCR_FIXTURE},async()=>{
 const result=await nativeImageOCR(readFileSync(process.env.ORBS_OCR_FIXTURE));
 assert.equal(result.available,true);
 const parsed=validateSubmission(result.text,'2026-12-31',{ocr:true});
 assert.equal(parsed.score?.score,10);
 assert.equal(parsed.score?.date,'2026-12-31');
 assert.deepEqual(parseRounds(result.text,parsed.score,{ocr:true}),[2,3,2,3]);
});
test('native OCR recovers January 1 and 7 orbs, including an empty category',{skip:!process.env.ORBS_JAN1_OCR_FIXTURE},async()=>{
 const result=await nativeImageOCR(readFileSync(process.env.ORBS_JAN1_OCR_FIXTURE));
 const parsed=validateSubmission(result.text,'2027-01-01',{ocr:true});
 assert.equal(parsed.score?.score,7);
 assert.equal(parsed.score?.date,'2027-01-01');
 assert.deepEqual(parseRounds(result.text,parsed.score,{ocr:true}),[1,0,3,3]);
});
test('native OCR recognizes in-game screenshot without printed total and excludes colored partial orb',{skip:!process.env.ORBS_INGAME_OCR_FIXTURE},async()=>{
 const result=await nativeImageOCR(readFileSync(process.env.ORBS_INGAME_OCR_FIXTURE));
 const parsed=validateSubmission(result.text,'2027-01-02',{ocr:true});
 assert.equal(parsed.score?.score,9);
 assert.equal(parsed.score?.date,'2027-01-02');
 assert.deepEqual(parseRounds(result.text,parsed.score,{ocr:true}),[2,3,3,1]);
});
