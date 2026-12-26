import {validDate} from './games.js';
const regions={
 Africa:'DZ AO BJ BW BF BI CV CM CF TD KM CG CD DJ EG GQ ER SZ ET GA GM GH GN GW CI KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW',
 Asia:'AF AM AZ BH BD BT BN KH CN CY GE HK IN ID IR IQ IL JP JO KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TM AE UZ VN YE',
 Europe:'AL AD AT BY BE BA BG HR CZ DK EE FI FR DE GI GR GG HU IS IE IM IT JE XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO SM RS SK SI ES SE CH UA GB VA FO',
 'North America':'AI AG AW BS BB BZ BM BQ CA KY CR CU CW DM DO SV GL GD GP GT HT HN JM MQ MX MS NI PA PR BL KN LC MF PM VC SX TT TC US VG VI',
 'South America':'AR BO BR CL CO EC FK GF GY PY PE SR UY VE GS',
 Oceania:'AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TK TO TV VU WF',
 Antarctica:'AQ'
};
const display=new Intl.DisplayNames(['en'],{type:'region'});
const norm=s=>s.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
const map=new Map(Object.entries(regions).flatMap(([continent,codes])=>codes.split(' ').map(code=>[norm(display.of(code)),continent])));
for(const [name,continent] of Object.entries({'USA':'North America','United States':'North America','England':'Europe','Scotland':'Europe','Wales':'Europe','Northern Ireland':'Europe','UK':'Europe','Vatican City':'Europe','Czech Republic':'Europe','Kosovo':'Europe','South Korea':'Asia','North Korea':'Asia','South Sandwich Islands':'South America','Christmas Island':'Asia','Cocos Islands':'Asia','French Guiana':'South America','Guadeloupe':'North America','New Caledonia':'Oceania','French Polynesia':'Oceania','Réunion':'Africa','Mayotte':'Africa'}))map.set(norm(name),continent);
export function continentFor(place){
 if(typeof place!=='string')return 'Unknown';
 const parts=place.split(',').map(norm);
 // Overseas territories take priority over sovereign country; do not guess transcontinental cities.
 for(const p of parts)if(['guadeloupe','french guiana','new caledonia','french polynesia','reunion','mayotte','christmas island','cocos islands','greenland','faroe islands'].includes(p))return map.get(p)||'Unknown';
 if(parts.at(-1)==='russia')return /(?:leningrad|smolensk|kaliningrad|moscow|st\. petersburg)/i.test(place)?'Europe':'Unknown';
 if(['turkiye','turkey','kazakhstan'].includes(parts.at(-1)))return 'Unknown';
 return map.get(parts.at(-1))||'Unknown';
}
export function archiveUrl(date){
 if(!validDate(date))throw Error('Invalid archive date');
 const d=new Date(date+'T12:00:00Z');
 return 'https://maptap.gg/history/'+new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'}).format(d)+d.getUTCDate();
}
export function extractContinents(html,date){
 const match=html.match(/window\.DAY_STORIES\s*=\s*(\[[^\n]*?\]);/);
 if(!match)return null;
 try{
  const stories=JSON.parse(match[1]),locations=Array(5).fill(null);
  for(const s of stories){
   if(typeof s.id!=='string'||!s.id.startsWith(date+'-')||!Array.isArray(s.locIndex)||!Array.isArray(s.places)||s.locIndex.length!==s.places.length)return null;
   for(let j=0;j<s.locIndex.length;j++){const i=s.locIndex[j];if(!Number.isInteger(i)||i<0||i>4||locations[i]!==null||typeof s.places[j]!=='string')return null;locations[i]=continentFor(s.places[j]);}
  }
  return locations.every(x=>x!==null)?locations:null;
 }catch{return null}
}
