# Snackpot – biznis plán (verzia 1)

## 1. V jednej vete
Hostia dostanú cashback za overenú návštevu podniku; podnik platí len za hosťa, ktorý reálne prišiel a zaplatil.

## 2. Kto platí a za čo
**Platiaci zákazník = reštaurácia, nie hosť.** Hosť je „produkt“, ktorý podniku privádzame.

| Položka | Návrh |
|---|---|
| Pilot | 3 mesiace zadarmo pre prvých 20 podnikov |
| Cashback pre hosťa (platí podnik) | **% z účtu** – napr. 5 %, pri prvej návšteve 10 %, so stropom na návštevu (napr. 5 €); v happy hour násobok |
| Provízia Snackpotu | **5 % z tržieb, ktoré Snackpot priniesol** (podané objednávky cez appku + overené bločky; bloček do 4 h po objednávke toho istého hosťa sa neráta druhýkrát). Žiadny mesačný paušál – keď Snackpot nič nepriniesol, podnik neplatí nič. Sadzba sa dá zmeniť (`COMMISSION_RATE`). |
| Bonusy (platí Snackpot – marketing) | pozvanie kamaráta 3 € obom, séria 2 €, gastro bingo 2–5 €, denný jackpot |
| Doplnok | dochádzka personálu (Stempel) 9–19 € / mesiac / prevádzka |
| Cieľ do 12 mesiacov | 100 podnikov × tržby cez Snackpot × 5 %; napr. pri 3 000 € mesačne na podnik = **15 000 € / mesiac** |

Čísla sú predpoklady – overte ich v pilote (koľko návštev reálne aplikácia privedie).

### Skúšobná doba a automatický report (zapracované v aplikácii)
- **3 mesiace zadarmo:** bez provízie (samoobslužne zaregistrovaný podnik ich má od registrácie). Podnik platí len cashback, ktorý si sám nastavil (% z účtu, so stropom).
- **7 dní pred koncom** server automaticky pripraví e-mail v jazyku podniku (DE / SK / EN): overené návštevy, noví hostia, tržby od hostí Snackpotu, vrátený cashback, objednávky cez appku, budúca mesačná provízia (5 %) a porovnanie typu „na každé 1 € provízie pripadá X € tržieb“.
- **Dobré výsledky** → e-mail sa odošle automaticky, ak je zapnuté `AUTO_SEND_TRIAL_REPORTS=true` a nastavené SMTP. Inak čaká na jedno kliknutie admina.
- **Slabé výsledky** (menej ako 5 nových hostí a menej ako 10 objednávok, alebo cashback + provízia vyššie ako tržby) → nič sa automaticky neposiela, najprv to posúdi človek. Podnik, ktorému sme nepomohli, nepresviedčame číslami, ktoré nesedia.
- V e-maile je férová poznámka, že tržby nie sú zisk.

## 3. Najdôležitejšie riziko: problém „sliepka a vajce“
Hostia nechcú aplikáciu bez podnikov, podniky nechcú platiť bez hostí. Riešenie:
1. **Začať úzko** – jedna štvrť (Staré Mesto BA), 15–20 podnikov blízko seba.
2. **Najprv podniky** (pilot zadarmo), potom hostia – a hostí získavať *priamo v podnikoch* (stojan na stole s QR, čašník to spomenie).
3. Prvé mesiace dotovať cashback z vlastného rozpočtu, aby si to hostia vyskúšali.

## 4. Získavanie podnikov (B2B predaj)
Týždenná slučka, ktorú pripravuje `growth/`:
1. `find-leads.mjs` → zoznam podnikov zoradený podľa skóre.
2. `draft-outreach.mjs` → koncepty textov.
3. **Človek** vyberie 20 podnikov týždenne a osloví ich: osobne (najlepšie, v čase 14–17 h), telefonicky alebo cez kontaktný formulár.
4. Stav zapisovať do CSV / CRM (`new → contacted → meeting → partner / rejected`).
5. Reálny cieľ: 20 oslovení → 5 stretnutí → 1–2 noví partneri týždenne.

## 5. Marketing pre hostí
- **Instagram / TikTok**: krátke videá „koľko som tento týždeň zarobil jedlom“, partnerské podniky ako obsah.
- **V podnikoch**: stojany na stoloch, nálepky na dverách „Tu platí Snackpot“.
- **Odporúčania**: 5 € za priateľa, ktorý urobí prvú overenú návštevu (už je v appke ako „Tip na podnik“ – rozšíriť).
- **Študenti**: univerzitné skupiny, Erasmus komunity v BA.
- **Waitlist** na webe → e-mail pri spustení (len so súhlasom).

## 6. Právne a prevádzkové (pred spustením overte s právnikom / účtovníkom)
- **Firma**: s.r.o. alebo živnosť; obchodné podmienky pre hostí aj pre podniky (zmluva o partnerstve).
- **GDPR**: zásady ochrany osobných údajov, poloha a fotky sú osobné údaje → súhlas, účel, doba uchovania. Dochádzka zamestnancov = spracúvanie údajov zamestnancov, podnik je prevádzkovateľ, Snackpot sprostredkovateľ (zmluva podľa čl. 28 GDPR).
- **Nevyžiadaný e-mail marketing**: na Slovensku aj v Rakúsku (§ 174 TKG) je hromadné posielanie reklamných e-mailov bez súhlasu rizikové aj voči firmám. Preto `growth/` iba pripravuje koncepty a odporúča osobný kontakt / telefonát / kontaktný formulár.
- **Peniaze v peňaženke**: podrobný prieskum je v `PRAVNE-CASHBACK.md`. Bez licencie je to možné, ak cashback vypláca Snackpot zo svojej provízie (ako cashback portály) a zostatok sa nedá dobiť ani ním platiť v podnikoch. Kredit použiteľný v partnerských podnikoch je podľa FMA **rizikovejší** (platobný prostriedok, hranica ~350 prevádzok). **Potvrdiť cez FMA Kontaktstelle FinTech.**
- **Dane**: cashback pre hostí a provízie od podnikov – konzultovať s účtovníkom (DPH).
- **Údaje OpenStreetMap**: licencia ODbL – pri zverejnení uviesť „© OpenStreetMap contributors“.

## 7. Čo treba v aplikácii opraviť pred ostrou prevádzkou
Zistené pri kontrole kódu v `app/`:
1. **Kontrola polohy sa dá obísť** – v `App.tsx` aplikácia posiela ako polohu hosťa súradnice podniku (`userLat: selectedVenue.lat`), takže GPS kontrola vždy prejde. Treba použiť `navigator.geolocation`.
2. **Peniaze sa pripisujú aj bez servera** – ak server neodpovie, appka aj tak pripíše cashback (blok `catch` v `handleVerifySubmit`). V ostrej verzii nesmie peňaženku meniť klient, iba server.
3. **e-Kasa sa reálne neoveruje** – server iba hashuje text QR kódu. Treba overovať doklad cez verejné overenie dokladov Finančnej správy SR a skontrolovať, že bloček je z daného podniku, z dnešného dňa a v primeranej sume.
4. **Dáta sú len v pamäti** – po reštarte servera sa stratí zoznam použitých bločkov aj dochádzka. Napojiť Firebase/Firestore (pravidlá už sú v `firestore.rules`).
5. **Skutočné názvy podnikov označené ako PARTNER** v `src/data.ts` – kým s nimi nie je podpísaná zmluva, nahraďte ich vymyslenými názvami. Inak to môže byť klamlivá reklama.
6. Chýba prihlásenie používateľov, admin panel pre podniky a vyúčtovanie.

## 8. Plán na najbližších 8 týždňov
| Týždeň | Úloha |
|---|---|
| 1 | Založiť firmu / doménu, nasadiť web, doplniť GDPR a podmienky |
| 1–2 | Opraviť body 1–5 zo sekcie 7 |
| 2 | Spustiť `find-leads` pre Bratislavu, vybrať 60 najlepších podnikov v jednej štvrti |
| 3–5 | Osobné návštevy, cieľ 15 podnikov v pilote |
| 5 | Stojany s QR v podnikoch, prvá kampaň na Instagrame, otvoriť waitlist |
| 6–8 | Merať: návštevy na podnik, návratnosť hostí, spokojnosť podnikov → rozhodnúť o cenách |
