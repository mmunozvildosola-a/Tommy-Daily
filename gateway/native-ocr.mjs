// Local-only image decoding and OCR. No chat contents or images are persisted.
import {spawn} from 'node:child_process';
import {enrichOrbsOCR,decodeColorPNG,countOrbs,normalizeOrbsOCR} from './orbs-image.mjs';

function run(file,args,input,{timeout=15000,maxOutput=12000}={}){
 return new Promise(resolve=>{
  let child;try{child=spawn(file,args,{stdio:['pipe','pipe','ignore'],windowsHide:true});}catch{return resolve(null);}
  let done=false,size=0;const parts=[];
  const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(value);};
  const fail=()=>{child.kill();finish(null);};
  const timer=setTimeout(fail,timeout);
  child.on('error',()=>finish(null));child.stdin.on('error',()=>{});
  child.stdout.on('data',chunk=>{if(done)return;size+=chunk.length;if(size>maxOutput)return fail();parts.push(chunk);});
  child.on('close',code=>finish(code===0?Buffer.concat(parts):null));
  child.stdin.end(input);
 });
}
function imageType(b){
 if(!Buffer.isBuffer(b)||b.length<12||b.length>8*1024*1024)return null;
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpeg';
 if(b.readBigUInt64BE(0)===0x89504e470d0a1a0an)return 'png';
 if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp';
 return null;
}
const limits=['-limit','memory','96MiB','-limit','map','128MiB','-limit','disk','0','-limit','thread','1','-limit','width','8192','-limit','height','8192'];
const recognize=async (b,psm='3')=>(await run('tesseract',['stdin','stdout','-l','eng','--psm',psm],b))?.toString('utf8')||'';
const title=/\bdaily\s*[o0]rbs\b/i;
const date=/(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?[,]?\s+\d{4}/i;
export async function nativeImageOCR(bytes){
 const type=imageType(bytes);if(!type)return {text:'',available:false};
 // Force the input codec from the magic bytes; never pass an untrusted path.
 const raster=await run('convert',[...limits,type+':-','-auto-orient','-resize','1600x1600>','-alpha','off','-depth','8','-strip','png24:-'],bytes,{maxOutput:12*1024*1024});
 if(!raster)return {text:'',available:false};
 const imageColor='data:image/png;base64,'+raster.toString('base64');
 let text=normalizeOrbsOCR(await recognize(raster));
 // If the image has the four verified orb rows but OCR missed its centered
 // title/date or footer, retry those regions with single-block segmentation.
 const decoded=decodeColorPNG(imageColor);
 const counts=title.test(text)||!text?countOrbs(decoded):null;
 if(decoded&&(counts||title.test(text))&&(!date.test(text)||!title.test(text)||! /\b\d+\s+orbs?\s+earned\b/i.test(text))){
  const {w,h}=decoded;
  const crop=async(top,height)=>{
   const region=await run('convert',[...limits,'png:-','-crop',w+'x'+height+'+0+'+top,'+repage','png24:-'],raster,{maxOutput:12*1024*1024});
   return region?recognize(region,'6'):'';
  };
  const header=normalizeOrbsOCR(await crop(0,Math.floor(h*.29))),footer=await crop(Math.floor(h*.80),h-Math.floor(h*.80));
  if(title.test(header)&&date.test(header)){
   const printed=text.match(/\b(\d+)\s+orbs?\s+earned\b/i),recovered=footer.match(/\b(\d+)\s+orbs?\s+earned\b/i);
   if(!printed||!recovered||printed[1]===recovered[1])text=header+'\n'+(recovered?footer:printed?printed[0]:footer);
  }
 }
 // Tiny thumbs can lose the spacing and footer letters. Retry an upscaled
 // raster for OCR only; the independent color detector still uses native pixels.
 if(decoded&&Math.max(decoded.w,decoded.h)<1100&&(title.test(text)||counts)&&(!date.test(text)||!/\b\d+\s+orbs?\s+earned\b/i.test(text))){
  const larger=await run('convert',[...limits,'png:-','-resize','1100x1100<','-depth','8','png24:-'],raster,{maxOutput:12*1024*1024});
  if(larger){
   const retry=normalizeOrbsOCR(await recognize(larger));
   const oldTotal=text.match(/\b(\d+)\s+orbs?\s+earned\b/i),newTotal=retry.match(/\b(\d+)\s+orbs?\s+earned\b/i);
   const oldDate=text.match(date),newDate=retry.match(date);
   if(title.test(retry)&&newDate&&newTotal&&(!oldDate||oldDate[0].replace(/\s+/g,' ')===newDate[0].replace(/\s+/g,' '))&&(!oldTotal||oldTotal[1]===newTotal[1]))text=retry;
  }
 }
 const enriched=enrichOrbsOCR(text,imageColor);
 return {text:enriched,available:true};
}
