import './globals.css';
import {themeInitScript} from '../lib/site-theme.js';
export const metadata={title:'Daily Bois',description:'Clasificación de juegos diarios.'};
export default function RootLayout({children}){return <html lang="es" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:themeInitScript}}/></head><body>{children}</body></html>}
