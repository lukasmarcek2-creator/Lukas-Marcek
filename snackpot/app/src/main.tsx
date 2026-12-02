import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { DEMO, installDemoApi } from './demo';
import { warmUpAuth } from './auth';
import { preloadMenu } from './preload';
import { TableApp } from './TableApp'; // malé – priamo v hlavnom balíku, bez ďalšieho čakania

if (DEMO) installDemoApi();

const root = ReactDOM.createRoot(document.getElementById('root')!);
const q = new URLSearchParams(location.search);
const venue = q.get('venue');
const table = q.get('table');

if (venue && table) {
  // QR na stole: menu sa začne sťahovať hneď a načíta sa iba ľahká časť appky
  preloadMenu(venue);
  root.render(<React.StrictMode><TableApp venueId={venue} table={table} code={q.get('t')} /></React.StrictMode>);
} else if (q.has('partner')) {
  // portál a registrácia pre podniky
  import('./PartnerApp').then(({ PartnerApp }) => root.render(<React.StrictMode><PartnerApp /></React.StrictMode>));
} else {
  import('./App').then(({ App }) => root.render(<React.StrictMode><App /></React.StrictMode>));
}

// Inštalovateľná appka (PWA) – nie v ukážke ani v natívnej appke (Capacitor)
const isNative = Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
if (!DEMO && !isNative && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* appka funguje aj bez neho */ });
  });
}

// Anonymné prihlásenie (ak je zapnuté) až po vykreslení – menu a objednávku nezdrží
setTimeout(warmUpAuth, 300);
