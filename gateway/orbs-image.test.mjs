import test from 'node:test';
import assert from 'node:assert/strict';
import {countOrbs,decodeColorPNG,enrichOrbsOCR} from './orbs-image.mjs';
import {deflateSync} from 'node:zlib';
// Synthetic pixels emulate the geometric layout; no private screenshots in Git.
function fixture(counts,{light=false,missing=false}={}){
 const w=600,h=670,channels=3,pixels=new Uint8Array(w*h*3).fill(light?245:20);
 const set=(x,y,col)=>pixels.set(col,(y*w+x)*3),colors=[[255,148,15],[75,170,85],[55,155,235],[164,69,186]];
 for(let row=0;row<4;row++){const y=170+row*130;if(missing&&row===3)continue;
  for(let yy=y;yy<y+3;yy++)for(let x=25;x<575;x++)set(x,yy,colors[row]);
  for(let j=0;j<3;j++)for(let yy=-11;yy<=11;yy++)for(let xx=-11;xx<=11;xx++){const d=xx*xx+yy*yy;if(d<=121&&(j<counts[row]||d>=72))set(510+j*26+xx,y+24+yy,j<counts[row]?colors[row]:[112,112,112]);}
 }
 return {w,h,channels,pixels};
}
test('four aligned orb rows count filled colored circles, not empty slots',()=>{
 for(const light of [false,true])assert.deepEqual(countOrbs(fixture([2,2,3,0],{light})),[2,2,3,0]);
 assert.deepEqual(countOrbs(fixture([0,0,0,0])),[0,0,0,0]);
 assert.equal(countOrbs(fixture([2,2,3,0],{missing:true})),null);
 assert.equal(decodeColorPNG('bad'),null);
});
test('OCR only enriched when recognizable and all four rows verified',()=>{
 assert.equal(enrichOrbsOCR('Daily Orbs December 25th, 2026','bad'),'Daily Orbs December 25th, 2026');
 // Minimal PNG, no CRC needed for this decoder; it is generated locally by Tesseract.
 const {w,h,pixels}=fixture([2,2,3,0]);const raw=Buffer.alloc((w*3+1)*h);
 for(let y=0;y<h;y++)raw.set(pixels.subarray(y*w*3,(y+1)*w*3),y*(w*3+1)+1);
 const chunk=(type,data)=>{const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8);return b};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2;
 const uri='data:image/png;base64,'+Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
 assert.match(enrichOrbsOCR('Daily Orbs December 25th, 2026',uri),/7 orbs earned\nOrbs by color: 2,2,3,0$/);
 assert.equal(enrichOrbsOCR('Normal image December 25th, 2026',uri),'Normal image December 25th, 2026');
});
test('interrupted divider lines still recognize the four distinct colors',()=>{
 const im=fixture([3,1,0,2]);
 for(let row=0;row<4;row++)for(let y=170+row*130;y<173+row*130;y++)for(let x=50;x<575;x+=45)im.pixels.fill(20,(y*im.w+x)*3,(y*im.w+x)*3+6);
 assert.deepEqual(countOrbs(im),[3,1,0,2]);
});
