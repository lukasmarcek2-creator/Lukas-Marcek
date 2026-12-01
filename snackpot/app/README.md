# Snackpot PWA — Kompletný Zdrojový Kód

## Rýchle spustenie (Lokálne)
1. Nainštalujte balíčky:
   ```bash
   npm install
   ```
2. Nastavte API kľúč pre Gemini AI (voliteľné pre živú analýzu fotiek):
   ```bash
   export GEMINI_API_KEY="vas_api_kluc"
   ```
3. Spustite vývojový server (Frontend + Backend API):
   ```bash
   npm run dev
   ```
   Aplikácia beží na `http://localhost:3000` (alebo Vite na `http://localhost:5173`).

## Obsiahnuté moduly
- **Gastro Radar & Leaflet Mapa** (`src/components/VenueMap.tsx`) — Zlaté zvýraznenie partnerov vs. nepartnerov.
- **2-fázová AI & e-Kasa / RKSV Verifikácia** (`server.ts`) — SHA-256 ochrana proti duplicitným bločkom, GPS geofencing (< 150 m) a Gemini Vision AI kontrola reálnosti jedla.
- **B2B Stempel Systém (Zeiterfassung)** — Prihlasovanie personálu QR kódom + osobným PIN kódom s GPS kontrolou priamo na prevádzke.
- **Crowdsourcing („Tip na podnik“)** — Získanie 10 € kreditu na večeru za odporúčanie nového podniku.
