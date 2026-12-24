'use client';
import {useState,useEffect,useMemo} from 'react';
import {createClient} from '@supabase/supabase-js';
import {dayAt,games,validDate} from '../lib/games.js';
import {periods,summarize,groupRecords,saveMemory} from '../lib/rank.js';
import {validateSubmission} from '../lib/submission.js';
import {demoResults,demoPlayer,samples} from '../lib/demo.js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const demo=!url&&!key;
const supabase=url&&key?createClient(url,key):null;
const icons={orbs:'✦',krillion:'🦐',maptap:'◎',magnitudle:'↔'};
const titles={orbs:'Daily Orbs',krillion:'Krillion',maptap:'MapTap',magnitudle:'Size It Up'};
const format=n=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
const periodLabel={daily:'Hoy',monthly:'Mes',yearly:'Año',alltime:'Histórico'};
const displayScore=(game,n)=>format(n)+(game==='orbs'?' orbes':game==='magnitudle'?'/500':' pts');
export default function Dashboard(){
  const [date,setDate]=useState('');
  const [period,setPeriod]=useState('monthly');
  const [game,setGame]=useState('orbs');
  const [rows,setRows]=useState([]);
  const [remote,setRemote]=useState(null);
  const [session,setSession]=useState(null);
  const [ready,setReady]=useState(false);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [text,setText]=useState('');
  const [ocr,setOcr]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [listError,setListError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const current=dayAt();setDate(current);
    if(demo){setRows(demoResults(current));setReady(true);return;}
    if(!supabase){setReady(true);return;}
    let live=true;
    supabase.auth.getSession().then(({data})=>{if(live){setSession(data.session);setReady(true);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,newSession)=>{if(live){setSession(newSession);setRemote(null);setReady(true);}});
    return()=>{live=false;subscription.unsubscribe()};
  },[]);
  useEffect(()=>{
    if(demo||!ready||!supabase)return;
    let live=true;setListError('');setRemote(null);
    fetch('/api/leaderboard?period='+period,{headers:session?{Authorization:'Bearer '+session.access_token}:{},cache:'no-store'}).then(async r=>{
      const body=await r.json();if(!r.ok)throw Error(body.error||'No se pudo cargar la clasificación.');
      if(live){setRemote(body);setDate(body.date);}
    }).catch(e=>{if(live)setListError(e.message)});
    return()=>{live=false};
  },[session,period,revision,ready]);
  const demoData=useMemo(()=>validDate(date)?{tables:summarize(rows,period,date),records:Object.fromEntries(['monthly','yearly','alltime'].map(p=>[p,groupRecords(summarize(rows,p,date))]))}:null,[rows,period,date]);
  const data=demo?demoData:remote;
  const board=data?.tables?.[game]||[];
  const records=data?.records||{};
  const best=records.monthly?.[game]?.best;
  const currentPlayer=demo?demoPlayer:remote?.player?.id;
  const personal=board.find(r=>r.id===currentPlayer);
  async function signIn(e){
    e.preventDefault();setError('');setBusy(true);
    try{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;setPassword('');}
    catch(e){setError('No se pudo iniciar sesión. Revisa tus datos.')}finally{setBusy(false)}
  }
  function selectGame(g){setGame(g);}
  async function submit(e){
    e.preventDefault();setMessage('');setError('');setBusy(true);
    try{
      if(demo){
        const parsed=validateSubmission(text,date,{ocr});
        if(parsed.error)throw Error(parsed.error);
        const result=saveMemory(rows,demoPlayer,'Jugador 2',parsed.score);
        if(result.status==='conflict')throw Error('Ya existe otro puntaje para esa partida.');
        setRows(result.rows);setGame(parsed.score.game);
        setMessage(result.status==='saved'?'Puntaje guardado en la demo.':'Ese puntaje ya está registrado.');
      }else{
        const r=await fetch('/api/submit',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({text,ocr})});
        const result=await r.json();
        if(!r.ok)throw Error(result.status==='conflict'?'Ya existe otro puntaje para esa partida.':result.error||'No se pudo guardar.');
        setGame(result.score.game);setRevision(n=>n+1);setMessage(result.status==='saved'?'Puntaje registrado.':'Ese puntaje ya está registrado.');
      }
      setText('');setOcr(false);
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  async function imageInput(file){
    if(!file)return;
    setError('');setMessage('');setBusy(true);
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>10*1024*1024){setError('Selecciona una imagen PNG, JPEG o WebP de hasta 10 MB.');setBusy(false);return;}
    let worker;
    try {
      setMessage('Leyendo captura localmente…');
      const {createWorker}=await import('tesseract.js');
      const root=location.origin+'/ocr';
      worker=await createWorker('eng',1,{workerPath:root+'/worker.min.js',corePath:root+'/tesseract-core-lstm.wasm.js',langPath:root,workerBlobURL:false,logger:m=>{if(m.status==='recognizing text')setMessage('Leyendo captura… '+Math.round(m.progress*100)+'%')}});
      const {data:{text:recognized}}=await worker.recognize(file);
      setText(recognized);setOcr(true);setMessage('Texto extraído. Revísalo antes de guardar.');
    }catch(e){setError('No se pudo leer la captura. Pega el texto compartido.');setMessage('')}
    finally{if(worker)await worker.terminate();setBusy(false)}
  }
  return <main>
    <header className="top"><div className="brand"><span className="brandmark">T</span><span>Tommy &amp; Daily<span className="branddot">.</span></span></div><div className="right">{demo?<span className="pill">Demo · datos ficticios</span>:session?<><span className="user">{remote?.player?.name||"Mi cuenta"}</span><button className="quiet" onClick={()=>supabase.auth.signOut()}>Cerrar sesión</button></>:<span className="pill">Tabla pública</span>}</div></header>
    <section className="hero"><div><div className="eyebrow">JUEGOS DIARIOS</div><h1>Cada día cuenta<span>.</span></h1><p>Cuatro juegos. Todos tus resultados.</p></div><div className="date">{date?new Date(date+'T12:00:00Z').toLocaleDateString('es-CL',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}):'Cargando…'}</div></section>
    {!ready?<div className="panel">Cargando…</div>:!demo&&!supabase?<div className="panel">Configuración de Supabase incompleta.</div>:<>
    <nav className="games" aria-label="Juegos">{Object.keys(games).map(g=><button key={g} className={'game '+g+(g===game?' active':'')} aria-pressed={g===game} onClick={()=>selectGame(g)}><span className="gameicon">{icons[g]}</span><span><b>{titles[g]}</b><small>{g==='orbs'?'Orbes':g==='magnitudle'?'De 500':'Puntos'}</small></span><span className="indicator"/></button>)}</nav>
    {listError&&<div className="error" role="alert">{listError}</div>}
    <div className="workspace"><section className="panel standings">
      <div className="sectionhead"><div><span className="eyebrow">CLASIFICACIÓN</span><h2>{titles[game]} · clasificación</h2></div><div className="periods">{periods.map(p=><button key={p} aria-pressed={period===p} className={period===p?'selected':''} onClick={()=>setPeriod(p)}>{periodLabel[p]}</button>)}</div></div>
      <div className="metrics"><div><small>Jugadores</small><strong>{board.length}</strong></div><div><small>Récord mensual</small><strong>{best==null?'—':format(best)}</strong><span>{games[game].unit==='orbs'?'orbes':'pts'}</span></div><div><small>Tu posición</small><strong>{personal?'#'+personal.rank:'—'}</strong></div></div>
      <div className="tablewrap"><table><thead><tr><th>Pos.</th><th>Jugador</th><th>Total</th>{period!=='daily'&&<><th>Partidas</th><th>Prom.</th><th>Mejor</th></>}</tr></thead><tbody>{board.map(r=><tr key={r.id} className={r.id===currentPlayer?'me':''}><td><span className={'rank rank'+r.rank}>{String(r.rank).padStart(2,'0')}</span></td><td><div className="player"><span className="avatar">{r.name[0].toUpperCase()}</span><span>{r.name}{r.id===currentPlayer&&<small className="you">tú</small>}</span></div></td><td><strong>{format(r.total)}</strong></td>{period!=='daily'&&<><td>{r.played}</td><td>{format(r.average)}</td><td>{format(r.best)}</td></>}</tr>)}</tbody></table>{!board.length&&<div className="empty">{!demo&&!remote&&!listError?'Cargando clasificación…':'Aún no hay resultados en este período.'}</div>}</div><p className="footnote">La clasificación usa solo el puntaje acumulado de cada juego. El promedio y el mejor puntaje son informativos.</p>
      <div className="recordhead"><h3>Récords</h3></div><div className="records">{['monthly','yearly','alltime'].map(p=>{const r=records[p]?.[game];return <div key={p} className="record"><small>{p==='monthly'?'Este mes':p==='yearly'?'Este año':'Histórico'}</small><strong>{r?.best==null?'—':displayScore(game,r.best)}</strong><span>{r?.players?.join(', ')||'Sin resultados'}</span></div>})}</div>
    </section>
    <aside>{!demo&&!session?<form className="panel signin" onSubmit={signIn}><h2>Acceso de jugadores</h2><p>Usa la cuenta habilitada por el administrador.</p><label>Correo<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Contraseña<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<div className="error" role="alert">{error}</div>}<button className="primary" disabled={busy}>{busy?'Ingresando…':'Iniciar sesión'}</button></form>:<form className="panel submission" onSubmit={submit}><div className="eyebrow">REGISTRAR RESULTADO</div><h2>Registra tu partida</h2><p>Pega el texto compartido del juego o lee una captura.</p><label htmlFor="result">Resultado compartido</label><textarea id="result" rows={7} value={text} onChange={e=>setText(e.target.value)} placeholder="Pega tu resultado aquí…" required/>
    <label className="upload"><span>＋ Leer captura</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{imageInput(e.target.files[0]);e.target.value=''}}/></label>
    {demo&&<button type="button" className="quiet sample" onClick={()=>{setText(samples(date)[game]);setOcr(false);setError('');setMessage('Ejemplo cargado.');}}>Usar resultado de ejemplo</button>}
    <button disabled={busy||!text.trim()||(!demo&&!remote)} className="primary" type="submit">{busy?'Procesando…':'Guardar puntaje'}</button>
    {message&&<div className="success" role="status">{message}</div>}{error&&<div className="error" role="alert">{error}</div>}
    <div className="privacy">Las capturas permanecen en tu navegador. Solo se guarda el puntaje validado.</div></form>}
    <div className="panel note"><span className="dot"/><h3>Conexión WhatsApp</h3><p>Aún no conectada. Puedes registrar resultados manualmente.</p></div></aside></div></>}
    <footer>Tommy & Daily <span>•</span> Hora de Chile · puntajes originales</footer>
  </main>
}
