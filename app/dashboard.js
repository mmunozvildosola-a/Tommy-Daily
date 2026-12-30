'use client';
import {useState,useEffect,useMemo} from 'react';
import {dayAt,games,validDate} from '../lib/games.js';
import {periods,summarize,summarizeOverall,groupRecords,isLeaguePeriod} from '../lib/rank.js';
import {demoResults} from '../lib/demo.js';
const demo=!process.env.NEXT_PUBLIC_SUPABASE_URL&&!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
import {BrandMark,GameIcon} from './game-icons.js';
import {defaultSort,toggleSort,sortLeaderboard} from '../lib/table-sort.js';
import DateCalendar from './date-calendar.js';
import ThemeToggle from './theme-toggle.js';
const titles={orbs:'Daily Orbs',krillion:'Krillion',maptap:'MapTap',magnitudle:'Size It Up'};
const format=n=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
const periodLabel={daily:'Diario',monthly:'Mes',yearly:'Año',alltime:'Histórico'};
const unit=game=>game==='orbs'?'orbs':'pts';
const displayScore=(game,n)=>format(n)+(game==='orbs'?' orbs':game==='magnitudle'?'/500':' pts');
function SortHeader({column,label,description=label,sort,onSort}){
  const active=sort.key===column;
  const direction=active?sort.direction:null;
  return <th scope="col" aria-sort={active?(direction==='asc'?'ascending':'descending'):undefined}>
    <button type="button" className={'sort-header'+(active?' sort-active':'')} onClick={()=>onSort(column)} aria-label={'Ordenar por '+description} title={'Ordenar por '+description}>
      <span>{label}</span><span className="sort-arrow" aria-hidden="true">{direction==='asc'?'↑':direction==='desc'?'↓':'↕'}</span>
    </button>
  </th>;
}
export default function Dashboard(){
  const [today,setToday]=useState('');
  const [selectedDate,setSelectedDate]=useState('');
  const [availableDates,setAvailableDates]=useState([]);
  const [period,setPeriod]=useState('daily');
  const date=period==='daily'&&selectedDate?selectedDate:today;
  const [game,setGame]=useState('krillion');
  const [remote,setRemote]=useState(null);
  const [listError,setListError]=useState('');
  const [revision,setRevision]=useState(0);
  const [sort,setSort]=useState(defaultSort);
  const onSort=column=>setSort(current=>toggleSort(current,column));
  const [overallSort,setOverallSort]=useState(defaultSort);
  const onOverallSort=column=>setOverallSort(current=>toggleSort(current,column));
  useEffect(()=>{if(demo)setToday(dayAt());},[]);
  useEffect(()=>{
    if(demo)return;
    let live=true;setListError('');setRemote(null);
    const params=new URLSearchParams({period});
    if(period==='daily'&&selectedDate)params.set('date',selectedDate);
    fetch('/api/leaderboard?'+params,{cache:'no-store'}).then(async response=>{
      const body=await response.json();
      if(!response.ok)throw Error(body.error||'No se pudo cargar la clasificación.');
      if(live){setRemote(body);setToday(body.today||body.date);if(period==='daily')setAvailableDates(body.availableDates||[]);}
    }).catch(e=>{if(live)setListError(e.message)});
    return()=>{live=false};
  },[period,revision,selectedDate]);
  const demoData=useMemo(()=>{
    if(!validDate(date)||!validDate(today))return null;
    const rows=demoResults(today);
    return {availableDates:[...new Set(rows.map(r=>r.date))].sort(),tables:summarize(rows,period,date),overall:summarizeOverall(rows,period,date),records:Object.fromEntries(['monthly','yearly','alltime'].map(p=>[p,groupRecords(summarize(rows,p,date))]))};
  },[period,date,today]);
  const data=demo?demoData:remote?.period===period&&(!selectedDate||period!=='daily'||remote.date===selectedDate)?remote:null;
  const board=data?.tables?.[game]||[];
  const sortedBoard=sortLeaderboard(board,sort);
  const records=data?.records||{};
  const overall=sortLeaderboard(data?.overall||[],overallSort);
  const best=records.monthly?.[game]?.best;
  const league=isLeaguePeriod(period);
  const historical=period==='alltime';
  const pastDay=period==='daily'&&date&&today&&date!==today;
  return <main className={'theme-'+game}>
    <header className="top">
      <div className="brand"><BrandMark/><h1>Daily Bois</h1></div>
      <div className="header-actions"><div className="header-right">
        {demo&&<span className="pill">Demo · datos ficticios</span>}
        {period!=='daily'&&<span className="date">{date?new Date(date+'T12:00:00Z').toLocaleDateString('es-CL',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}):'Cargando…'}</span>}
      </div><ThemeToggle/></div>
    </header>
    <nav className="games" aria-label="Juegos">
      {Object.keys(games).map(g=><button key={g} className={'game '+g+(g===game?' active':'')} aria-pressed={g===game} onClick={()=>{setGame(g);setSort(defaultSort);}}>
        <GameIcon game={g}/><span><b>{titles[g]}</b><small>{g==='orbs'?'orbs':g==='magnitudle'?'De 500':'Puntos'}</small></span><span className="indicator" aria-hidden="true"/>
      </button>)}
    </nav>
    {period==='daily'&&<DateCalendar date={date} today={today} dates={demo?demoData?.availableDates||[]:availableDates} loading={!demo&&!data&&!listError} onChange={value=>{setRemote(null);setSelectedDate(value===today?'':value);setSort(defaultSort);setRevision(n=>n+1);}}/>}
    {listError&&<div className="error" role="alert">{listError}</div>}
    <section className="panel standings">
      <div className="sectionhead">
        <h2><span className="sectiondot" aria-hidden="true"/>{titles[game]}</h2>
        <div className="sectioncontrols">
          <div className="periods" aria-label="Período">{periods.map(p=><button key={p} aria-pressed={period===p} className={period===p?'selected':''} onClick={()=>{setPeriod(p);setSort(defaultSort);}}>{periodLabel[p]}</button>)}</div>
          <button className="refresh" aria-label="Actualizar clasificación" title="Actualizar clasificación" onClick={()=>setRevision(n=>n+1)} disabled={!demo&&!remote&&!listError}>↻</button>
        </div>
      </div>
      <div className="metrics">
        <div><small>Jugadores</small><strong>{board.length}</strong></div>
        <div><small>Partidas registradas</small><strong>{format(board.reduce((n,row)=>n+row.played,0))}</strong></div>
        <div><small>Récord mensual</small><strong>{best==null?'—':format(best)}</strong><span>{unit(game)}</span></div>
      </div>
      <div className="tablewrap"><table>
        <thead><tr>
          <SortHeader column="rank" label="Pos." description="posición" sort={sort} onSort={onSort}/>
          <SortHeader column="name" label="Jugador" description="jugador" sort={sort} onSort={onSort}/>
          {historical?<><SortHeader column="victories" label="🥇" description="primeros lugares" sort={sort} onSort={onSort}/><SortHeader column="podiums" label="🏅" description="podios" sort={sort} onSort={onSort}/></>:<SortHeader column="total" label={league?'Pts liga':'Total ('+unit(game)+')'} description={league?'puntos de liga':'puntaje total'} sort={sort} onSort={onSort}/>}
          {period!=='daily'&&<><SortHeader column="played" label="Partidas" description="partidas" sort={sort} onSort={onSort}/><SortHeader column="average" label="Prom." description="promedio" sort={sort} onSort={onSort}/><SortHeader column="best" label="Mejor" description="mejor puntaje" sort={sort} onSort={onSort}/></>}
        </tr></thead>
        <tbody>{sortedBoard.map(r=><tr key={r.id}><td><span className={'rank rank'+r.rank}>{r.rank===1?'🥇':r.rank===2?'🥈':r.rank===3?'🥉':String(r.rank).padStart(2,'0')}</span></td><td><div className="player"><span className="avatar" aria-hidden="true">{[...r.name][0].toUpperCase()}</span>{demo?<span>{r.name}</span>:<a className="playerlink" href={'/player/'+encodeURIComponent(r.id)+'?game='+game}>{r.name}</a>}</div></td>{historical?<><td className="score"><strong>{format(r.victories)}</strong></td><td>{format(r.podiums)}</td></>:<td className="score"><strong>{format(r.total)}</strong></td>}{period!=='daily'&&<><td>{r.played}</td><td>{format(r.average)}</td><td>{format(r.best)}</td></>}</tr>)}</tbody>
      </table>{!board.length&&<div className="empty">{!data&&!listError?'Cargando clasificación…':period==='daily'?'Sin resultados para esta fecha.':'Aún no hay resultados en este período.'}</div>}</div>
      <p className="footnote">{historical?'🥇 Primeros lugares · 🏅 Podios. Desempate por podios; partidas con al menos un rival, empates comparten posición.':league?'10 pts por jugar + 10 por cada jugador superado ese día. Empates no suman puntos extra. Prom. y mejor muestran puntajes originales.':'Clasificación por puntaje original acumulado. El promedio y el mejor puntaje son informativos.'}</p>
      <div className="recordhead"><h3>Récords</h3></div>
      <div className="records">{['monthly','yearly','alltime'].map(p=>{const r=records[p]?.[game];return <div key={p} className="record"><small>{p==='monthly'?(pastDay?'Mes de la fecha':'Este mes'):p==='yearly'?(pastDay?'Año de la fecha':'Este año'):'Histórico'}</small><strong>{r?.best==null?'—':displayScore(game,r.best)}</strong><span>{r?.players?.join(', ')||'Sin resultados'}</span></div>})}</div>
    </section>
    {!historical&&<section className="panel overall-standings">
      <h2>🏆 Clasificación general</h2>
      <div className="tablewrap"><table><thead><tr>
        {([['rank','Pos.','posición'],['name','Jugador','jugador'],['total','Pts liga','puntos de liga'],...(period==='daily'?[]:[['victories','🥇','primeros lugares generales'],['podiums','🏅','podios generales']])]).map(([column,label,description])=><SortHeader key={column} column={column} label={label} description={description} sort={overallSort} onSort={onOverallSort}/>)}
      </tr></thead><tbody>{overall.map(r=><tr key={r.id}><td><span className={'rank rank'+r.rank}>{['','🥇','🥈','🥉'][r.rank]||r.rank}</span></td><td><div className="player"><span className="avatar" aria-hidden="true">{[...r.name][0].toUpperCase()}</span>{demo?r.name:<a className="playerlink" href={'/player/'+encodeURIComponent(r.id)+'?game='+game}>{r.name}</a>}</div></td><td className="score"><strong>{format(r.total)}</strong></td>{period!=='daily'&&<><td>{format(r.victories)}</td><td>{format(r.podiums)}</td></>}</tr>)}</tbody></table>
      {!overall.length&&<div className="empty">{!data&&!listError?'Cargando clasificación…':'Sin resultados.'}</div>}</div>
      <p className="footnote">10 pts por partida + 10 pts por cada rival superado, sumados entre los cuatro juegos. {period!=='daily'?'🥇 Primeros lugares · 🏅 Podios diarios generales (con al menos un rival). ':''}Empates comparten posición.</p>
    </section>}
    <footer className="dashboard-footer"><div>Daily Bois <span>·</span> Hora de Chile</div><a className="score-boost" href="/get-good" lang="en">Increase your scores for only $0.99!</a></footer>
  </main>
}
