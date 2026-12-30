'use client';
import {useEffect,useState} from 'react';
import {themeKey,normalizeTheme} from '../lib/site-theme.js';

export default function ThemeToggle(){
  const [theme,setTheme]=useState('dark');
  useEffect(()=>{
    setTheme(normalizeTheme(document.documentElement.dataset.theme));
    function onStorage(event){
      if(event.key!==themeKey&&event.key!==null)return;
      const next=normalizeTheme(event.newValue);
      document.documentElement.dataset.theme=next;
      setTheme(next);
    }
    window.addEventListener('storage',onStorage);
    return ()=>window.removeEventListener('storage',onStorage);
  },[]);
  function toggle(){
    const next=normalizeTheme(document.documentElement.dataset.theme)==='dark'?'light':'dark';
    document.documentElement.dataset.theme=next;
    setTheme(next);
    try{localStorage.setItem(themeKey,next)}catch{}
  }
  const label=theme==='light'?'Cambiar a modo oscuro':'Cambiar a modo claro';
  return <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={toggle}>
    <span aria-hidden="true" className="theme-sun">☀</span><span aria-hidden="true" className="theme-moon">☾</span>
  </button>;
}
