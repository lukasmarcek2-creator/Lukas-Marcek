# Snackpot – audit z pretestu (50 hostí + 1 podnik)

Dátum: 2. 12. 2026 · Stav: **Prototyp/Beta** (žiadne reálne prevádzky nie sú podpísané)

## Metóda

- Testovacie skripty bežia v skutočnom prehliadači (Chromium cez Playwright). Server sa spúšťa s čistou dočasnou databázou a nič sa neposiela von.
- **50 hostí**: rôzne zariadenia (iPhone 13, iPhone SE, Pixel 7, Galaxy S9+, Galaxy A55, iPad Mini) a všetkých 5 jazykov (de, sk, en, cs, hu).
- **1 podnik**: registrácia na /partner, iPad Mini, nemčina.
- Spustenie: `cd app && npm run build && E2E_PORT=3150 npx tsx e2e/agents.ts`. Výsledok sa zapíše do `app/e2e/out/results.json`.
- Každý krok kontroluje:
  - chyby stránky a konzoly a HTTP 5xx,
  - prístupnosť (axe-core, WCAG A/AA),
  - nepreložené texty v zvolenom jazyku.

| Cesta | Počet | Čo robí |
|---|---|---|
| Objednávka zo stola | 14 | QR na stole → menu → košík → odoslanie → sleduje stav |
| …s poznámkou / zrušenie / 2× objednávka | 3 / 3 / 2 | poznámka pre kuchyňu, zrušenie pred prijatím, druhá objednávka |
| Sken bločku | 12 | výber podniku → fotka → QR bločku (RKSV) → cashback, XP, truhlica, úlohy, rebríček |
| Sken cez kameru | 2 | fotka priamo z kamery (simulovaná kamera prehliadača) |
| Pokusy o podvod | 7 | opakovaný bloček, preposlaný podpis, ďaleko od podniku, starý bloček, bez GPS, 2. bloček v ten istý deň |
| Prehliadanie | 4 | zoznam, mapa, vyhľadávanie, filtre, jazyk, odporúčací kód, Impressum/Datenschutz |
| Offline / falošný stôl | 2 / 1 | výpadok siete a opakovanie, podvrhnutý QR stola |

Agent **podniku** prešiel tieto kroky:
- registrácia, ručné menu (5 položiek), 12 stolov + Terrasse 1 a tlač QR stojanov (13 QR),
- smena, v ktorej prijal a podal 21 objednávok hostí cez rozhranie,
- vypredanie položky, nová položka s alergénmi, zmazanie položky,
- otázka pre majiteľa a prihlásenie z druhého zariadenia (zlý aj správny kód),
- štatistiky (provízia 5 %).

## Výsledok posledného behu

**51 agentov · 380/380 krokov OK · 0 chýb stránky/konzoly/servera · 0 nálezov prístupnosti · 0 nepreložených textov**

- QR stola → odoslaná objednávka: medián **1,2 s**, max 1,4 s (cieľ < 30 s).
- Registrácia podniku → vytlačené QR: **0,9 s** strojovo (cieľ < 10 min pre človeka).
- Obsluha podá objednávku a hosť vidí zmenu stavu v reálnom čase.
- Všetkých 7 druhov podvodu bolo zamietnutých s hláškou v jazyku hosťa.

Vývoj behov: v 1. behu agenti našli chyby nižšie. Po opravách mal 4. beh 373/380 krokov OK; zvyšných 7 zlyhaní bola nepresnosť testu, nie chyba appky (rebríček, pozri nižšie). 5. beh mal 380/380.

## Nájdené a opravené chyby

| Závažnosť | Chyba | Oprava |
|---|---|---|
| **Kritická** | Čas na rakúskom bločku (RKSV) je miestny čas, server ho čítal ako UTC → v zime bol každý čerstvý bloček o hodinu „starší“, v lete o dve. | `localReceiptTime()` prepočíta čas cez Europe/Vienna (resp. Bratislava pre SK) vrátane letného času. 3 nové testy. |
| **Vysoká** | Ten istý bloček s pozmeneným podpisom prešiel ako nový (kľúč obsahoval podpis). | Kľúč bločku = pokladňa + číslo bločku; ochrana pred opakovaním používa ten istý kľúč. |
| Vysoká | Na iPhone SE (320 px) hlavička vytlačila spodnú navigáciu mimo obrazovky. | Hlavička sa zalamuje, popis zostatku sa na úzkych displejoch skryje (ostane pre čítačku). |
| Vysoká | „Odfotiť“ otváralo galériu namiesto fotoaparátu (najmä v prehliadačoch v iných appkách). | Nový `CameraCapture`: kamera priamo v appke, galéria zostáva ako záloha. |
| Stredná | Nepreložené texty (demo lišta, tlačidlá Späť/Zavrieť, bonusy v peňaženke, hláška o polohe). | Doplnené vo všetkých 5 jazykoch. Bonusy uložené po slovensky sa zobrazia v jazyku hosťa. |
| Stredná | Stojan na stôl sľuboval Cashback aj podniku, ktorý cashback nemá. | Podnik bez cashbacku tlačí stojan bez tohto sľubu. |
| Nízka | Tlačidlá upraviť/zmazať v menu bez popisu pre čítačku, chyba skenu bez `role=alert`. | Doplnené. |
| Nízka | Skrytie v rebríčku sa prejavilo až po odpovedi servera. | Zmena sa ukáže hneď a pri chybe sa vráti. |
| Nízka | Demo: chyby bez kódu (nepreložené), čas demo bločku v UTC. | Opravené. |

Overené ako **zámer, nie chyba**: hosť, ktorý sa skryje v rebríčku, vidí svoje poradie len on sám, ostatní ho nevidia. Test teraz overuje oboje.

## Zostáva / na rozhodnutie

1. **Vypredaná položka sa hosťovi úplne skryje.** Alternatíva: zobraziť ju sivú s nápisom „nedostupné“ (text v appke už existuje). Rozhodnutie je na tebe.
2. **Zmazanie položky menu nemá potvrdenie.** Odporúčam pridať potvrdenie „Naozaj zmazať?“.
3. **Prijatú objednávku hosť nezruší** (server vráti 409). Je to zámer, aby kuchyňa nevarila zbytočne.
4. **Netestovateľné bez kľúčov:**
   - Gemini (kontrola fotky jedla, import menu z PDF, textové príkazy),
   - prihlásenie cez Firebase,
   - odosielanie e-mailov (SMTP).

   V teste boli tieto funkcie správne skryté alebo vypnuté. Po nasadení s kľúčmi ich treba prejsť ručne.
5. **Mapa:** dlaždice mapy boli v testovacom prostredí blokované; zoznam a vyhľadávanie fungujú.
6. **Kamera v ukážke (artefakt)** nemusí dostať povolenie kamery; vtedy sa ponúkne galéria. Skutočná appka potrebuje povolenie CAMERA (Android/iOS je už nastavené v projekte mobilnej appky).
7. **Právne:** zostatky cashbacku môžu spadať pod e-peniaze/ZaDiG. Pred spustením je potrebné stanovisko FMA alebo daňového poradcu.
8. Testy bežia na jednom serveri s JSON úložiskom. Záťaž (stovky súčasných hostí) zatiaľ testovaná nebola.
