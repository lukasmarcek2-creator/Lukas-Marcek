# Snackpot – príprava na Google Play a App Store

Stav: **pripravené na zostavenie, nezverejnené.** Natívne projekty sú v `app/android` a `app/ios`
(Capacitor 7, `appId: eu.snackpot.app`). Ikona a úvodná obrazovka sú vygenerované z `app/assets/`.

## 1. Čo treba urobiť v deň spustenia (poradie)

| # | Krok | Kto / kde |
|---|---|---|
| 1 | Nasadiť server (API) na `https://www.snackpot.eu` | hosting / VPS |
| 2 | `cd app && npm run build:mobile` (API_BASE predvolene snackpot.eu) | počítač |
| 3 | **Android:** `npm run android` → Android Studio → *Build → Generate Signed Bundle (.aab)* | počítač s Android Studio |
| 4 | **iOS:** `npm run ios` → Xcode → *Product → Archive → Distribute* | **Mac** s Xcode |
| 5 | Nahrať `.aab` do Play Console, archív do App Store Connect, vyplniť texty nižšie | prehliadač |
| 6 | Odoslať na kontrolu (Google 1–7 dní, Apple 1–3 dni; prvá aplikácia trvá dlhšie) | – |

## 2. Účty, ktoré treba mať vopred (zaberú dni až týždne)

- **Google Play Console** – jednorazovo 25 USD. Pre *firemný* účet treba D-U-N-S číslo firmy.
  Nové **osobné** účty musia pred zverejnením spraviť uzavretý test s min. 12 testermi počas 14 dní – preto odporúčam založiť firemný účet.
- **Apple Developer Program** – 99 USD/rok. Pre firmu treba D-U-N-S číslo (vybavenie 1–2 týždne).
- **Mac** s Xcode (iOS aplikácia sa nedá zostaviť na Windows/Linux) – alebo cloudová služba (Codemagic, Ionic Appflow).
- **Podpisový kľúč pre Android** (`keystore`) – vytvorí sa raz, **zálohovať**, bez neho sa nedá vydať aktualizácia.

## 3. Riziká pri schvaľovaní (a ako sú ošetrené)

| Riziko | Čo hrozí | Riešenie |
|---|---|---|
| Apple 4.2 „Minimum functionality“ | Apple zamieta aplikácie, ktoré sú len obalom webu | Pridať natívne veci: push notifikácie (pripomienka happy hour), natívny skener QR, widget peňaženky. **Pred podaním na iOS doplniť aspoň 2 z nich.** |
| Mazanie účtu | Google aj Apple vyžadujú zmazanie účtu priamo v aplikácii + webový formulár | Doplniť do appky „Zmazať účet“ (po zavedení prihlásenia) |
| Poloha | Musí byť jasné, prečo appka chce polohu | Texty v Info.plist sú doplnené, appka žiada len „počas používania“, nie na pozadí |
| Peniaze / cashback | Google „Financial features“ deklarácia; reálne výplaty môžu byť regulované | Kredit použiteľný u partnerov, výplaty cez licencovaného partnera; overiť s právnikom |
| Zásady ochrany údajov | Bez URL na zásady sa aplikácia nedá odoslať | Vytvoriť `snackpot.eu/datenschutz` (SK + DE) pred podaním |

## 4. Texty do obchodov

### Názov (max 30 znakov)
- SK: `Snackpot – cashback za jedlo`
- DE: `Snackpot – Cashback fürs Essen`
- EN: `Snackpot – Cashback for Food`

### Krátky popis (Google, max 80 znakov)
- SK: `Jedz v partnerských podnikoch, naskenuj bloček a získaj peniaze späť.`
- DE: `Iss in Partnerlokalen, scanne den Beleg und bekomme Geld zurück.`
- EN: `Eat at partner venues, scan your receipt and get cash back.`

### Podnadpis (Apple, max 30 znakov)
- SK: `Zarábaj tým, že ješ vonku` · DE: `Geld zurück fürs Auswärtsessen` · EN: `Get paid for eating out`

### Dlhý popis – SK
```
Snackpot ti vráti peniaze za to, že ješ vonku.

AKO TO FUNGUJE
1. Na mape nájdeš partnerské reštaurácie, kaviarne a bary v okolí.
2. Odfotíš jedlo a naskenuješ QR kód z bločku.
3. Cashback pribudne v tvojej peňaženke.

PREČO SNACKPOT
• Cashback v percentách z účtu – pri prvej návšteve podniku dvojnásobok
• Happy hour bonusy v menej rušných hodinách
• Bonus za pozvanie kamaráta, za sériu návštev a za objavovanie nových podnikov
• Funguje na Slovensku (e-Kasa) aj v Rakúsku (RKSV)

FÉROVÉ PRAVIDLÁ
Každý bloček sa dá použiť iba raz a musí byť z podniku, v ktorom práve si.
Polohu používame len počas overenia návštevy.

PRE PODNIKY
Majiteľ reštaurácie? Prihláste sa do pilotu na snackpot.eu – platíte len za overené návštevy.
```

### Dlhý popis – DE
```
Snackpot gibt dir Geld zurück, wenn du auswärts isst.

SO FUNKTIONIERT'S
1. Partnerlokale in deiner Nähe auf der Karte finden.
2. Essen fotografieren und QR-Code vom Beleg scannen.
3. Cashback landet in deiner Geldbörse.

WARUM SNACKPOT
• Cashback in Prozent vom Beleg – beim ersten Besuch eines Lokals doppelt
• Happy-Hour-Boni zu ruhigeren Zeiten
• Bonus für Freundes-Einladungen, Besuchsserien und neu entdeckte Lokale
• Funktioniert in Österreich (RKSV) und der Slowakei (e-Kasa)

FAIRE REGELN
Jeder Beleg gilt nur einmal und muss vom Lokal sein, in dem du gerade bist.
Den Standort nutzen wir nur während der Prüfung des Besuchs.

FÜR LOKALE
Sie führen ein Lokal? Melden Sie sich auf snackpot.eu zum Pilot an – Sie zahlen nur für geprüfte Besuche.
```

### Kategória, kľúčové slová, vek
- Kategória: **Jedlo a nápoje** (Food & Drink); sekundárne: Lifestyle
- Kľúčové slová (Apple, max 100 znakov): `cashback,reštaurácia,jedlo,odmeny,vernostný,bloček,ekasa,lokal,gastro,restaurant,belohnung`
- Vekové hodnotenie: 12+ (zobrazuje bary / alkohol v ponuke podnikov)

### Obrázky (treba pripraviť z hotovej appky)
- Google: ikona 512×512 (je v `app/assets/icon-only.png`, zmenšiť), feature graphic 1024×500, 4–8 screenshotov telefónu
- Apple: screenshoty 6,9" (1320×2868) a 6,5" (1284×2778), min. 3 kusy na jazyk
- Odporúčané obrazovky: mapa s podnikmi → overenie bločku → peňaženka s cashbackom → séria/odmeny

## 5. Deklarácie o údajoch (Google Data safety / Apple Privacy labels)

| Údaj | Zbierame? | Účel | Spojené s používateľom | Zdieľané |
|---|---|---|---|---|
| Presná poloha | áno, len pri overení | Ochrana proti podvodom, funkčnosť | áno | nie |
| Fotky | áno (fotka jedla) | Overenie návštevy | áno | Google (Gemini) ako spracovateľ |
| Nákupy / transakcie | áno (suma z bločku) | Výpočet cashbacku | áno | nie |
| Identifikátor zariadenia | áno (náhodné ID appky) | Vedenie peňaženky | áno | nie |
| E-mail | až po zavedení účtov | Účet, komunikácia | áno | nie |

Šifrovanie pri prenose: áno (HTTPS). Možnosť zmazania údajov: áno (po doplnení funkcie).

## 6. Kontrolný zoznam pred odoslaním

- [ ] Server beží na snackpot.eu s HTTPS a `ADMIN_TOKEN`
- [ ] Overené napojenie e-Kasa (`EKASA_VERIFY_URL`) podľa dokumentácie Finančnej správy
- [ ] Prihlásenie používateľov (Firebase Auth / Prihlásenie cez Apple – Apple ho vyžaduje, ak je prihlásenie cez Google)
- [ ] Funkcia „Zmazať účet“
- [ ] Zásady ochrany údajov + Obchodné podmienky + Impressum (SK, DE)
- [ ] Skutoční partneri namiesto demo podnikov v `src/data.ts`
- [ ] Natívne funkcie pre Apple 4.2 (push, natívny QR skener)
- [ ] Testovacie konto pre recenzentov (Apple aj Google ho žiadajú) + demo podnik, kde test prejde bez GPS
- [ ] Screenshoty a feature graphic
