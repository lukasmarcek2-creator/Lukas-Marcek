# Snackpot – UX audit (2. 12. 2026)

Predmet auditu je nová appka v tomto repozitári (`snackpot/app`), ktorá sa nasadí na snackpot.eu. Na snackpot.eu dnes beží stará verzia 1.1.0 z AI Studia.

## Merania

| Meranie | Výsledok | Cieľ |
|---|---|---|
| Menu viditeľné po skene QR stola (pomalé 4G 1,6 Mbit/s, 150 ms, CPU 4×) | **4,1–4,4 s** | < 2 s |
| QR → odoslaná objednávka (1 jedlo, automat) | 5,3–5,6 s, 3 ťuknutia | < 30 s človek ✅ |
| Prenesené dáta pri prvom otvorení | **733 kB** (JS 572 kB v jednom súbore, 7 sád písma) | < 250 kB |
| Prístupnosť – automatický test axe (WCAG 2.1 AA), 9 obrazoviek | 2 chyby | 0 |
| Prístupnosť – manuálne v kóde | 4 dialógy bez práce s fokusom, 31 prvkov menších ako 44 px, 11 textov menších ako 12 px, `lang` stránky sa nemení | – |
| Od registrácie prevádzky po QR na stole | **nemožné bez admina** (kód podniku vydáva admin cez API, podniky sú napevno v kóde) | < 10 min |

## Rozpor so zadaním (rozhodnutie majiteľa)

| Zadanie | Stav v kóde | Treba rozhodnúť |
|---|---|---|
| Hosť **zaplatí** v appke | Platba je pri stole u čašníka, online platba nie je | Platobná brána (Stripe / Adyen), firma, podmienky |
| Snackpot zarába **len na provízii z objednávok**, bez paušálu | Kód, web, report podnikom aj agenti počítajú s paušálom 29/49 € + 0,50 €/návšteva + 3-mesačná skúšobná doba | Výška provízie (%), kto ju platí, ako sa vyberá (z platby / mesačnou faktúrou) |
| Firebase (Anonymous Auth) | Nová appka Firebase **nepoužíva**. Hosť je náhodné ID v prehliadači, dáta sú v Cloud Storage. Firebase má stará verzia 1.1.0. | Zaviesť Firebase Anonymous Auth (odporúčam – umožní „Ulož si body“) |
| Questy, ligy, truhla, rebríček, Social Table | Nie sú (je séria, gastro bingo, jackpot, pozvanie) | – (v pláne) |
| Odznak Prototyp/Beta | V novej appke **chýba** | – (doplniť) |

## Nálezy podľa dopadu na ciele

Dopad: 5 = blokuje cieľ · 1 = kozmetika. Ciele: **H** = hosť do 30 s, **P** = prevádzka do 10 min, **N** = návrat.

| # | Problém | Kde | Cieľ | Dopad | Návrh riešenia |
|---|---|---|---|---|---|
| 1 | Prevádzka sa nemôže zaregistrovať sama; podniky sú napevno v kóde (`VENUES` v `data.ts`), prístupový kód vydáva admin príkazom | server, `data.ts` | P | 5 | Podniky v databáze + samoobslužná registrácia `/partner` (e-mail → odkaz na prihlásenie) a sprievodca: podnik → menu → stoly → tlač QR → skúšobná objednávka |
| 2 | Menu po skene QR až za 4,1–4,4 s: jeden 572 kB JS balík (mapa, kamera, QR knižnica, B2B portál), menu sa načíta až po štarte appky | `vite` build, `App.tsx` | H | 5 | Rozdeliť kód (mapa, skener, B2B, tlač sa načítajú až pri použití), menu dopyt hneď pri štarte, ponechať len latin + latin-ext písmo |
| 3 | Pri otvorení QR stola appka hneď pýta **povolenie polohy** (načítava podniky v okolí na pozadí) | `App.tsx` (getPosition pri štarte) | H | 5 | Z QR stola nič nepýtať; polohu pýtať až keď hosť sám otvorí mapu alebo skenuje bloček |
| 4 | Opätovné otvorenie QR stola ukáže **stav starej objednávky** namiesto menu | `OrderFlow.tsx` (localStorage) | H | 4 | Vždy otvoriť menu; rozpracovaná objednávka ako malý pruh hore („Objednávka č. 3 · pripravuje sa“) |
| 5 | Model príjmov v kóde nesedí so zadaním (paušál, poplatok za návštevu, skúšobná doba, report „poplatok vs. tržby“) | `billing.ts`, `trial-jobs.ts`, VenueTab, web, BIZNIS-PLAN, agenti | P, dôvera | 5 | Po rozhodnutí: provízia z objednávok; texty a prehľad podniku podľa toho |
| 6 | Hosť **nemôže zaplatiť** v appke (zadanie to sľubuje) | OrderFlow | H | 4 | Online platba (Stripe Payment Element: Apple Pay / Google Pay / karta) – až po založení firmy a právnom posúdení; dovtedy jasný text „Platíte pri stole“ |
| 7 | Body a peniaze sú viazané na prehliadač (náhodné ID). Safari maže dáta webu po 7 dňoch nepoužívania, takže hosť môže prísť o zostatok | `api.ts` (DEVICE_ID) | N | 5 | Firebase Anonymous Auth + po objednávke „Ulož si body“ (Google / Apple / e-mail); server overuje Firebase token |
| 8 | Chýba dôvod vrátiť sa: questy, denná truhla, ligy, rebríček, Social Table | appka | N | 4 | Denná truhla + 3 questy najprv (len po objednávke / v Odmenách, nikdy v ceste objednávky), ligy a rebríček potom |
| 9 | Dva rôzne QR kódy (stojan „cashback“ a QR stola) – hosť ani podnik nevedia, ktorý je ktorý | VenueTab, MenuPanel | H, P | 4 | Jeden QR na stole: menu → objednávka → po zaplatení bloček → cashback |
| 10 | Chybové hlášky zo servera sú vždy po slovensky (45 hlášok), aj keď je appka v nemčine | `server.ts` | H | 4 | Server vracia kód chyby, appka ho preloží do 5 jazykov |
| 11 | Jazyk sa dá zmeniť len v Profile; v menu turista nevidí, ako prepnúť | OrderFlow | H | 3 | Prepínač jazyka priamo v hlavičke menu (vlajka/kód) |
| 12 | Hosť pri stole nevidí Impressum, Datenschutz ani odznak Beta; v novej appke odznak Beta chýba úplne | OrderFlow, App | dôvera | 4 | Odznak „Beta“ v hlavičke; odkazy na Impressum/Datenschutz v päte menu a v košíku |
| 13 | Ceny bez informácie „vrátane DPH, bez poplatkov“ | OrderFlow, košík | dôvera | 3 | Pod sumou: „Ceny vrátane DPH. Žiadne poplatky navyše.“ |
| 14 | Menu bez alergénov (v AT/SK je informácia o 14 alergénoch povinná) a bez fotiek | MenuPanel, OrderFlow | H, dôvera | 4 | Alergény (A–R kódy) pri položke; voliteľná fotka (zmenšená na WebP, lazy load) |
| 15 | Prihlásenie podniku dlhým kódom, ktorý sa nedá obnoviť | VenueTab | P | 4 | Prihlásenie e-mailom (odkaz na prihlásenie); zamestnancom pridelené PINy |
| 16 | Karta „Podnik“ a „Dochádzka“ sú v hosťovskej appke – mätie hostí, zbytočne zväčšuje appku | BottomNav | H | 3 | B2B portál na samostatnej adrese `/partner` (vlastná PWA pre tablet pri pokladni) |
| 17 | Obsluha: zvuk novej objednávky prehliadač často zablokuje, kým niekto neťukne; tablet zhasne | OrdersPanel | P | 4 | Tlačidlo „Začať smenu“ (odomkne zvuk), Screen Wake Lock, veľký blikajúci pruh pri novej objednávke |
| 18 | Skenovanie bločku má 4 kroky vrátane fotky jedla; po objednávke zo stola je podnik známy, ale fotka stále povinná | ScanFlow | N | 3 | Po objednávke zo stola rovno QR bločku; fotka jedla len ako kontrola pri podozrivých prípadoch |
| 19 | Peniaze v peňaženke – nie je jasné, na čo ich hosť môže použiť | WalletCard | dôvera, N | 4 | Jasné pravidlo (napr. „použiteľné ako zľava u partnerov“) + tlačidlo „Použiť pri platbe“ (po zavedení platieb) |
| 20 | Dialógy (detail podniku, košík, oslava, podniky v okolí) neposúvajú fokus, nedá sa z nich odísť klávesom Esc (okrem jedného) | 4 komponenty | prístupnosť | 3 | Spoločný komponent Sheet: fokus dnu, Esc, návrat fokusu, `aria-labelledby` |
| 21 | 31 ovládacích prvkov má menej ako 44 px (± v košíku 36 px, filtre 36 px, ikony v editore 32 px) | OrderFlow, filtre, MenuPanel | H, prístupnosť | 3 | Minimálne 44 × 44 px |
| 22 | `lang` stránky ostáva `sk` aj po prepnutí jazyka – čítačka číta nemčinu so slovenskou výslovnosťou | App | prístupnosť | 2 | Nastavovať `document.documentElement.lang` |
| 23 | axe: progress bary bez názvu (Odmeny), výber podniku bez popisu (Podnik) | MeTab, App | prístupnosť | 2 | `aria-label` |
| 24 | 11 textov s veľkosťou 9–11 px | rôzne | prístupnosť | 2 | Minimum 12 px, popisy 13 px |
| 25 | Stav objednávky sa obnovuje každých 5 s, ale keď hosť zavrie appku, o podaní sa nedozvie | OrderFlow | H | 2 | Neskôr: web push (po povolení, iba stav objednávky) |
| 26 | Tlač stojanov otvára nové okno – na mobile ho prehliadač často zablokuje | `print.ts` | P | 3 | Tlačová stránka v rovnakom okne / stiahnuť PNG obrázok stojanu |
| 27 | Dáta v jednom JSON súbore, max. 1 inštancia servera – pri desiatkach podnikov a stovkách objednávok naraz to nevydrží | `store.ts` | P, rýchlosť | 3 | Pri zavedení Firebase presunúť dáta do Firestore (podniky, menu, objednávky v reálnom čase bez opakovaného dopytu) |

## Čo funguje dobre (nemeniť)
- Overenie bločku na serveri (pokladňa podniku, čerstvosť, jednorazovosť, GPS) a cena objednávky počítaná na serveri.
- QR stola s tajným kódom (objednať sa dá len pri stole).
- Objednávka na 3 ťuknutia; stav objednávky; oslava s haptikou a znížený pohyb pre citlivých.
- Bez povinnej registrácie.
