export const games = {
  krillion: {name:'Krillion', unit:'points'},
  magnitudle: {name:'Magnitudle – Size It Up', unit:'points', max:500},
  maptap: {name:'MapTap', unit:'points'},
  orbs: {name:'Daily Orbs', unit:'orbs', max:12}
};
export const defaults = {
  krillion:{number:162,date:'2026-12-24'},
  magnitudle:{number:137,date:'2026-12-24'}
};
export function dayAt(date=new Date(), zone='America/Santiago') {
  const p = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-');
}
export function validDate(s) {
  return typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
}
export function shift(s,n) {
  if(!validDate(s)||!Number.isSafeInteger(n)||Math.abs(n)>100000) return null;
  const d=new Date(s); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10);
}
const months='january february march april may june july august september october november december'.split(' ');
const monthPattern=months.join('|');
function readDate(text, today, explicitYear=false) {
  const m=text.match(new RegExp('\\b('+monthPattern+')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4})\\b)?','i'));
  if(!m || (explicitYear&&!m[3])) return null;
  const build=y=>String(y)+'-'+String(months.indexOf(m[1].toLowerCase())+1).padStart(2,'0')+'-'+m[2].padStart(2,'0');
  const year=Number(today.slice(0,4));
  const candidates=m[3]?[build(m[3])]:[build(year),build(year-1)];
  return candidates.find(d=>validDate(d)&&d<=today)||null;
}
function number(s) {
  if(typeof s!=='string'||!/^\d+$/.test(s)) return NaN;
  return Number(s);
}
export function validScore(game,score) {
  return Object.hasOwn(games,game)&&Number.isSafeInteger(score)&&score>=0&&score<=(games[game].max??1_000_000);
}
export function parseOrbsShare(text,today){
  if(typeof text!=='string'||!validDate(today))return null;
  text=text.replace(/\r/g,'').replace(/\u00a0/g,' ');
  const share=text.match(/^\s*Daily\s*Orbs\s+([^\n]+)\n\s*https?:\/\/(?:www\.)?dailyorbs\.com\/(\d{4}-\d{2}-\d{2})(?:[?#][^\s]*)?\s*\n([\s\S]+?)\s*$/i);
    if(share){
      const date=readDate(share[1],today,true), tokens=[...share[3].replace(/[\s\uFE0F]/gu,'')];
      const colors=['🟠','🟢','🔵','🟣'], hearts=['🧡','💚','💙','💜'];
      const counts=colors.map(c=>tokens.filter(t=>t===c).length);
      let last=-1,ordered=true;
      for(const t of tokens){const i=Math.max(colors.indexOf(t),hearts.indexOf(t));if(i>=0){if(i<last)ordered=false;last=i;}}
      if(date&&date===share[2]&&tokens.length>0&&tokens.every(t=>colors.includes(t)||hearts.includes(t)||t==='🏆')&&ordered&&counts.every(n=>n<=3))return {date,counts,score:counts.reduce((a,b)=>a+b,0)};
    }
  return null;
}
export function parse(text,{today=dayAt(),anchors=defaults,ocr=false}={}) {
  if(!validDate(today)) throw Error('Invalid submission date');
  const s=String(text??'').replace(/\r/g,'').replace(/\u00a0/g,' ');
  const matches=[];
  const add=(game,score,date,puzzle)=>{
    if(validScore(game,score)&&validDate(date)&&date<=today) matches.push({game,score,date,puzzle});
  };
  // Numeric OCR receipts and native emoji shares are distinct formats.
  const orbs=s.match(/\b(\d+)\s+orbs?\s+earned\b/i);
  const title=/\bdaily\s*orbs\b/i.test(s);
  if(orbs&&(ocr||title)) {
    const date=readDate(s,today,true); add('orbs',number(orbs[1]),date,date);
  }else {
    const share=parseOrbsShare(s,today);
    if(share)add('orbs',share.score,share.date,share.date);
  }
  const k=s.match(/(?:^|\n)\s*Krillion\s*#\s*(\d+)[^\n]*\n\s*(\d+)\s*(?:\n|$)/i);
  if(k) {
    const a=anchors.krillion; const n=number(k[1]);
    if(a) add('krillion',number(k[2]),shift(a.date,n-a.number),String(n));
  }
  const map=s.match(/(?:^|\n)\s*(?:https?:\/\/)?(?:www\.)?maptap\.gg\/?\s+([^\n]+)\n[\s\S]*?\bFinal\s+score\s*:\s*(\d+)\b/i);
  if(map) {
    const date=readDate(map[1],today); add('maptap',number(map[2]),date,date);
  }
  const mag=s.match(/(?:^|\n)\s*Size\s+It\s+Up\s*#\s*(\d+)[^\n]*\n\s*\n?\s*Score\s*:\s*(\d+)\s*\/\s*500\b/i);
  if(mag) {
    const a=anchors.magnitudle; const n=number(mag[1]);
    if(a) add('magnitudle',number(mag[2]),shift(a.date,n-a.number),String(n));
  }
  return matches;
}
