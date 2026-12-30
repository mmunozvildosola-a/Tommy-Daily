export const themeKey='daily-bois-theme';
export function normalizeTheme(value){return value==='light'?'light':'dark'}
export const themeInitScript=`try{document.documentElement.dataset.theme=localStorage.getItem(${JSON.stringify(themeKey)})==='light'?'light':'dark'}catch{document.documentElement.dataset.theme='dark'}`;
