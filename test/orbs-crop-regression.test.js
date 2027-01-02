import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {countOrbs,enrichOrbsOCR,recoverOrbsOCR} from '../gateway/orbs-image.mjs';
import {validateSubmission} from '../lib/submission.js';
import {parseRounds} from '../lib/rounds.js';

function fixture(offset=50,coloredPartial=false){
 const w=1200,h=1350,channels=3,pixels=new Uint8Array(w*h*channels).fill(28);
 const colors=[[255,144,0],[76,175,80],[57,159,232],[165,65,178]],counts=[2,3,2,3];
 function put(x,y,rgb){pixels.set(rgb,(y*w+x)*3)}
 for(let i=0;i<4;i++){
  const y=380+200*i;
  // Slightly desaturated dividers, as in a compressed image.
  const divider=colors[i].map(v=>Math.round(v*.55+28*.45));
  for(let yy=y;yy<y+3;yy++)for(let x=145;x<1055;x++)put(x,yy,divider);
  for(let j=0;j<3;j++)for(let dy=-24;dy<=24;dy++)for(let dx=-24;dx<=24;dx++){
   const d=dx*dx+dy*dy;
   if(d<=24*24&&(j<counts[i]||d>=18*18||(i===0&&dx>=0)))put(860+j*60+dx,y+offset+dy,j<counts[i]?colors[i]:[122,122,122]);
   if(coloredPartial&&i===0&&j===2&&d<=24*24)put(860+j*60+dx,y+offset+dy,d>=18*18||dx>=0||dy>=0?colors[i]:[28,28,28]);
   // Hearts/other marks below the orb row must not become extra orbs.
   if(d<=20*20)put(860+j*60+dx,y+offset+65+dy,[122,122,122]);
  }
 }
 return {w,h,channels,pixels};
}
function pngURI({w,h,pixels}){
 const header=Buffer.alloc(13);header.writeUInt32BE(w,0);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
 const raw=Buffer.alloc((w*3+1)*h);
 for(let y=0;y<h;y++)Buffer.from(pixels.subarray(y*w*3,(y+1)*w*3)).copy(raw,y*(w*3+1)+1);
 function chunk(tag,data){const n=Buffer.alloc(4);n.writeUInt32BE(data.length);const body=Buffer.concat([Buffer.from(tag),data]);let crc=0xffffffff;for(const b of body){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}const end=Buffer.alloc(4);end.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([n,body,end])}
 return 'data:image/png;base64,'+Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]).toString('base64')
}
test('taller orb row recognizes three full slots per category without counting hearts',()=>{
 assert.deepEqual(countOrbs(fixture()),[2,3,2,3]);
 assert.deepEqual(countOrbs(fixture(37)),[2,3,2,3]);
});
test('missing printed total is recovered only from verified color rows and explicit date',()=>{
 const image=pngURI(fixture()),text='Daily Orbs\nDecember 31 2026';
 const e=enrichOrbsOCR(text,image),result=validateSubmission(e,'2026-12-31',{ocr:true});
 assert.equal(result.score.score,10);
 assert.deepEqual(parseRounds(e,result.score,{ocr:true}),[2,3,2,3]);
 assert.equal(enrichOrbsOCR('Daily Orbs',image),'Daily Orbs');
 assert.equal(enrichOrbsOCR(text+'\n9 orbs earned',image),text+'\n9 orbs earned');
});
test('targeted OCR recovery uses actual header date, never assumes today or overrides conflicting totals',async()=>{
 const image=pngURI(fixture()),date='2026-12-31';
 const r=await recoverOrbsOCR('unreadable',image,async rect=>rect.top===0?'Daily Orbs\nDecember 31 2026':'10 orbs earned');
 assert.equal(validateSubmission(r,date,{ocr:true}).score.score,10);
 const bad=await recoverOrbsOCR('unreadable',image,async rect=>rect.top===0?'Daily Orbs\nDecember 31 2026':'9 orbs earned');
 assert.equal(bad,'unreadable');
 const noDate=await recoverOrbsOCR('unreadable',image,async rect=>rect.top===0?'Daily Orbs':'10 orbs earned');
 assert.ok(validateSubmission(noDate,date,{ocr:true}).error);
});
test('OCR merged day and year on a Daily Orbs receipt gives explicit date, including zero-orb categories',async()=>{
 const {normalizeOrbsOCR}=await import('../gateway/orbs-image.mjs');
 const input='Daily Orbs\nJanuary 12027\n7 orbs earned';
 const parsed=validateSubmission(normalizeOrbsOCR(input),'2027-01-01',{ocr:true});
 assert.deepEqual(parsed.score,{game:'orbs',score:7,date:'2027-01-01',puzzle:'2027-01-01'});
 assert.equal(normalizeOrbsOCR('Daily Orbs\nDecember 312026'),'Daily Orbs\nDecember 31 2026');
 assert.equal(normalizeOrbsOCR('ordinary chat\nJanuary 12027'),'ordinary chat\nJanuary 12027');
 assert.ok(validateSubmission(normalizeOrbsOCR('Daily Orbs\nJanuary 322027\n7 orbs earned'),'2027-01-01',{ocr:true}).error);
 assert.ok(validateSubmission(normalizeOrbsOCR('Daily Orbs\nJanuary 22027\n7 orbs earned'),'2027-01-01',{ocr:true}).error);
 assert.ok(validateSubmission(normalizeOrbsOCR('Daily Orbs\nJanuary 1\n7 orbs earned'),'2027-01-01',{ocr:true}).error);
});

test('colored partial orb is not counted as full, even with a colored rim',()=>{
 assert.deepEqual(countOrbs(fixture(37,true)),[2,3,2,3]);
});
test('in-game superscript date is repaired only if explicit weekday corroborates it',async()=>{
 const {normalizeOrbsOCR}=await import('../gateway/orbs-image.mjs');
 const input='Daily Orbs Beta\n< Prev Saturday, January 2°49, 2027\n9 orbs earned';
 assert.equal(validateSubmission(normalizeOrbsOCR(input),'2027-01-02',{ocr:true}).score.date,'2027-01-02');
 assert.ok(validateSubmission(normalizeOrbsOCR('Daily Orbs\nSaturday, January 24, 2027\n9 orbs earned'),'2027-01-31',{ocr:true}).error);
 assert.ok(validateSubmission(normalizeOrbsOCR('Daily Orbs\nMonday, January 2°49, 2027\n9 orbs earned'),'2027-01-02',{ocr:true}).error);
});
