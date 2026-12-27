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
  setInterval(()=>{},60000);
}
