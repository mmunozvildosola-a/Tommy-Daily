'use client';
import {useEffect,useRef,useState} from 'react';
import {adjacentDate,dateLabel,monthCells,monthLabel,shiftMonth} from '../lib/calendar.js';

export default function DateCalendar({date,today,dates,onChange,loading}){
  const [open,setOpen]=useState(false);
  const [month,setMonth]=useState('');
  const container=useRef(null), trigger=useRef(null);
  const available=new Set(dates);
  const firstMonth=(dates[0]||today).slice(0,7),lastMonth=today.slice(0,7);
  const prev=adjacentDate(date,-1,available,today),next=adjacentDate(date,1,available,today);
  const close=()=>setOpen(false);
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!container.current?.contains(e.target))setOpen(false)};
    const escape=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)};
  },[open]);
  function select(value){onChange(value);close();trigger.current?.focus()}
  return <div className="calendar-row" ref={container}>
    <button type="button" className="date-arrow" aria-label="Día anterior" disabled={!prev||loading} onClick={()=>select(prev)}>‹</button>
    <div className="calendar-center">
      <button type="button" ref={trigger} className="calendar-trigger" aria-expanded={open} aria-controls="daily-calendar" disabled={!date||!today||loading} onClick={()=>{setMonth(date.slice(0,7));setOpen(!open)}}>
        <span>{date?dateLabel(date):'Cargando fecha…'}</span><span aria-hidden="true">⌄</span>
      </button>
      {open&&month&&<div className="calendar-popover" id="daily-calendar" role="group" aria-label="Seleccionar fecha">
        <div className="calendar-month">
          <button type="button" className="date-arrow" aria-label="Mes anterior" disabled={month<=firstMonth} onClick={()=>setMonth(m=>shiftMonth(m,-1))}>‹</button>
          <strong>{monthLabel(month)}</strong>
          <button type="button" className="date-arrow" aria-label="Mes siguiente" disabled={month>=lastMonth} onClick={()=>setMonth(m=>shiftMonth(m,1))}>›</button>
        </div>
        <div className="calendar-grid">
          {['L','M','X','J','V','S','D'].map(d=><span key={d} className="calendar-weekday">{d}</span>)}
          {monthCells(month).map((d,i)=>d?<button key={d} type="button" className={'calendar-day'+(d===date?' current-date':'')} disabled={!available.has(d)||d>today} aria-label={dateLabel(d)} aria-pressed={d===date} aria-current={d===today?'date':undefined} onClick={()=>select(d)}>{Number(d.slice(8))}</button>:<span key={'blank'+i}/>)}
        </div>
        {date!==today&&<button type="button" className="calendar-today" onClick={()=>select(today)}>Volver a hoy</button>}
      </div>}
    </div>
    <button type="button" className="date-arrow" aria-label="Día siguiente" disabled={!next||loading} onClick={()=>select(next)}>›</button>
  </div>
}
