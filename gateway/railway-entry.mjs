// The local PC gateway is unaffected by this cloud-only entrypoint.
process.umask(0o077);
if(process.env.GATEWAY_ACTIVE==='true'){
  const mounted=process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if(!mounted||mounted!=='/data')throw Error('Persistent /data volume required; refusing to link WhatsApp.');
  process.env.WHATSAPP_AUTH_DIR='/data/.wa-auth';
  await import('./gateway.mjs');
}else{
  console.log('Gateway standby: WhatsApp disconnected; no scores or reports will be sent.');
  try{
    const base=process.env.TOMMY_BASE_URL||'https://tommy-daily.vercel.app';
    const response=await fetch(base.replace(/\/$/,'')+'/api/leaderboard?period=daily',{signal:AbortSignal.timeout(15000)});
    console.log('Dashboard connectivity:',response.ok?'OK':'HTTP '+response.status);
  }catch{console.error('Dashboard connectivity: unavailable');}
  // A deliberately incomplete request checks authentication without touching the DB.
  if(process.env.GATEWAY_TOKEN){
    const probe=async()=>{
      try{
        const base=process.env.TOMMY_BASE_URL||'https://tommy-daily.vercel.app';
        const result=await fetch(base.replace(/\/$/,'')+'/api/gateway',{
          method:'POST',headers:{authorization:'Bearer '+process.env.GATEWAY_TOKEN,'content-type':'application/json'},
          body:'{}',signal:AbortSignal.timeout(15000)
        });
        const data=await result.json();
        const ok=result.status===403&&data.error==='Grupo no autorizado.';
        console.log('Gateway credential check:',ok?'OK (authenticated; no data written)':'HTTP '+result.status);
        return ok;
      }catch{console.error('Gateway credential check: unavailable');return false;}
    };
    for(let attempt=0;attempt<6;attempt++){
      if(await probe())break;
      if(attempt<5)await new Promise(resolve=>setTimeout(resolve,30000));
    }
  }
  setInterval(()=>{},60000);
}
