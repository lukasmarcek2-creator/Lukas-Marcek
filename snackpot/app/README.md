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

## Skúšobná doba podnikov a automatický report

| Premenná | Význam |
|---|---|
| `ADMIN_TOKEN` | Heslo pre admin API (`Authorization: Bearer …`) |
| `SMTP_URL` | Napr. `smtps://partner%40snackpot.eu:HESLO@smtp.websupport.sk:465` – bez nej sa nič neodošle |
| `MAIL_FROM` | Odosielateľ, napr. `Snackpot <partner@snackpot.eu>` |
| `MAIL_REPLY_TO` | Kam pôjdu odpovede podnikov |
| `AUTO_SEND_TRIAL_REPORTS` | `true` = dobré reporty sa odošlú samy; inak čakajú na admina |

```bash
# 1. Zmluva s podnikom → začne 3-mesačná skúšobná doba
curl -X POST $URL/api/admin/venue-account -H "authorization: Bearer $ADMIN_TOKEN" -H 'content-type: application/json' \
  -d '{"venueId":"demo-4","plan":"gastro","contactName":"Frau Huber","contactEmail":"wirt@example.com","lang":"de"}'
# 2. Pripravené reporty (server ich kontroluje každých 6 h)
curl $URL/api/admin/outbox -H "authorization: Bearer $ADMIN_TOKEN"
# 3. Náhľad v prehliadači / odoslanie
open "$URL/api/admin/outbox/<id>/preview"   # s hlavičkou Authorization
curl -X POST $URL/api/admin/outbox/<id>/send -H "authorization: Bearer $ADMIN_TOKEN"
```
