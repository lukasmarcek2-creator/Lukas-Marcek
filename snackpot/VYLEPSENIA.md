# Snackpot – vylepšenia pre virálny rast

Princíp: ľudia zdieľajú to, čo im **prinesie peniaze, status alebo zábavu s kamarátmi**. Podniky zostanú, keď **vidia v číslach** nových hostí a zaplnené slabé hodiny.

Zoradené podľa pomeru dopad / prácnosť. ⭐ = urobiť ako prvé.

> **Stav (december 2026):** ✅ už v aplikácii: A1 kamarát, A3 karta „Môj mesiac“, A4 gastro bingo, A6 denný jackpot, A7 séria, B1 dashboard podniku, B2 happy hour jedným klikom, B3 cashback v % z účtu, B7 QR stojan na stôl.
> ⏳ zostáva: A2 spoločný stôl, A5 rebríčky, A8 darovanie kreditu, A9 turistický režim, B4 export dochádzky, B5–B6, B8–B9, C.

## A. Pre ľudí (virálne slučky)

| # | Funkcia | Ako to šíri appku | Prácnosť |
|---|---|---|---|
| ⭐1 | **Zober kamaráta, obaja dostanete bonus** – bonus po prvej *overenej* návšteve kamaráta (nie po registrácii → menej podvodov) | každý používateľ = náborár | nízka |
| ⭐2 | **Spoločný stôl / „Split & Earn“** – jeden naskenuje bloček, cashback sa rozdelí medzi všetkých pri stole, ostatní si musia stiahnuť appku | 1 používateľ → 3–5 nových pri každom obede | stredná |
| ⭐3 | **Zdieľateľná karta „Môj mesiac“** – „Tento mesiac som dostal späť 23,40 € v 9 podnikoch“ ako obrázok pre Instagram Story / TikTok s odkazom | bezplatný obsah na sociálnych sieťach | nízka |
| 4 | **Gastro bingo / mapa objavov** – „Navštív 5 nových podnikov v Bad Ischli → bonus“, odznaky za štvrte | zbieranie, opakované návštevy | stredná |
| 5 | **Rebríčky medzi kamarátmi a firmami** – „Najväčší foodie v kancelárii“, súťaž firiem | súťaživosť v tímoch | stredná |
| 6 | **Lov na jackpot** – raz denne náhodný podnik má 3× cashback, oznámené push notifikáciou | dôvod otvárať appku denne, „FOMO“ | nízka |
| 7 | **Séria (streak)** – bonus za 4 týždne po sebe aspoň 1 návšteva | návyk | nízka |
| 8 | **Kredit ako darček** – pošli kamarátovi 5 € kredit na obed | darovanie = nový používateľ | stredná |
| 9 | **Turistický režim** – appka v DE/EN/SK/CZ/HU, „Top 10 podnikov v okolí s cashbackom“ pre hotely | turisti Salzkammergut | nízka |

## B. Pre podniky (aby chceli a zostali)

| # | Funkcia | Prečo to podnik chce | Prácnosť |
|---|---|---|---|
| ⭐1 | **Dashboard „Koľko vám Snackpot priniesol“** – noví vs. vracajúci sa hostia, tržby, porovnanie s minulým mesiacom | dôkaz návratnosti = podnik neodíde | stredná |
| ⭐2 | **Happy hour jedným klikom** – „dnes 14–17 h dvojnásobný cashback“, okamžite push hosťom v okolí | zaplní prázdne stoly v slabých hodinách | nízka |
| ⭐3 | **Cashback ako % z účtu + vyššia odmena len pre nových hostí** | podnik nikdy neprerobí (pozri ANALYZA-TRHU.md, bod 4) | nízka |
| 4 | **Dochádzka personálu (už je v appke) + export pre mzdovú účtovníčku** | rieši povinnú evidenciu času v AT → dôvod prihlásiť sa aj bez cashbacku | stredná |
| 5 | **Odporúčanie podniku podnikom** – mesiac zdarma za priveden podnik | majitelia sa poznajú | nízka |
| 6 | **Automatický overovač bločkov z pokladne** (ready2order, orderbird, Storyous API) | žiadne skenovanie, nulová práca pre personál | vysoká |
| 7 | **Stojany na stôl a nálepka „Tu platí Snackpot“** s QR – generované v dashboarde | najlacnejší nábor hostí priamo v podniku | nízka |
| 8 | **Recenzie len od overených hostí** (ktorí naozaj zaplatili) | dôveryhodnejšie ako Google recenzie | stredná |
| 9 | **Nepredané jedlo večer** – „posledné 3 porcie s 30 % cashbackom“ | menej odpadu, príjem navyše | stredná |

## C. Spoločné „wow“ funkcie (dôvod písať o nás v médiách)

- **„Gastro index“ regiónu** – anonymné štatistiky (kde je najviac ľudí, priemerná útrata). Zaujímavé pre médiá a mestá, buduje značku. Iba agregované dáta, v súlade s GDPR.
- **Charitatívny cashback** – hosť môže cashback darovať miestnemu spolku. Dobrý príbeh pre médiá aj pre podniky.
- **Sezónne kampane s regiónom** – „Salzkammergut Gastro-Wochen“ s turistickou organizáciou.

## D. Čo NErobiť (poškodí rast alebo dôveru)

- Bonus za samotnú registráciu → farmy falošných účtov.
- Vymyslené recenzie, falošné počty používateľov v reklame → strata dôvery + právne riziko.
- Príliš veľa notifikácií → odinštalovanie. Max 2 týždenne, ak ich používateľ sám nezvýši.
- Výplata cashbacku v hotovosti bez právneho stanoviska.

## Odporúčané poradie (prvé 3 mesiace po spustení)

1. Mesiac 1: A1 (kamarát), A3 (zdieľateľná karta), B2 (happy hour), B3 (% z účtu), B7 (stojany)
2. Mesiac 2: B1 (dashboard), A6 (jackpot), A7 (séria)
3. Mesiac 3: A2 (spoločný stôl), B4 (export dochádzky), C – prvá kampaň s regiónom
