import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource-variable/inter';
import 'leaflet/dist/leaflet.css';
import './index.css';
import { DEMO, installDemoApi } from './demo';

if (DEMO) installDemoApi();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Inštalovateľná appka (PWA) – nie v ukážke ani v natívnej appke (Capacitor)
const isNative = Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
if (!DEMO && !isNative && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* appka funguje aj bez neho */ });
  });
}
