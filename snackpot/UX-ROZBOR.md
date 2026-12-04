# UX rozbor: čo robia najlepšie appky a čo z toho má Snackpot

Dátum: 4. 12. 2026. Mobbin MCP vyžaduje platený plán, preto rozbor vychádza z verejných zdrojov (zoznam na konci), nie zo screenshotov z Mobbinu.

## Porovnanie

| Princíp (kto ho robí dobre) | Snackpot predtým | Teraz |
|---|---|---|
| **Body a zostatok vždy na očiach** (Starbucks: „points front and center“) | ✅ Zostatok v hlavičke na každej obrazovke | bez zmeny |
| **Postup k ďalšej odmene** (efekt „goal gradient“, Kivetz 2006: čím bližšie k odmene, tým častejšie nákupy) | ✅ Pruhy pre ligu, sériu, objavovanie a úlohy | bez zmeny |
| **QR stôl → objednávka na čo najmenej ťuknutí, bez registrácie a bez inštalácie** | ✅ Menu sa otvorí hneď, bez účtu. Objednávka trvá v teste ~1,2 s. | bez zmeny |
| **Viditeľná možnosť privolať personál.** Článok o QR objednávaní ju označuje za najčastejšiu chybu a právne riziko pre prístupnosť. | ❌ Chýbalo | ✅ **Nové: „Privolať obsluhu“ a „Chcem platiť“** |
| **Po objednávke jasne ukázať, čo sa deje ďalej** | ✅ Kroky: odoslaná → prijatá → pripravuje sa → podané | doplnený stav privolania |
| **Strach zo straty série** (Duolingo: hráči so sériou 7 dní majú 3,6× vyššiu šancu dokončiť kurz) | ⚠️ Séria sa ukazovala, ale nebolo vidno, či ju treba tento týždeň zachrániť. **Chyba:** po vynechanom týždni appka ďalej ukazovala starú sériu. | ✅ **Opravené a doplnené** |
| **Ľahko udržateľná séria** (Duolingo: keď na sériu stačila 1 lekcia, retencia na 14. deň stúpla o 3,3 %) | ✅ Stačí 1 návšteva za týždeň | bez zmeny |
| **Menu podľa kategórií, ľahká orientácia** | ⚠️ Kategórie sa nezvýrazňovali pri scrollovaní | ✅ **Aktívna kategória sleduje scroll** |

## Čo sa zmenilo v appke

### 1. Privolanie obsluhy zo stola
- **Hosť:** v hlavičke menu je tlačidlo **„Obsluha“**. Otvorí dve možnosti:
  - **Zavolať obsluhu** (otázka, prianie, pomoc s objednávkou),
  - **Chcem platiť** (obsluha príde s účtom).
- **Po objednávke:** rovnaké tlačidlo je aj na obrazovke so stavom objednávky.
- **Stav pre hosťa:** hosť vidí „Účet je vyžiadaný“. Keď to obsluha ťukne ako vybavené, zobrazí sa „Obsluha požiadavku prevzala“.
- **Obsluha:** v zozname objednávok sa navrchu zobrazí červený blok **„Stoly volajú“** so stolom, druhom požiadavky a časom, plus zvuk a vibrácia. Tlačidlo „Vybavené“ požiadavku uzavrie.
- **Ochrana:**
  - Privolať sa dá len s platným QR kódom stola.
  - Viac hostí pri jednom stole nevytvorí duplikát.
  - Jeden hosť môže volať najviac 10× za hodinu, podnik má najviac 100 otvorených požiadaviek.
  - Požiadavky sa neukladajú do databázy, po 30 minútach zmiznú.
- Texty sú v 5 jazykoch.

### 2. Séria v ohrození
- **Oprava:** keď hosť vynechá celý týždeň, séria sa ukáže ako 0. Predtým appka ďalej ukazovala starú hodnotu, kým nenaskenoval ďalší bloček.
- **Hlavička:** ak tento týždeň ešte nebola návšteva, plamienok sa zmení na zlatý a dostane bodku. Ťuknutím sa otvoria Odmeny.
- **Karta Séria:**
  - „Tento týždeň máš splnené ✓“,
  - alebo „Navštív podnik do nedele, inak sa séria N týždňov preruší“,
  - alebo „Prvou návštevou tento týždeň začneš sériu.“

### 3. Menu
- Pri scrollovaní sa zvýrazní kategória, ktorú hosť práve vidí, a lišta kategórií sa posunie za ňou.

## Overenie
- Unit testy: **75/75** (nové: 8 testov privolania, 4 testy série vrátane prelomu roka).
- 51 agentov v prehliadači: **414/414 krokov OK**, 0 chýb stránky, servera a prístupnosti, 0 nepreložených textov.
  - 17 hostí si vyžiadalo účet.
  - Obsluha cez rozhranie vybavila 15 privolaní (viac hostí pri jednom stole zdieľa jednu požiadavku).
  - Od vybavenia po zobrazenie hosťovi ~5 s.
- Firebase Auth ani skenovanie bločkov sa nemenili. Ich testy a kroky agentov prešli.
- **Nenasadené.** Nasadí sa spolu s ďalším nasadením, po tvojom „y“.

## Ďalšie odporúčania (nezapracované, na tvoje rozhodnutie)
1. **Tipy pri fotení bločku** (Fetch: používatelia sú zmätení zo skenovania). Krátky návod „celý QR v rámčeku, bez odleskov“ pred prvým skenom.
2. **Oslava míľnika série** pri 4, 8 a 12 týždňoch. Duolingo: animácia míľnika zvýšila 7-dňovú retenciu nových používateľov o 1,7 %.
3. **Ochrana série** (Duolingo „Streak Freeze“, „Weekend Amulet“). Napríklad 1 „voľný týždeň“ za mesiac. Pozor: mení pravidlá bonusov, rozhodnutie je na tebe.
4. **Odhad času prípravy** len vtedy, keď ho zadá podnik. Nevymýšľať.

## Zdroje
- The Apps Developers: QR Code Ordering App Design – UX Best Practices (30. 11. 2026)
- Kivetz, Urminsky, Zheng: The Goal-Gradient Hypothesis Resurrected, Journal of Marketing Research 43 (2006)
- Duolingo blog: Improving the streak (2020); The habit-building research behind your Duolingo streak (2022)
- Open Loyalty: Inside the Starbucks Rewards program; Starbucks: Reimagined loyalty program (2026)
- uxdesign.cc: Why the Starbucks app is design perfection (úryvok z vyhľadávania)
- Michelle Kwong: UX Case Study – Fetch Rewards Spinoff; Adbloom: Fetch case study (úryvky)
