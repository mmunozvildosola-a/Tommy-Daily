import test from 'node:test';
import assert from 'node:assert/strict';
import {POST} from '../app/api/gateway/route.js';
import {POST as report} from '../app/api/gateway/report/route.js';
test('backend test group permits only read-only commands, not scores, aliases or report claims',async()=>{
 const values={GATEWAY_TOKEN:'x'.repeat(40),WHATSAPP_GROUP_ID:'111@g.us',WHATSAPP_TEST_GROUP_ID:'222@g.us'};
 const original=Object.fromEntries(Object.keys(values).map(k=>[k,process.env[k]]));
 Object.assign(process.env,values);
 const req=(body)=>new Request('https://example.test',{method:'POST',headers:{authorization:'Bearer '+values.GATEWAY_TOKEN},body:JSON.stringify({groupId:values.WHATSAPP_TEST_GROUP_ID,senderId:'123@lid',...body})});
 try{
  for(const action of ['score','register',undefined,'claim'])assert.equal((await POST(req({action}))).status,403);
  assert.equal((await report(req({action:'claim'}))).status,403);
  const res=await POST(req({action:'command',command:'help'}));
  assert.equal(res.status,200);assert.equal((await res.json()).status,'reply');
  assert.equal((await POST(req({groupId:'333@g.us',action:'command',command:'help'}))).status,403);
 }finally{for(const [k,v] of Object.entries(original))if(v===undefined)delete process.env[k];else process.env[k]=v;}
});
