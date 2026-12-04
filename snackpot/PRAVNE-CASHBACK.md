# Cashback v Rakúsku: treba licenciu FMA? (prieskum zákonov)

Stav: 4. 12. 2026. Ide o prieskum verejných zdrojov, **nie o právne stanovisko**. Záver treba potvrdiť cez FMA (bezplatne, pozri krok 4) alebo u advokáta.

## Krátka odpoveď

**Áno, dá sa to spustiť bez bankovej licencie aj licencie na e-peniaze**, ak bude Snackpot fungovať ako bežné cashback portály (Shoop, cashbackonline.at od BenefitWorld pre Bank Austria). Podmienky sú tri:

1. Cashback vypláca Snackpot **zo svojich vlastných peňazí** ako odmenu podľa svojich podmienok (AGB). Nesmie to byť peniaz podniku, ktorý Snackpot len „preposiela“.
2. Zostatok v appke sa **nedá dobiť** ani kúpiť za peniaze a nedá sa poslať inému používateľovi.
3. Zostatok sa **nedá použiť ako platidlo** v podnikoch. Iba sa vyplatí na účet.

Ak by sa ktorákoľvek z týchto podmienok porušila, hrozí povinnosť licencie. Za podnikanie bez licencie je pokuta až 50 000 € (ZaDiG) a pri bankových činnostiach aj viac.

## Čo hovoria zákony a FMA

### 1. E-peniaze (E-Geldgesetz 2010, § 1)
E-peniaze sú hodnota, ktorá sa vydáva **„gegen Zahlung eines Geldbetrags“**, teda keď hosť za zostatok zaplatí (predplatené). Musia ju akceptovať aj iní ako vydavateľ.

- Cashback ako odmena za nákup **nie je kúpený** → nie sú to e-peniaze.
- Ak by si hosť mohol zostatok dobiť, **sú to e-peniaze** (FMA, obežník Begrenzte Netze, kap. 6.1: „Können die Punkte auch gegen Geld erworben werden … liegt E-Geld vor“).

### 2. Platobné služby (ZaDiG 2018)
- FMA: bonusové programy **spravidla nespadajú** pod ZaDiG, lebo body slúžia na zľavu alebo odmenu, nie na vykonanie platby (obežník kap. 6.1).
- **Riziko „Finanztransfergeschäft“ (prevod peňazí, § 1 ods. 2 bod 6):** ak Snackpot prijme peniaze od podniku *na to*, aby ich odovzdal hosťovi, môže ísť o prevod peňazí, na ktorý treba licenciu. Platí to aj vtedy, keď Snackpot vypláca vopred a od podniku si peniaze vyberie neskôr.
  → Riešenie je v zmluve s podnikom: podnik platí Snackpotu **odmenu za sprostredkovanie / marketing** za overených hostí. Snackpot z nej vlastným rozhodnutím vypláca hosťom odmenu. Rovnako to robí BenefitWorld: dostane províziu a „bis zu 80 % dieser Provision werden dem Kunden als CashBack ausbezahlt“.
- Výnimka „begrenzte Netze“ (§ 3 ods. 3 bod 11) by platila, keby sa zostatok dal míňať v podnikoch. FMA ju pri sieti viacerých obchodníkov priznáva len zhruba do **300 – 350 prevádzok** a nad 1 mil. € ročne treba podať oznámenie FMA. Pre rastúcu sieť sa táto cesta neoplatí.

### 3. Bankový zákon (BWG § 1 ods. 1 bod 6 – vydávanie platobných prostriedkov)
FMA uvádza príklad, ktorý sa na Snackpot veľmi podobá: online platforma pripisuje body za nákup, ktoré sa **dajú použiť na platbu u iných obchodníkov na platforme a zároveň vyplatiť v peniazoch**. Podľa FMA vtedy môže ísť o bankovú činnosť.
→ Preto **zostatok nesmie slúžiť na platbu v podnikoch**. Výplata na účet zo zdrojov Snackpotu je bezpečnejšia.

**Pozor, zmena oproti BIZNIS-PLAN.md:** tam je ako „bezpečnejší štart“ uvedený kredit použiteľný len v partnerských podnikoch. Podľa FMA je to práve rizikovejšia cesta. Táto verzia ju nahrádza.

### 4. Čo sa mení s EÚ reformou (PSD3 / PSR)
- Texty boli schválené v apríli 2026 a platiť budú približne **od roku 2028**.
- Výnimka pre obmedzené siete ostáva, ale sprísňuje sa: len „jedna obmedzená sieť“ a do úvahy sa berie počet a poloha prevádzok. EBA pripraví technické normy do mája 2027.
- Sprísňuje sa aj výnimka pre obchodných zástupcov. Platformy, ktoré konajú za obe strany, sa na ňu nemôžu odvolávať.
- Model „vlastná odmena zo svojich peňazí, bez platenia u obchodníkov“ to **nemení**.

## Odporúčaný model pre Snackpot (bez licencie)

| Oblasť | Nastavenie |
|---|---|
| Zmluva s podnikom | Podnik platí Snackpotu **mesačnú faktúru**: odmena za sprostredkovaných a overených hostí (napr. % z účtov) + 5 % provízia. Faktúra je za službu, nie „peniaze pre hosťa“. |
| Hosť | Podľa AGB Snackpotu dostáva **odmenu od Snackpotu** (nárok voči Snackpotu, nie voči podniku). |
| Zostatok | Nedá sa dobiť, nedá sa poslať inému, nedá sa ním platiť v podnikoch. Ide len o prehľad nárokov na výplatu. |
| Výplata | Bankovým prevodom (SEPA) z účtu Snackpotu na IBAN hosťa po overení (napr. po zaplatení faktúry podnikom). Môže byť minimálna suma (napr. 10 €). |
| Prepadnutie | Férovo podľa KSchG (ochrana spotrebiteľa): jasná lehota, upozornenie vopred, nie skryté podmienky. |
| Peniaze podnikov | Snackpot nedrží peniaze podnikov „pre hostí“. Vypláca len zo svojich príjmov. |

Appka dnes výplatu ešte nemá (zostatok sa len zobrazuje), takže nič nie je v rozpore. Pred spustením výplat treba doplniť:
- AGB s pravidlami odmeny,
- zadanie IBAN (osobný údaj – doplniť do Datenschutz),
- pravidlá výplaty a prepadnutia.

## Dane (na overenie s daňovým poradcom)
- **DPH:** celá suma, ktorú podnik zaplatí (cashback + 5 %), je tržba Snackpotu. Výplaty hosťom sú náklad na marketing. Podľa rozhodnutia EuGH C-300/12 (Ibero Tours) zľava, ktorú sprostredkovateľ dá koncovému zákazníkovi, **neznižuje** jeho základ DPH.
- **Kleinunternehmer (do 55 000 € ročne):** do limitu sa počíta celá fakturovaná suma vrátane časti, ktorá ide na cashback. Hranica sa tak dosiahne skôr, ako keby sa počítala len 5 % provízia.
- U hosťa je cashback pri súkromnom nákupe spravidla zľava z ceny, nie príjem. Treba potvrdiť.

## Ďalšie kroky
1. **FMA Kontaktstelle FinTech** (bezplatne, písomná odpoveď): poslať konkrétny popis modelu, vzor zmluvy s podnikom a AGB a požiadať o potvrdenie, že nejde o činnosť vyžadujúcu licenciu. Formulár: fma.gv.at → FinTech Navigator → Kontaktstelle FinTech. FMA odporúča pýtať sa **pred** spustením.
2. Daňový poradca: DPH a limit pre Kleinunternehmer pri modeli „cashback + provízia“.
3. Pred spustením na Slovensku: rovnaké pravidlá EÚ (PSD2) platia aj tam. Overiť s NBS, ktorá k tomu má vlastný postup.

## Zdroje
- FMA – Rundschreiben „Begrenzte Netze“ (18. 11. 2019), kap. 5–7 a 6.1 Bonuspunktsysteme: fma.gv.at/wp-content/plugins/dw-fma/download.php?d=4218
- FMA – Ausgenommene Dienstleistungen vom ZaDiG 2018: fma.gv.at/finanzdienstleister/zahlungsinstitute/ausgenommene-dienstleistungen-vom-zadig-2018
- FMA – FinTech Navigator, Digital Payments a Kontaktstelle FinTech: fma.gv.at/kontaktstelle-fintech-sandbox/
- RIS – ZaDiG 2018 § 3 (znenie od 17. 1. 2025); E-Geldgesetz 2010 § 1
- WKO – E-Geldgesetz und E-Geld-Institute (2026)
- Bank Austria / BenefitWorld – Besondere Bedingungen a AGB cashbackonline.at (príklad fungujúceho modelu v AT)
- Shoop – Was ist Cashback (výplata z provízie)
- Freshfields (5/2026), Clifford Chance (4/2026), Norton Rose Fulbright (3/2026), GÖRG (5/2026) – PSD3/PSR výnimky a termíny
