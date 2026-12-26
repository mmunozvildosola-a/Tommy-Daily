import {archiveUrl,extractContinents} from './maptap-meta.js';
import {validDate} from './games.js';
export async function syncMaptapDay(client,date,today){
 if(!validDate(date)||date>=today)return;
 try{
  const {data:existing,error}=await client.from('maptap_continents').select('continents,checked_at').eq('played_on',date).maybeSingle();
  if(error||existing?.continents)return;
  const now=new Date(),cutoff=new Date(now.getTime()-86400000).toISOString();
  if(existing){
   const {data,error}=await client.from('maptap_continents').update({checked_at:now.toISOString()}).eq('played_on',date).is('continents',null).lt('checked_at',cutoff).select('played_on').maybeSingle();
   if(error||!data)return;
  }else{
   const {error}=await client.from('maptap_continents').insert({played_on:date,continents:null,checked_at:now.toISOString()});
   if(error)return;
  }
  const response=await fetch(archiveUrl(date),{signal:AbortSignal.timeout(5000),cache:'no-store',redirect:'error'});
  if(!response.ok)return;
  const continents=extractContinents(await response.text(),date);
  if(continents)await client.from('maptap_continents').update({continents}).eq('played_on',date).is('continents',null);
 }catch{ /* Optional metadata must never interrupt score registration. */ }
}
