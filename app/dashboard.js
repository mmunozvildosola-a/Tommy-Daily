'use client';
import {useState,useEffect,useMemo} from 'react';
import {dayAt,games,validDate} from '../lib/games.js';
import {periods,summarize,groupRecords,isLeaguePeriod} from '../lib/rank.js';
import {demoResults} from '../lib/demo.js';
const demo=!process.env.NEXT_PUBLIC_SUPABASE_URL&&!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
import {BrandMark,GameIcon} from './game-icons.js';
const titles={orbs:'Daily Orbs',krillion:'Krillion',maptap:'MapTap',magnitudle:'Size It Up'};
const format=n=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
const periodLabel={daily:'Hoy',monthly:'Mes',yearly:'Año',alltime:'Histórico'};
const unit=game=>game==='orbs'?'orbs':'pts';
const displayScore=(game,n)=>format(n)+(game==='orbs'?' orbs':game==='magnitudle'?'/500':' pts');
export default function Dashboard(){
  const [date,setDate]=useState('');
  const [period,setPeriod]=useState('daily');
  const [game,setGame]=useState('krillion');
  const [remote,setRemote]=useState(null);
  const [listError,setListError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{setDate(dayAt());},[]);
  useEffect(()=>{
    if(demo)return;
    let live=true;setListError('');setRemote(null);
    fetch('/api/leaderboard?period='+period,{cache:'no-store'}).then(async response=>{
      const body=await response.json();
      if(!response.ok)throw Error(body.error||'No se pudo cargar la clasificación.');
      if(live){setRemote(body);setDate(body.date);}
    }).catch(e=>{if(live)setListError(e.message)});
    return()=>{live=false};
  },[period,revision]);
  const demoData=useMemo(()=>{
    if(!validDate(date))return null;
    const rows=demoResults(date);
    return {tables:summarize(rows,period,date),records:Object.fromEntries(['monthly','yearly','alltime'].map(p=>[p,groupRecords(summarize(rows,p,date))]))};
  },[period,date]);
  const data=demo?demoData:remote;
  const board=data?.tables?.[game]||[];
  const records=data?.records||{};
  const best=records.monthly?.[game]?.best;
  const league=isLeaguePeriod(period);
  const historical=period==='alltime';
  return <main className={'theme-'+game}>
    <header className="top">
      <div className="brand"><BrandMark/><h1>Daily Bois</h1></div>
      <div className="header-right">
        {demo&&<span className="pill">Demo · datos ficticios</span>}
        <span className="date">{date?new Date(date+'T12:00:00Z').toLocaleDateString('es-CL',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}):'Cargando…'}</span>
      </div>
    </header>
    <nav className="games" aria-label="Juegos">
      {Object.keys(games).map(g=><button key={g} className={'game '+g+(g===game?' active':'')} aria-pressed={g===game} onClick={()=>setGame(g)}>
        <GameIcon game={g}/><span><b>{titles[g]}</b><small>{g==='orbs'?'orbs':g==='magnitudle'?'De 500':'Puntos'}</small></span><span className="indicator" aria-hidden="true"/>
      </button>)}
    </nav>
    {listError&&<div className="error" role="alert">{listError}</div>}
    <section className="panel standings">
      <div className="sectionhead">
        <h2><span className="sectiondot" aria-hidden="true"/>{titles[game]}</h2>
        <div className="sectioncontrols">
          <div className="periods" aria-label="Período">{periods.map(p=><button key={p} aria-pressed={period===p} className={period===p?'selected':''} onClick={()=>setPeriod(p)}>{periodLabel[p]}</button>)}</div>
          <button className="refresh" aria-label="Actualizar clasificación" title="Actualizar clasificación" onClick={()=>setRevision(n=>n+1)} disabled={!demo&&!remote&&!listError}>↻</button>
        </div>
      </div>
      <div className="metrics">
        <div><small>Jugadores</small><strong>{board.length}</strong></div>
        <div><small>Partidas registradas</small><strong>{format(board.reduce((n,row)=>n+row.played,0))}</strong></div>
        <div><small>Récord mensual</small><strong>{best==null?'—':format(best)}</strong><span>{unit(game)}</span></div>
      </div>
      <div className="tablewrap"><table>
        <thead><tr><th>Pos.</th><th>Jugador</th>{historical?<><th title="Primeros lugares" aria-label="Primeros lugares">🥇</th><th title="Podios" aria-label="Podios">🏅</th></>:<th>{league?'Pts liga':'Total ('+unit(game)+')'}</th>}{period!=='daily'&&<><th>Partidas</th><th>Prom.</th><th>Mejor</th></>}</tr></thead>
        <tbody>{board.map(r=><tr key={r.id}><td><span className={'rank rank'+r.rank}>{r.rank===1?'🥇':r.rank===2?'🥈':r.rank===3?'🥉':String(r.rank).padStart(2,'0')}</span></td><td><div className="player"><span className="avatar" aria-hidden="true">{[...r.name][0].toUpperCase()}</span>{demo?<span>{r.name}</span>:<a className="playerlink" href={'/player/'+encodeURIComponent(r.id)+'?game='+game}>{r.name}</a>}</div></td>{historical?<><td className="score"><strong>{format(r.victories)}</strong></td><td>{format(r.podiums)}</td></>:<td className="score"><strong>{format(r.total)}</strong></td>}{period!=='daily'&&<><td>{r.played}</td><td>{format(r.average)}</td><td>{format(r.best)}</td></>}</tr>)}</tbody>
      </table>{!board.length&&<div className="empty">{!data&&!listError?'Cargando clasificación…':'Aún no hay resultados en este período.'}</div>}</div>
      <p className="footnote">{historical?'🥇 Primeros lugares · 🏅 Podios. Desempate por podios; partidas con al menos un rival, empates comparten posición.':league?'10 pts por jugar + 10 por cada jugador superado ese día. Empates no suman puntos extra. Prom. y mejor muestran puntajes originales.':'Clasificación por puntaje original acumulado. El promedio y el mejor puntaje son informativos.'}</p>
      <div className="recordhead"><h3>Récords</h3></div>
      <div className="records">{['monthly','yearly','alltime'].map(p=>{const r=records[p]?.[game];return <div key={p} className="record"><small>{p==='monthly'?'Este mes':p==='yearly'?'Este año':'Histórico'}</small><strong>{r?.best==null?'—':displayScore(game,r.best)}</strong><span>{r?.players?.join(', ')||'Sin resultados'}</span></div>})}</div>
    </section>
    <footer className="dashboard-footer"><div>Daily Bois <span>·</span> Hora de Chile</div><a className="score-boost" href="/get-good" lang="en">Increase your scores for only $0.99!</a></footer>
  </main>
}
