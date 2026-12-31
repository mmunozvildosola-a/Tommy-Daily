'use client';
import {useEffect,useState} from 'react';
import {games,shift} from '../../../lib/games.js';
import {selectRival} from '../../../lib/rivals.js';
const titles={krillion:'Krillion',magnitudle:'Size It Up',maptap:'MapTap',orbs:'Daily Orbs'};
import {BrandMark,GameIcon} from '../../game-icons.js';
import ThemeToggle from '../../theme-toggle.js';
const continentNames={Africa:'África',Asia:'Asia',Europe:'Europa','North America':'Norteamérica','South America':'Sudamérica',Oceania:'Oceanía',Antarctica:'Antártida'};
const months={monthly:'Mes',yearly:'Año',alltime:'Histórico'};
const fmt=n=>n==null?'—':Number(n).toLocaleString('es-CL',{maximumFractionDigits:1});
const pct=n=>n==null?'—':fmt(n)+'%';
const shortDate=date=>new Date(date+'T12:00:00Z').toLocaleDateString('es-CL',{day:'numeric',month:'short',timeZone:'UTC'});
function Stat({label,value,unit}){return <div><small>{label}</small><strong>{value}</strong>{unit&&<span>{unit}</span>}</div>}
function ScoreGraph({history,game}){
  if(!history.length)return <div className="empty">Sin resultados en este período.</div>;
  const W=720,H=230,L=52,R=18,T=16,B=35;
  const lo=Date.parse(history[0].date),hi=Date.parse(history.at(-1).date),range=Math.max(86400000,hi-lo);
  const max=Math.max(game==='orbs'?12:game==='magnitudle'?500:game==='maptap'?1000:100,...history.map(r=>r.score));
  const x=date=>L+(Date.parse(date)-lo)/range*(W-L-R);
  const y=score=>T+(1-score/max)*(H-T-B);
  return <div className="chartbox"><svg viewBox={'0 0 '+W+' '+H} role="img" aria-label={'Evolución de puntajes de '+titles[game]}>
    {[0,.25,.5,.75,1].map(t=><g key={t}><line x1={L} x2={W-R} y1={y(max*t)} y2={y(max*t)} stroke="var(--line)" strokeDasharray="4 4"/><text x={L-8} y={y(max*t)+4} textAnchor="end" className="charttext">{fmt(max*t)}</text></g>)}
    {history.map((r,i)=>i>0&&shift(history[i-1].date,1)===r.date?<line key={'l'+r.date} x1={x(history[i-1].date)} y1={y(history[i-1].score)} x2={x(r.date)} y2={y(r.score)} stroke="var(--accent)" strokeWidth="2.5"/>:null)}
    {history.map(r=><circle key={r.date} cx={x(r.date)} cy={y(r.score)} r="3.7" fill={r.statsOnly?"none":"var(--accent)"} stroke={r.statsOnly?"var(--accent)":undefined} strokeWidth={r.statsOnly?"1.8":undefined}><title>{shortDate(r.date)}: {fmt(r.score)}{r.statsOnly?" · Sin puntos de liga":""}</title></circle>)}
    <text x={L} y={H-10} className="charttext">{shortDate(history[0].date)}</text>
    {history.length>1&&<text x={W-R} y={H-10} textAnchor="end" className="charttext">{shortDate(history.at(-1).date)}</text>}
  </svg><p className="footnote">Puntajes originales; los días sin partida se muestran como interrupciones.{history.some(r=>r.statsOnly)&&' Los puntos huecos son partidas personales sin LP.'}</p></div>;
}
function Bar({label,value,detail}){return <div className="statbar"><div><span>{label}</span><strong>{pct(value)}</strong></div><div className="track"><i style={{width:(value??0)+'%'}}/></div>{detail&&<small>{detail}</small>}</div>}
function Extra({game,extra:e}){
 if(game==='krillion')return <><h3>Umbrales de puntaje</h3>{e.milestones.map(m=><Bar key={m.threshold} label={'Más de '+m.threshold} value={m.rate}/>)}</>;
 if(game==='magnitudle')return <><h3>Precisión y rondas</h3><div className="metrics"><Stat label="Precisión" value={pct(e.accuracy)}/><Stat label="Rondas perfectas" value={fmt(e.perfectRounds)} /></div><p className="footnote">Rondas detalladas de {e.details} partidas.</p></>;
 if(game==='maptap')return <><h3>Precisión por continente</h3>{e.continents.length>1&&<div className="continent-extremes">{[['Más fuerte',e.continents[0].accuracy],['Más débil',e.continents.at(-1).accuracy]].map(([label,v])=><div key={label}><small>{label}</small><b>{e.continents.filter(c=>c.accuracy===v).map(c=>continentNames[c.name]).join(', ')}</b><span>{pct(v)}</span></div>)}</div>}{e.continents.length?e.continents.map(c=><Bar key={c.name} label={continentNames[c.name]} value={c.accuracy} detail={c.rounds+' rondas'}/>):<div className="empty">Aún no hay rondas con continente verificado.</div>}<div className="metrics"><Stat label="Casi perfectas (≥95)" value={pct(e.nearPerfect)}/><Stat label="Rondas clasificadas" value={fmt(e.classified)}/><Stat label="Rondas con datos" value={fmt(e.rounds)}/></div><p className="footnote">Promedio sin ponderación de las rondas de días anteriores. Se excluyen ubicaciones sin verificar.</p></>;
 return <><h3>Orbs</h3><div className="metrics"><Stat label="Partidas perfectas (12/12)" value={fmt(e.perfect)}/></div><h3>Promedio por color</h3><div className="orb-color-stats">{['Naranja','Verde','Azul','Morado'].map((name,i)=><div className="orb-color-stat" key={name} style={{'--orb-color':['var(--orange)','var(--green)','var(--blue)','var(--purple)'][i]}}><span className="orb-color-label" aria-label={name} title={name}><i aria-hidden="true"/></span><strong>{fmt(e.colorAverages?.[i])}<small> / 3</small></strong><div className="track"><i style={{width:((e.colorAverages?.[i]??0)/3*100)+'%'}}/></div></div>)}</div><p className="footnote">{e.details?e.details+' partidas con colores verificados; se excluyen las partidas sin desglose.':'Aún no hay partidas con colores verificados.'}</p></>;
}
const seasonMonths=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const awardNames={1:'Campeón',2:'2.º lugar',3:'3.er lugar'};
const awardMedals={1:'🥇',2:'🥈',3:'🥉'};
function SeasonBanners({awards}){
 if(!awards?.length)return null;
 return <section className="season-awards" aria-label="Podios de temporada">{awards.map(a=>{
   const label=a.period==='yearly'?a.key:seasonMonths[Number(a.key.slice(5,7))-1]+' '+a.key.slice(0,4);
   return <div key={a.period+':'+a.key} className={'season-banner season-rank-'+a.rank+(a.period==='yearly'?' season-annual':'')}>
     <span className="season-medal" aria-hidden="true">{awardMedals[a.rank]}</span>
     <div className="season-label"><small>{label}</small><strong>{awardNames[a.rank]}</strong></div>
   </div>;
 })}</section>;
}
export default function PlayerProfile({id,initialGame}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[period,setPeriod]=useState('monthly'),[game,setGame]=useState(Object.hasOwn(games,initialGame)?initialGame:'krillion'),[opponent,setOpponent]=useState('');
 useEffect(()=>{let live=true;fetch('/api/player/'+encodeURIComponent(id),{cache:'no-store'}).then(async r=>{const x=await r.json();if(!r.ok)throw Error(x.error);if(live)setData(x)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[id]);
 const overview=data?.periods?.alltime?.summary,s=data?.periods?.[period]?.games?.[game],comparison=selectRival(s?.headToHead,opponent);
 return <main className={'theme-'+game}>
  <header className="top"><a className="brand brandlink" href="/"><BrandMark/><h1>Daily Bois</h1></a><div className="header-actions"><a className="backlink" href="/">← Clasificación</a><ThemeToggle/></div></header>
  {error?<div className="error" role="alert">{error}</div>:!data?<p className="empty">Cargando estadísticas…</p>:<>
   <div className="profileheading"><div className="profileavatar">{[...data.player.name][0]?.toUpperCase()}</div><div><h2>{data.player.name}</h2><p>Resumen histórico</p></div></div>
   <SeasonBanners awards={data.awards}/>
   <div className="metrics profilemetrics"><Stat label="Partidas" value={fmt(overview.played)}/><Stat label="Victorias por juego" value={fmt(overview.victories)}/><Stat label="Podios por juego" value={fmt(overview.podiums)}/><Stat label="Racha actual" value={fmt(overview.current)} unit="días"/><Stat label="Mayor racha" value={fmt(overview.longest)} unit="días"/><Stat label="Participación" value={pct(overview.participation)}/></div>
   <section className="panel overall-profile">
    <h3>🏆 Clasificación general</h3>
    <div className="tablewrap"><table><thead><tr><th scope="col">Período</th><th scope="col">Pos.</th><th scope="col">Pts liga</th><th scope="col" title="Primeros lugares diarios">🥇</th><th scope="col" title="Podios diarios">🏅</th></tr></thead>
    <tbody>{['monthly','yearly'].map(p=>{const r=data.overall?.[p];return <tr key={p}><td>{months[p]}</td><td>{r?.rank==null?'—':'#'+fmt(r.rank)}</td><td className="score"><strong>{fmt(r?.total)}</strong></td><td>{fmt(r?.victories)}</td><td>{fmt(r?.podiums)}</td></tr>})}</tbody></table></div>
    <p className="footnote">Puntos de liga de los cuatro juegos. 🥇 Primeros lugares y 🏅 podios de la clasificación general diaria, con al menos un rival. Empates comparten posición.</p>
   </section>
   <nav className="games" aria-label="Juegos">{Object.keys(games).map(g=><button key={g} className={'game '+g+(g===game?' active':'')} aria-pressed={g===game} onClick={()=>{setGame(g);setOpponent('')}}><GameIcon game={g}/><b>{titles[g]}</b><span className="indicator"/></button>)}</nav>
   <section className="panel profilepanel"><div className="sectionhead"><h2><span className="sectiondot"/>{titles[game]}</h2><div className="periods" aria-label="Período">{Object.keys(months).map(p=><button key={p} className={p===period?'selected':''} aria-pressed={p===period} onClick={()=>{setPeriod(p);setOpponent('')}}>{months[p]}</button>)}</div></div>
    <div className="metrics profilemetrics"><Stat label="Partidas" value={fmt(s.played)}/><Stat label="Avg" value={fmt(s.average)}/><Stat label="PB" value={fmt(s.best)}/><Stat label="Win rate" value={pct(s.winRate)}/><Stat label="Podios" value={pct(s.podiumRate)}/><Stat label="Pts liga / partida" value={fmt(s.leagueEfficiency)}/><Stat label="Racha actual" value={fmt(s.current)} unit="días"/><Stat label="Mayor racha" value={fmt(s.longest)} unit="días"/><Stat label="Participación" value={pct(s.participation)}/></div>
    <p className="footnote">Tasas de victoria y podio: días con al menos un rival; los empates comparten posición. Participación histórica desde la primera partida registrada.{s.statsOnly>0&&' Incluye '+s.statsOnly+' partidas personales sin LP ni efecto en victorias, podios o duelos.'}</p>
    <div className="profileblock"><h3>Evolución de puntajes</h3><ScoreGraph history={s.history} game={game}/></div>
    <div className="profileblock"><Extra game={game} extra={s.extra}/></div>
    <div className="profileblock"><h3>Duelo directo</h3>{comparison?<><label className="opponentlabel">Rival <select value={comparison.id} onChange={e=>setOpponent(e.target.value)}>{s.headToHead.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><div className="metrics"><Stat label="Ganadas" value={fmt(comparison.won)}/><Stat label="Empates" value={fmt(comparison.tied)}/><Stat label="Perdidas" value={fmt(comparison.lost)}/></div><p className="footnote">Solo partidas del mismo juego y fecha.</p></>:<div className="empty">No hay enfrentamientos en este período.</div>}</div>
   </section><footer>Daily Bois <span>·</span> Hora de Chile</footer>
  </>}
 </main>;
}
