# Snackpot – analýza trhu (december 2026)

> Interný dokument, nezverejňovať. Čísla označené *(overiť)* nie sú z overeného zdroja.

## 1. Verdikt v skratke

**Aplikácia môže fungovať, ale nie v dnešnej podobe a nie ako ďalší všeobecný cashback na Slovensku.**

- **WEXO** (Bratislava) nie je konkurent, ale **potenciálny partner** (rozhodnutie majiteľa): jeho jadrom je vlastná kryptomena a peňaženka, Snackpot je špecializovaný gastro nástroj. Spolupráca môže dať Snackpotu prístup k 220 000+ používateľom WEXO a k ich sieti predajcov.
- V Rakúsku je trh vernostných aplikácií veľký (82,8 % ľudí ich používa), ale chýba jednotný „gastro cashback“ naprieč podnikmi. Prevládajú aplikácie jednotlivých podnikov (hello again, Bessa) alebo reťazcov (Burger King).
- **Odporúčanie: začať v Rakúsku (Salzkammergut / Bad Ischl, potom Linz–Salzburg–Viedeň).** Predávať podnikom balík *noví hostia + evidencia dochádzky*. Slovensko riešiť potom, ideálne v spolupráci s WEXO.
- Najväčšia hrozba nie je technika, ale **ekonomika jednej návštevy** (pozri bod 4).

## 2. Veľkosť trhu

| Trh | Údaj | Zdroj |
|---|---|---|
| Rakúsko – gastro podniky | **46 282** členských podnikov WKO (k 31. 12. 2025) | [WKO Tourismus & Freizeitwirtschaft 2026](https://www.wko.at/oe/tourismus-freizeitwirtschaft/tourismus-freizeitwirtschaft-ueberblick-2026.pdf) |
| Rakúsko – vernostné aplikácie | 82,8 % opýtaných používa bonusové programy / vernostné aplikácie aspoň občas; 86,4 % cíti podporu počas inflácie | [Loyalty Report 2025 Österreich](https://a.storyblok.com/f/245701/x/113cf07138/loyalty-report-2025-osterreich.pdf) |
| Rakúsko – gastro vernostné programy | viac ako štvrtina hostí uprednostní podnik s digitálnym vernostným programom | [Branchenreport Gastronomie 2024](https://a.storyblok.com/f/245701/x/753af09e60/whitepaper-branchenreport-2024-gastronomie.pdf) |
| Slovensko – gastro podniky | oficiálny počet sa nepodarilo nájsť; zistiť zo ŠÚ SR (SK NACE 56) alebo FinStatu *(overiť)* | – |
| Slovensko – priemerný účet | ~14 € na účet (dáta pokladníc Storyous, leto) *(overiť)* | [Startitup / Storyous](https://www.startitup.sk/?p=1242781) |
| Slovensko – stav sektora | tržby nad úrovňou pred pandémiou vďaka cenám, reálne sa predáva menej | [SITA](https://sita.sk/vpotravinarstve/znizenie-dph-v-restauraciach-moze-pomoct-najma-v-lete-gastro-sektor-je-nuteny-neustale-hladat-novy-normal/) |

**Realistický cieľ (SOM):** 1 % rakúskych podnikov = ~460 podnikov za 2–3 roky. Pri 50 € mesačne na podnik to je ~23 000 € mesačne (pozri cenník nižšie).

## 3. Konkurencia

| Konkurent | Čo robí | Hrozba | Naša odpoveď |
|---|---|---|---|
| hello again (AT) | White-label vernostné appky pre jednotlivé podniky | Stredná | Jedna appka pre všetky podniky = podnik získa *nových* hostí, nielen stálych |
| Bessa (Villach) | Objednávanie + zbieranie bodov | Stredná | Bez integrácie pokladne, overenie cez bloček |
| Burger King / reťazce | Vlastné programy | Nízka | Cielime nezávislé podniky |
| Bankové programy (Tatra banka My Benefit, SLSP Moneyback) | Cashback pri platbe kartou u vybraných obchodníkov | Stredná | Môžu byť naopak **distribučný partner** |
| Too Good To Go, TheFork | Zľavy / zvyšky jedla / rezervácie | Nízka | Iný problém zákazníka |

### Spriaznené projekty (nie konkurencia)

| Firma | Čo robí | Vzťah |
|---|---|---|
| **WEXO** (Bratislava) | Peňaženka a vlastná kryptomena, cashback v € / BTC / zlate, partnerská appka, sieť resellerov; 220 000+ používateľov ([zdroj](https://wexopay.com/en), [zdroj](https://www.startitup.sk/?p=980647)) | **Partner** – Snackpot ako gastro modul (dochádzka, happy hour, % cashback pre nových hostí); výplata cashbacku napr. aj do WEXO peňaženky |

## 4. Ekonomika jednej návštevy (kľúčové riziko)

> ✅ **Zapracované v aplikácii (december 2026):** cashback v % z účtu, vyššie % pre nového hosťa, strop na návštevu, happy hour, poplatok 0,50 € za overenú návštevu.

Pôvodný návrh: hosť dostane 2 €, Snackpot si vezme 1 € → **podnik zaplatí 3 €**.

| | SK (účet ~14 €) | AT (účet ~25 € *(overiť)*) |
|---|---|---|
| Náklad podniku na návštevu | 3 € = **21 % účtu** | 3 € = 12 % účtu |
| Marža gastra (bežne 5–15 % zisku) | **stratové pri stálych hosťoch** | na hrane |

**Riešenie (zapracovať do produktu):**
1. **Cashback ako % z účtu** (napr. 5 %), nie pevná suma – podnik nikdy neplatí viac, ako zarobí.
2. **Vyššia odmena len za prvú návštevu** nového hosťa (napr. 3 €), potom nižšia (2–3 %).
3. **Happy hour bonusy** v slabých hodinách – podnik platí za zaplnenie prázdnych stolov, nie za hostí, ktorí by prišli tak či tak.
4. **Paušál za dochádzku** (Zeiterfassung) ako stabilný príjem nezávislý od počtu návštev.

**Navrhovaný cenník:**
| Balík | Cena | Obsah |
|---|---|---|
| Start (pilot) | 0 € / 3 mesiace | cashback, štatistiky |
| Gastro | 29 € / mesiac + 0,50 € za overenú návštevu | + happy hour, kampane |
| Gastro + Team | 49 € / mesiac + 0,50 € za návštevu | + dochádzka personálu (PIN + GPS) |

## 5. Čo potrebujeme, aby sme sa dostali k čo najviac ľuďom a podnikom

### Podniky (B2B)
1. **Integrácia s pokladňami** (ready2order, orderbird, Lightspeed v AT; Storyous, Dotykačka, Portos na SK) – podnik nič neinštaluje a bloček sa overí automaticky. Toto je najväčšia páka.
2. **Predaj cez tých, čo už do podnikov chodia** – obchodní zástupcovia pivovarov, veľkoobchodov a predajcovia pokladníc (zoznam v [PARTNERI.md](PARTNERI.md)). Provízia 20–30 % z prvého roka.
3. **Jeden hustý región namiesto celej krajiny** – 30 podnikov v Bad Ischl / Salzkammergut je lepšie ako 30 podnikov rozhádzaných po Rakúsku.
4. **Dochádzka ako vstupná brána** – v Rakúsku je evidencia pracovného času povinná. Nástroj, ktorý ju rieši lacno, otvára dvere aj pre cashback.
5. **Dôkaz výsledkov** – po pilote prípadová štúdia: „+X nových hostí, Y € tržby“.

### Ľudia (B2C)
1. **Získavanie priamo v podniku** – QR stojan na stole, čašník: „Chcete späť 1,50 €?“ (najlacnejší kanál, 0 € na používateľa).
2. **Pozvi kamaráta** – obaja dostanú bonus po prvej overenej návšteve.
3. **Partneri s veľkou základňou** – stravné karty (Edenred, Pluxee, Up), banky, operátori, študentské organizácie (zoznam v PARTNERI.md).
4. **Obsah na TikTok/Instagram** – „koľko som tento mesiac dostal späť za jedlo“, lokálni food influenceri.
5. **Turisti** – Salzkammergut má veľa turistov; spolupráca s turistickou kartou a hotelmi.

### Technika a firma (podmienky)
- Server s HTTPS na snackpot.eu, prihlásenie používateľov, mazanie účtu (požiadavka Apple/Google)
- Overené napojenie e-Kasa (SK) a overenie podpisov RKSV (AT)
- Firma (GmbH alebo e.U. v AT / s.r.o. na SK), zmluvy s podnikmi, GDPR, Impressum
- Právne stanovisko k výplate cashbacku (e-peniaze / platobné služby)

## 6. Merateľné ciele na prvý rok

| Mesiac | Podniky | Aktívni používatelia | Overené návštevy / mesiac |
|---|---|---|---|
| 3 | 15 (pilot, 1 región) | 500 | 1 500 |
| 6 | 40 | 2 000 | 6 000 |
| 12 | 120 | 8 000 | 25 000 |

Rozhodovacie pravidlo: ak po 3 mesiacoch pilotu **menej ako 30 % podnikov** povie, že im Snackpot priviedol nových hostí → zmeniť model, nie škálovať.
