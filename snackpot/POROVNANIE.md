# Stará verzia snackpot.eu (1.1.0) vs. nová appka

Zdroj: verejná stránka www.snackpot.eu a jej JavaScript, načítané 1. 12. 2026. Zoznam funkcií vznikol automatickým čítaním kódu, preto môžu byť drobné nepresnosti.

## Funkcie

| Oblasť | Stará verzia | Nová appka | Stav |
|---|---|---|---|
| Overenie bločku | sken RKSV QR + AI (`/api/analyze`), výsledok sa počíta v prehliadači | server overí pokladňu podniku, čerstvosť a jednorazovosť; podvod cez prehliadač nie je možný | ✅ lepšie |
| Výška cashbacku | „až 15 %“ | % z účtu, vyššie pri 1. návšteve, strop, happy hour, jackpot | ✅ |
| Mapa | Leaflet, len vymyslené podniky + 3 skutočné názvy | partneri + skutočné podniky z OSM, „Chcem tu Snackpot“ | ✅ lepšie |
| Filtre a vyhľadávanie | Kaviarne / Reštaurácie / Bary / Pekárne / Happy hour, vyhľadávanie | rovnaké filtre + vyhľadávanie, platia aj pre mapu a podniky v okolí | ✅ doplnené |
| Odporúčanie kamaráta | 5 € obom po prvom skene | 3 € obom po prvej **overenej** návšteve | ✅ |
| **Denná truhla** (streak) | áno, každých 24 h | len týždenná séria | ❌ chýba |
| **Questy / misie** | 5 questov (napr. „3 kaviarne vo Viedni“, „víkend nad 40 €“) | len gastro bingo | ❌ chýba |
| **Ligy Bronz → Diamant** | 5 líg podľa XP, vyššia liga = cashback ×1,05 až ×1,25 | XP sa zbiera, ligy nie sú | ❌ chýba |
| **Rebríček / sezóna** | áno (top 3, odpočet sezóny, ceny) | nie | ❌ chýba |
| **Social Table** (skupinový bonus) | 2 osoby +10 %, 3–4 +20 %, 5+ +30 % | nie (v pláne ako „spoločný stôl“) | ❌ chýba |
| Peňaženka: história transakcií | áno | zostatok + história návštev a bonusov | ✅ doplnené |
| Výplata na IBAN (SEPA) | sľubovaná, min. 5 € | zámerne nie (právne riziko – e-peniaze) | ⚠️ treba právny posudok |
| **Prihlásenie** | Firebase: Google, e-mail, anonymne | len anonymné ID zariadenia | ❌ chýba (Google/Apple to vyžadujú kvôli mazaniu účtu) |
| **Profil: odznaky, štatistiky, svetlý režim** | áno | jazyk + súkromie | ❌ chýba |
| Objednávanie zo stola (QR menu) | digitálne menu, košík, objednávka na stôl/izbu | menu, košík, poznámka, stav objednávky; QR stola s tajným kódom; obsluha: živé objednávky so zvukom, editor menu, stoly, tlač QR | ✅ doplnené |
| Jazyky | DE, EN, SK, CS, HU | DE, EN, SK, CS, HU | ✅ doplnené |
| **Návod + 30 s video** | áno | nie | ❌ chýba |
| Inštalácia ako appka (PWA) | manifest, ikony, service worker, centrum aktualizácií | manifest, ikony, service worker (automatické aktualizácie), skratka „Skenovať“ | ✅ doplnené |
| Impressum + Datenschutz | kompletné texty (ECG, MedienG, UGB, GDPR) | DE/SK/EN podľa skutočného spracúvania; údaje prevádzkovateľa z nastavení `LEGAL_*` | ✅ doplnené – treba vyplniť údaje |
| B2B prihlásenie | PIN 1234 / 9999 (demo, nebezpečné) | bezpečný prístupový kód podniku zo servera | ✅ lepšie |
| B2B dashboard | dnešné návštevy, tržba, cashback, priemerný bloček | 30 dní: noví/vracajúci sa hostia, tržby, náklad v %, návštevy podľa hodín | ✅ (chýba „dnes“ a priemerný bloček) |
| Happy hour z dashboardu | 2 h jedným klikom | ľubovoľný čas a násobok na dnes | ✅ |
| **Kampane podniku** | „+ nová kampaň“ | nie | ❌ chýba |
| P&L export do PDF | áno | nie | ➖ nepotrebné (rozhodnutie majiteľa) |
| QR stojany na stôl | áno | áno | ✅ |
| Dochádzka personálu | nie | áno (PIN + GPS) | ✅ navyše |
| Skúšobná doba + report podniku | nie | 3 mesiace zadarmo + automatický report | ✅ navyše |
| Server a dáta | Firebase / Firestore | Cloud Run + Cloud Storage | ✅ |

## Riziká starej verzie (zmiznú prepnutím)
- Sľub „skutočné peniaze, kedykoľvek na IBAN cez SEPA“ (regulovaná činnosť).
- „Kryptografická kontrola bločku“ – podpis RKSV sa v skutočnosti neoveruje.
- Skutočné názvy podnikov v ukážkových dátach (Flann O'Brien Irish Pub, AlpenStub'n Restaurant, Zwettler's Wirtshaus).
- Demo PIN 1234 / 9999 pre B2B portál.

## Odporúčané poradie doplnenia
1. ✅ **Hotové (december 2026):** Impressum + Datenschutz, PWA, filtre a vyhľadávanie, história peňaženky, CS + HU, objednávanie zo stola. Písmo a mapová knižnica sú navyše na vlastnom serveri (žiadne Google Fonts / unpkg).
2. **Hneď po prepnutí:** ligy, questy, denná truhla, rebríček, Social Table, prihlásenie (Google / e-mail).
3. **Samostatný projekt:** kampane, návod a video, online platba objednávok.
