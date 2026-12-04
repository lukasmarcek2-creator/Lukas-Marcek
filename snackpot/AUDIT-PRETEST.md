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

## Doplnené 4. 12. 2026 (podľa rozhodnutí majiteľa)

- **Vypredaná položka** sa hosťovi ukazuje sivá s nápisom „nedostupné“ (v 5 jazykoch) a nedá sa pridať do košíka. Ak sa položka vypredá, kým ju má hosť v košíku, objednávku server odmietne, appka načíta menu znova a položku z košíka vyhodí.
- **Mazanie položky menu** sa pýta „Naozaj zmazať?“. „Nechať“ položku ponechá, „Zmazať“ ju vymaže.
- **Gemini kľúč**: Google kľúč prijal, ale projekt nemá predplatený kredit (chyba 402 „prepayment credits are depleted“). Skutočnú AI kontrolu fotky, import menu a príkazy preto zatiaľ nebolo možné vyskúšať. Kľúč nie je uložený v repozitári.
  - **Nájdená kritická chyba:** pri výpadku AI (bez kreditu, prekročený limit, výpadok siete) skončilo **každé skenovanie bločku chybou servera**.
  - Opravené: výpadok AI cashback nezablokuje, len sa zapíše do logu. Bloček, GPS a ochrana pred opakovaním platia ďalej.
  - Pridaný časový limit (15 s pre fotku, 60 s pre import menu).
  - Správna hláška pri príkazoch („Asistent je dočasne nedostupný“) v 5 jazykoch.
  - Celá sada 51 agentov prešla aj so skutočným kľúčom bez kreditu.
- **Firebase a e-maily (SMTP)** sa stále nedali otestovať, chýbajú nastavenia projektu.

## Záťažový test (e2e/load.ts)

Virtuálni hostia prechádzajú celú cestu:
- QR na stole → menu → objednávka → sledovanie stavu (3×),
- hra a truhlica,
- sken bločku s fotkou ~200 kB (každý druhý hosť),
- peňaženka a rebríček.

Popri nich 4 podniky obsluhujú objednávky (obnovenie každé 3 s) a 20 hostí ide cez skutočný prehliadač. Server beží na jednom procese ako na Cloud Run (1 inštancia).

| Scenár | Pred opravou | Po oprave |
|---|---|---|
| 1000 hostí počas 60 s | 0 chýb, pauzy servera až 1,4 s | 0 chýb, pauzy max 9 ms; objednávka p95 2 ms |
| 1000 hostí naraz | 0 chýb, pauzy až **8,5 s**; v prehliadači QR → objednávka p95 **17,4 s** | 0 chýb, pauzy max 44 ms; v prehliadači p95 **1,6 s** |
| 5000 hostí naraz | **2365 chýb** (ECONNRESET, timeouty) | **0 chýb**; pomalšie (sken p95 7 s), procesor na hranici |

Opravy:
1. **Zlúčené zápisy databázy.** Predtým sa pri každej zmene synchrónne zapisovala celá databáza; na Cloud Run ide navyše do Cloud Storage s verziami. Teraz sa zapisuje najviac raz za 500 ms na pozadí a pri vypnutí (SIGTERM) sa všetko dopíše. Pokrývajú to 3 nové testy, vrátane ukončenia procesu.
2. **Indexy v pamäti** pre objednávky hosťa a týždenné XP. Predtým každý dopyt prechádzal celú históriu.
3. **Keep-alive 65 s.** Odstránilo chyby ECONNRESET pri nápore.
4. **Cloud Run pamäť 512 MB → 1 GB** v `deploy/cloudrun.sh` (pri 5000 hosťoch mal server ~660 MB). Nenasadené, zmení sa až pri ďalšom nasadení.

Záver: pre pilot (desiatky podnikov) je rezerva veľká. Pri 1000 hosťoch naraz odpovedá server v milisekundách. Hranica jedného procesu je niekde nad 5000 súčasnými hosťmi. Potom treba prejsť z JSON súboru na databázu (napr. Firestore), aby mohlo bežať viac inštancií.

## Zostáva

1. **Gemini**: dobiť kredit v AI Studio (ai.studio/projects) a otestovať kontrolu fotky, import menu a príkazy naživo.
2. **Firebase a SMTP**: po doplnení nastavení otestovať prihlásenie a odosielanie e-mailov.
3. **Prijatú objednávku hosť nezruší** (409). Je to zámer, aby kuchyňa nevarila zbytočne.
4. **Mapa**: dlaždice mapy boli v testovacom prostredí blokované. Zoznam a vyhľadávanie fungujú.
5. **Kamera v ukážke (artefakt)** nemusí dostať povolenie; vtedy sa ponúkne galéria. Mobilná appka má povolenie CAMERA nastavené (Android aj iOS).
6. **Právne:** pozri `PRAVNE-CASHBACK.md`. Bez licencie áno, ak cashback vypláca Snackpot zo svojej provízie a zostatok sa nedá dobiť ani ním platiť v podnikoch. Potvrdiť cez FMA Kontaktstelle FinTech.
