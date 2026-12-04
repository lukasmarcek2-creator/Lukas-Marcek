// Texty nového rozhrania (SK / DE / EN) a drobné pomocné funkcie pre dizajn.
import { useEffect, useRef, useState } from 'react';
import type { Language } from './data';

export const S = {
  sk: {
    nearMe: 'Zobraziť podniky okolo mňa',
    filterAll: 'Všetko', filterCafe: '☕ Kaviarne', filterRestaurant: '🍽️ Reštaurácie', filterBar: '🍻 Bary a puby', filterBakery: '🥐 Pekárne a cukrárne', filterHappy: '⚡ Happy hour', searchPh: 'Hľadať podnik', noResults: 'Nič sa nenašlo. Skús iný filter.',
    navDiscover: 'Objavuj', navRewards: 'Odmeny', navScan: 'Skenuj', navVenue: 'Podnik', navProfile: 'Profil',
    hello: 'Kde dnes ješ?', balance: 'Peňaženka', pending: (n: number) => `${n}× čaká na overenie`,
    now: 'Teraz', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `končí o ${t}`, happyEndsIn: (m: string) => `ešte ${m}`,
    list: 'Zoznam', map: 'Mapa', firstVisit: 'pri 1. návšteve', max: (m: number) => `max ${m} €`, back: 'späť z účtu',
    notPartner: 'Zatiaľ nie je partner', go: 'Skenovať tu', open: 'Detail',
    scanTitle: 'Skenuj a zarob', whereAreYou: 'Kde si?', nearest: 'najbližšie', locating: 'Hľadám polohu…', noGps: 'Bez polohy – vyber podnik zo zoznamu',
    step1: 'Odfoť jedlo', step1Hint: 'Fotka slúži len na overenie návštevy.', takePhoto: 'Otvoriť fotoaparát', retake: 'Odfotiť znova',
    step2: 'Naskenuj QR z bločku', step2Hint: 'Namier kameru na QR kód na pokladničnom bločku.', manual: 'Zadať kód ručne', manualPh: 'Text QR kódu z bločku',
    tipsTitle: 'Tipy na sken bločku', tips: ['Celý QR kód daj do rámčeka.', 'Odlesk? Bloček mierne nakloň.', 'Pokrčený bloček vyrovnaj na stole.', 'Stále nič? Zadaj kód ručne.'], tipsOk: 'Rozumiem', tipsShow: 'Tipy',
    camError: 'Kameru sa nepodarilo spustiť. Zadaj kód ručne.', qrOk: 'QR kód načítaný',
    step3: 'Odoslať na overenie', send: 'Získať cashback', sending: 'Overujem…', next: 'Ďalej', bonusStreak: (n: number) => `Séria ${n} týždňov`, bonusDiscovery: (n: number) => `${n} objavených podnikov`, bonusReferral: 'Bonus za pozvanie', bonusFriend: 'Kamarát prišiel na prvú návštevu', demoInfo: 'Ukážka – podniky sú vymyslené, nič sa neukladá na server. Pre podniky: kód', demoPin: 'PIN dochádzky', demoOrder: (t: string) => `Vyskúšať objednávku pri stole ${t}`, demoPhoto: 'Použiť ukážkovú fotku', demoReceipt: 'Použiť ukážkový bloček (RKSV)', shoot: 'Odfotiť', gallery: 'Vybrať z galérie', camStarting: 'Spúšťam fotoaparát…', noCam: 'Fotoaparát sa nepodarilo spustiť. Povoľ ho v nastaveniach prehliadača alebo vyber fotku z galérie.', backBtn: 'Späť', closeBtn: 'Zavrieť',
    youGot: 'Získal si', pendingTitle: 'Prijaté!', pendingText: 'Bloček overíme dodatočne a cashback ti pripíšeme.', bonus: 'Bonus', great: 'Super', share: 'Pochváliť sa',
    business: 'Pre podniky', dashboard: 'Prehľad', timeclock: 'Dochádzka',
    profile: 'Profil', language: 'Jazyk', tipTitle: 'Chýba tu tvoj obľúbený podnik?', tipText: 'Navrhni ho – keď sa stane partnerom, dostaneš 10 € kredit.', tipPh: 'Názov podniku a mesto', tipBtn: 'Odoslať tip', tipOk: 'Ďakujeme, tip sme prijali!',
    privacy: 'Fotky slúžia len na overenie návštevy. Poloha sa používa len na mapu a pri skenovaní.', version: 'Verzia',
    nearbyTitle: 'V okolí', nearbyHint: 'Zatiaľ nie partneri. Daj vedieť, kde chceš Snackpot.', wantHere: 'Chcem tu Snackpot', wanted: 'Zaznamenané – ozveme sa podniku', notPartnerYet: 'Zatiaľ nie je partner Snackpotu', nearbyNoGps: 'Povoľ polohu a uvidíš skutočné podniky okolo seba.', osm: 'Dáta o podnikoch: © OpenStreetMap'
  },
  de: {
    nearMe: 'Lokale in meiner Nähe zeigen',
    filterAll: 'Alle', filterCafe: '☕ Cafés', filterRestaurant: '🍽️ Restaurants', filterBar: '🍻 Bars & Pubs', filterBakery: '🥐 Bäckereien & Konditoreien', filterHappy: '⚡ Happy Hour', searchPh: 'Lokal suchen', noResults: 'Nichts gefunden. Probier einen anderen Filter.',
    navDiscover: 'Entdecken', navRewards: 'Boni', navScan: 'Scannen', navVenue: 'Lokal', navProfile: 'Profil',
    hello: 'Wo isst du heute?', balance: 'Geldbörse', pending: (n: number) => `${n}× in Prüfung`,
    now: 'Jetzt', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `endet um ${t}`, happyEndsIn: (m: string) => `noch ${m}`,
    list: 'Liste', map: 'Karte', firstVisit: 'beim 1. Besuch', max: (m: number) => `max. ${m} €`, back: 'vom Beleg zurück',
    notPartner: 'Noch kein Partner', go: 'Hier scannen', open: 'Details',
    scanTitle: 'Scannen & verdienen', whereAreYou: 'Wo bist du?', nearest: 'am nächsten', locating: 'Standort wird gesucht…', noGps: 'Ohne Standort – Lokal aus der Liste wählen',
    step1: 'Essen fotografieren', step1Hint: 'Das Foto dient nur der Prüfung des Besuchs.', takePhoto: 'Kamera öffnen', retake: 'Neu aufnehmen',
    step2: 'QR-Code am Beleg scannen', step2Hint: 'Halte die Kamera auf den QR-Code am Kassenbon.', manual: 'Code manuell eingeben', manualPh: 'Text des QR-Codes',
    tipsTitle: 'Tipps zum Beleg-Scan', tips: ['Den ganzen QR-Code in den Rahmen bringen.', 'Spiegelung? Beleg leicht kippen.', 'Zerknitterten Beleg am Tisch glatt streichen.', 'Klappt nicht? Code manuell eingeben.'], tipsOk: 'Verstanden', tipsShow: 'Tipps',
    camError: 'Kamera konnte nicht starten. Bitte Code manuell eingeben.', qrOk: 'QR-Code erkannt',
    step3: 'Zur Prüfung senden', send: 'Cashback holen', sending: 'Wird geprüft…', next: 'Weiter', bonusStreak: (n: number) => `${n} Wochen in Folge`, bonusDiscovery: (n: number) => `${n} Lokale entdeckt`, bonusReferral: 'Einladungsbonus', bonusFriend: 'Freund:in war zum ersten Mal da', demoInfo: 'Vorschau – die Lokale sind erfunden, nichts wird auf einem Server gespeichert. Für Lokale: Code', demoPin: 'Zeiterfassungs-PIN', demoOrder: (t: string) => `Bestellung an Tisch ${t} ausprobieren`, demoPhoto: 'Beispielfoto verwenden', demoReceipt: 'Beispielbeleg verwenden (RKSV)', shoot: 'Foto aufnehmen', gallery: 'Aus der Galerie wählen', camStarting: 'Kamera wird gestartet…', noCam: 'Die Kamera konnte nicht gestartet werden. Erlaube sie in den Browser-Einstellungen oder wähle ein Foto aus der Galerie.', backBtn: 'Zurück', closeBtn: 'Schließen',
    youGot: 'Du bekommst', pendingTitle: 'Erhalten!', pendingText: 'Wir prüfen den Beleg nachträglich und schreiben dir das Cashback gut.', bonus: 'Bonus', great: 'Super', share: 'Teilen',
    business: 'Für Lokale', dashboard: 'Übersicht', timeclock: 'Zeiterfassung',
    profile: 'Profil', language: 'Sprache', tipTitle: 'Dein Lieblingslokal fehlt?', tipText: 'Schlag es vor – wird es Partner, bekommst du 10 € Guthaben.', tipPh: 'Name des Lokals und Ort', tipBtn: 'Tipp senden', tipOk: 'Danke, Tipp erhalten!',
    privacy: 'Fotos dienen nur der Prüfung des Besuchs. Der Standort wird nur für die Karte und beim Scannen verwendet.', version: 'Version',
    nearbyTitle: 'In der Nähe', nearbyHint: 'Noch keine Partner. Sag uns, wo du Snackpot willst.', wantHere: 'Snackpot hier wünschen', wanted: 'Notiert – wir melden uns beim Lokal', notPartnerYet: 'Noch kein Snackpot-Partner', nearbyNoGps: 'Standort erlauben, um echte Lokale in deiner Nähe zu sehen.', osm: 'Lokaldaten: © OpenStreetMap'
  },
  en: {
    nearMe: 'Show places near me',
    filterAll: 'All', filterCafe: '☕ Cafés', filterRestaurant: '🍽️ Restaurants', filterBar: '🍻 Bars & pubs', filterBakery: '🥐 Bakeries & cake shops', filterHappy: '⚡ Happy hour', searchPh: 'Search for a place', noResults: 'Nothing found. Try another filter.',
    navDiscover: 'Discover', navRewards: 'Rewards', navScan: 'Scan', navVenue: 'Venue', navProfile: 'Profile',
    hello: 'Where are you eating today?', balance: 'Wallet', pending: (n: number) => `${n}× being verified`,
    now: 'Now', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `ends at ${t}`, happyEndsIn: (m: string) => `${m} left`,
    list: 'List', map: 'Map', firstVisit: 'on 1st visit', max: (m: number) => `max €${m}`, back: 'back of the bill',
    notPartner: 'Not a partner yet', go: 'Scan here', open: 'Details',
    scanTitle: 'Scan & earn', whereAreYou: 'Where are you?', nearest: 'nearest', locating: 'Finding your location…', noGps: 'No location – pick a place from the list',
    step1: 'Snap your meal', step1Hint: 'The photo is only used to verify your visit.', takePhoto: 'Open camera', retake: 'Retake',
    step2: 'Scan the receipt QR', step2Hint: 'Point the camera at the QR code on your receipt.', manual: 'Enter code manually', manualPh: 'Text of the QR code',
    tipsTitle: 'Receipt scanning tips', tips: ['Fit the whole QR code inside the frame.', 'Glare? Tilt the receipt slightly.', 'Flatten a crumpled receipt on the table.', 'Still nothing? Enter the code manually.'], tipsOk: 'Got it', tipsShow: 'Tips',
    camError: 'Could not start the camera. Please enter the code manually.', qrOk: 'QR code captured',
    step3: 'Send for verification', send: 'Get cashback', sending: 'Verifying…', next: 'Next', bonusStreak: (n: number) => `${n}-week streak`, bonusDiscovery: (n: number) => `${n} venues discovered`, bonusReferral: 'Invite bonus', bonusFriend: 'Your friend made their first visit', demoInfo: 'Preview – the venues are made up, nothing is stored on a server. For venues: code', demoPin: 'time clock PIN', demoOrder: (t: string) => `Try ordering at table ${t}`, demoPhoto: 'Use sample photo', demoReceipt: 'Use sample receipt (RKSV)', shoot: 'Take photo', gallery: 'Choose from gallery', camStarting: 'Starting camera…', noCam: 'The camera could not be started. Allow it in your browser settings or choose a photo from the gallery.', backBtn: 'Back', closeBtn: 'Close',
    youGot: 'You got', pendingTitle: 'Received!', pendingText: 'We will verify the receipt and add your cashback.', bonus: 'Bonus', great: 'Great', share: 'Share',
    business: 'For venues', dashboard: 'Overview', timeclock: 'Timeclock',
    profile: 'Profile', language: 'Language', tipTitle: 'Missing your favourite place?', tipText: 'Suggest it – once it becomes a partner you get €10 credit.', tipPh: 'Venue name and city', tipBtn: 'Send tip', tipOk: 'Thanks, tip received!',
    privacy: 'Photos are only used to verify visits. Location is only used for the map and while scanning.', version: 'Version',
    nearbyTitle: 'Nearby', nearbyHint: 'Not partners yet. Tell us where you want Snackpot.', wantHere: 'I want Snackpot here', wanted: 'Noted – we will reach out to the venue', notPartnerYet: 'Not a Snackpot partner yet', nearbyNoGps: 'Allow location to see real places around you.', osm: 'Venue data: © OpenStreetMap'
  },
  cs: {
    nearMe: 'Zobrazit podniky kolem mě',
    filterAll: 'Vše', filterCafe: '☕ Kavárny', filterRestaurant: '🍽️ Restaurace', filterBar: '🍻 Bary a hospody', filterBakery: '🥐 Pekárny a cukrárny', filterHappy: '⚡ Happy hour', searchPh: 'Hledat podnik', noResults: 'Nic jsme nenašli. Zkus jiný filtr.',
    navDiscover: 'Objevuj', navRewards: 'Odměny', navScan: 'Skenuj', navVenue: 'Podnik', navProfile: 'Profil',
    hello: 'Kde dnes jíš?', balance: 'Peněženka', pending: (n: number) => `${n}× čeká na ověření`,
    now: 'Teď', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `končí v ${t}`, happyEndsIn: (m: string) => `ještě ${m}`,
    list: 'Seznam', map: 'Mapa', firstVisit: 'při 1. návštěvě', max: (m: number) => `max ${m} €`, back: 'zpět z účtu',
    notPartner: 'Zatím není partner', go: 'Skenovat zde', open: 'Detail',
    scanTitle: 'Skenuj a vydělej', whereAreYou: 'Kde jsi?', nearest: 'nejblíž', locating: 'Hledám polohu…', noGps: 'Bez polohy – vyber podnik ze seznamu',
    step1: 'Vyfoť jídlo', step1Hint: 'Fotka slouží jen k ověření návštěvy.', takePhoto: 'Otevřít fotoaparát', retake: 'Vyfotit znovu',
    step2: 'Naskenuj QR z účtenky', step2Hint: 'Namiř kameru na QR kód na účtence.', manual: 'Zadat kód ručně', manualPh: 'Text QR kódu z účtenky',
    tipsTitle: 'Tipy na sken účtenky', tips: ['Celý QR kód dej do rámečku.', 'Odlesk? Účtenku mírně nakloň.', 'Zmačkanou účtenku narovnej na stole.', 'Pořád nic? Zadej kód ručně.'], tipsOk: 'Rozumím', tipsShow: 'Tipy',
    camError: 'Kameru se nepodařilo spustit. Zadej kód ručně.', qrOk: 'QR kód načten',
    step3: 'Odeslat k ověření', send: 'Získat cashback', sending: 'Ověřuji…', next: 'Dál', bonusStreak: (n: number) => `Série ${n} týdnů`, bonusDiscovery: (n: number) => `${n} objevených podniků`, bonusReferral: 'Bonus za pozvání', bonusFriend: 'Kamarád přišel na první návštěvu', demoInfo: 'Ukázka – podniky jsou smyšlené, nic se neukládá na server. Pro podniky: kód', demoPin: 'PIN docházky', demoOrder: (t: string) => `Vyzkoušet objednávku u stolu ${t}`, demoPhoto: 'Použít ukázkovou fotku', demoReceipt: 'Použít ukázkovou účtenku (RKSV)', shoot: 'Vyfotit', gallery: 'Vybrat z galerie', camStarting: 'Spouštím fotoaparát…', noCam: 'Fotoaparát se nepodařilo spustit. Povol ho v nastavení prohlížeče nebo vyber fotku z galerie.', backBtn: 'Zpět', closeBtn: 'Zavřít',
    youGot: 'Získal jsi', pendingTitle: 'Přijato!', pendingText: 'Účtenku ověříme dodatečně a cashback ti připíšeme.', bonus: 'Bonus', great: 'Super', share: 'Pochlubit se',
    business: 'Pro podniky', dashboard: 'Přehled', timeclock: 'Docházka',
    profile: 'Profil', language: 'Jazyk', tipTitle: 'Chybí tu tvůj oblíbený podnik?', tipText: 'Navrhni ho – až se stane partnerem, dostaneš kredit 10 €.', tipPh: 'Název podniku a město', tipBtn: 'Odeslat tip', tipOk: 'Děkujeme, tip jsme přijali!',
    privacy: 'Fotky slouží jen k ověření návštěvy. Poloha se používá jen pro mapu a při skenování.', version: 'Verze',
    nearbyTitle: 'V okolí', nearbyHint: 'Zatím nejsou partneři. Dej vědět, kde chceš Snackpot.', wantHere: 'Chci tu Snackpot', wanted: 'Zaznamenáno – ozveme se podniku', notPartnerYet: 'Zatím není partnerem Snackpotu', nearbyNoGps: 'Povol polohu a uvidíš skutečné podniky kolem sebe.', osm: 'Data o podnicích: © OpenStreetMap'
  },
  hu: {
    nearMe: 'Közeli helyek mutatása',
    filterAll: 'Összes', filterCafe: '☕ Kávézók', filterRestaurant: '🍽️ Éttermek', filterBar: '🍻 Bárok és pubok', filterBakery: '🥐 Pékségek és cukrászdák', filterHappy: '⚡ Happy hour', searchPh: 'Hely keresése', noResults: 'Nincs találat. Próbálj másik szűrőt.',
    navDiscover: 'Felfedezés', navRewards: 'Jutalmak', navScan: 'Szkennelés', navVenue: 'Hely', navProfile: 'Profil',
    hello: 'Hol eszel ma?', balance: 'Pénztárca', pending: (n: number) => `${n}× ellenőrzés alatt`,
    now: 'Most', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `vége: ${t}`, happyEndsIn: (m: string) => `még ${m}`,
    list: 'Lista', map: 'Térkép', firstVisit: 'első látogatáskor', max: (m: number) => `max. ${m} €`, back: 'vissza a számlából',
    notPartner: 'Még nem partner', go: 'Szkennelés itt', open: 'Részletek',
    scanTitle: 'Szkennelj és keress', whereAreYou: 'Hol vagy?', nearest: 'legközelebb', locating: 'Helymeghatározás…', noGps: 'Helyadat nélkül – válassz a listából',
    step1: 'Fotózd le az ételt', step1Hint: 'A fotó csak a látogatás ellenőrzésére szolgál.', takePhoto: 'Kamera megnyitása', retake: 'Új fotó',
    step2: 'Szkenneld a blokk QR-kódját', step2Hint: 'Tartsd a kamerát a blokkon lévő QR-kódra.', manual: 'Kód kézi megadása', manualPh: 'A QR-kód szövege',
    tipsTitle: 'Tippek a blokk szkenneléséhez', tips: ['Az egész QR-kód legyen a keretben.', 'Tükröződik? Döntsd meg kicsit a blokkot.', 'A gyűrött blokkot simítsd ki az asztalon.', 'Még mindig nem megy? Írd be kézzel a kódot.'], tipsOk: 'Értem', tipsShow: 'Tippek',
    camError: 'A kamera nem indult el. Add meg a kódot kézzel.', qrOk: 'QR-kód beolvasva',
    step3: 'Küldés ellenőrzésre', send: 'Cashback kérése', sending: 'Ellenőrzés…', next: 'Tovább', bonusStreak: (n: number) => `${n} hetes sorozat`, bonusDiscovery: (n: number) => `${n} felfedezett hely`, bonusReferral: 'Meghívási bónusz', bonusFriend: 'A barátod először járt itt', demoInfo: 'Bemutató – a helyek kitaláltak, semmi sem kerül szerverre. Helyeknek: kód', demoPin: 'jelenléti PIN', demoOrder: (t: string) => `Rendelés kipróbálása a(z) ${t}. asztalnál`, demoPhoto: 'Mintafotó használata', demoReceipt: 'Mintablokk használata (RKSV)', shoot: 'Fotó készítése', gallery: 'Választás a galériából', camStarting: 'Kamera indítása…', noCam: 'Nem sikerült elindítani a kamerát. Engedélyezd a böngésző beállításaiban, vagy válassz fotót a galériából.', backBtn: 'Vissza', closeBtn: 'Bezárás',
    youGot: 'Kaptál', pendingTitle: 'Megkaptuk!', pendingText: 'A blokkot utólag ellenőrizzük, és jóváírjuk a cashbacket.', bonus: 'Bónusz', great: 'Szuper', share: 'Megosztás',
    business: 'Vendéglátóhelyeknek', dashboard: 'Áttekintés', timeclock: 'Munkaidő',
    profile: 'Profil', language: 'Nyelv', tipTitle: 'Hiányzik a kedvenc helyed?', tipText: 'Ajánld – ha partner lesz, 10 € jóváírást kapsz.', tipPh: 'A hely neve és városa', tipBtn: 'Tipp küldése', tipOk: 'Köszönjük, megkaptuk a tippet!',
    privacy: 'A fotók csak a látogatás ellenőrzésére szolgálnak. A helyadatot csak a térképhez és szkenneléskor használjuk.', version: 'Verzió',
    nearbyTitle: 'A közelben', nearbyHint: 'Még nem partnerek. Mondd meg, hol szeretnél Snackpotot.', wantHere: 'Itt is legyen Snackpot', wanted: 'Rögzítve – felvesszük a kapcsolatot a hellyel', notPartnerYet: 'Még nem Snackpot-partner', nearbyNoGps: 'Engedélyezd a helyadatot, hogy lásd a valódi helyeket a közeledben.', osm: 'Helyadatok: © OpenStreetMap'
  }
} satisfies Record<Language, Record<string, unknown>>;

export type Strings = (typeof S)['sk'];

export const LOCALE: Record<Language, string> = { sk: 'sk-SK', de: 'de-AT', en: 'en-IE', cs: 'cs-CZ', hu: 'hu-HU' };

export const money = (n: number, lang: Language) =>
  new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'EUR' }).format(n);

/** Emoji „obálka“ podniku podľa kategórie */
export function venueEmoji(category: string): string {
  const c = category.toLowerCase();
  if (/burger/.test(c)) return '🍔';
  if (/coffee|káv|kaffee|caf/.test(c)) return '☕';
  if (/pizz/.test(c)) return '🍕';
  if (/piv|beer|bier|pub|brau/.test(c)) return '🍺';
  if (/dezert|dessert|cukr|kuchen/.test(c)) return '🍰';
  if (/sushi|asia/.test(c)) return '🍣';
  return '🍽️';
}

/** Stabilný farebný prechod pre každý podnik (karty nevyzerajú rovnako) */
export function venueGradient(id: string): string {
  const palettes = [
    ['#ff6b4a', '#ffb627'], ['#7b5cff', '#ff6bcb'], ['#00b894', '#55efc4'],
    ['#0984e3', '#74b9ff'], ['#e17055', '#fdcb6e'], ['#6c5ce7', '#a29bfe']
  ];
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = palettes[h % palettes.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}

/** Aktuálny čas vo Viedni/Bratislave v minútach od polnoci */
export function viennaMinutes(now = new Date()): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((x) => [x.type, x.value])
  );
  return Number(p.hour) * 60 + Number(p.minute);
}

/** Skutočný zostávajúci čas happy hour (žiadna falošná naliehavosť) */
export function minutesUntil(hhmm: string, now = new Date()): number {
  const [h, m] = hhmm.split(':').map(Number);
  return Math.max(h * 60 + m - viennaMinutes(now), 0);
}

export const fmtDuration = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);

/** Plynulé „nabehnutie“ čísla – uspokojivá odozva pri pripísaní peňazí */
export function useCountUp(value: number, ms = 700): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min((t - start) / ms, 1);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(a + (value - a) * eased);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** Jemná vibrácia (Android); na iOS sa ticho ignoruje */
export const haptic = (pattern: number | number[] = 12) => {
  try { navigator.vibrate?.(pattern); } catch { /* nepodporované */ }
};

export type VenueKind = 'cafe' | 'restaurant' | 'bar' | 'bakery';

/** Druh podniku podľa kategórie (partneri aj podniky z OpenStreetMap) */
export function venueKind(category: string): VenueKind {
  const c = category.toLowerCase();
  if (/burger|pizz|kuchyn|kuchyň|küche|bistro|restaur|wirtshaus|gasthaus|kebab|sushi/.test(c)) return 'restaurant';
  if (/bäck|back|bakery|pekár|pekár|cukrár|konditor|dessert|kuchen|cake|zmrzl|ice/.test(c)) return 'bakery';
  if (/caf|coffee|kaffee|kavia|kavár|káv|kávéz/.test(c)) return 'cafe';
  if (/\bbar\b|pub|beer|bier|piv|brau|bräu|koktail|cocktail|hospod/.test(c)) return 'bar';
  return 'restaurant';
}

/** Vyhľadávanie bez ohľadu na diakritiku a veľké písmená */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Jazyk: uložený, inak podľa telefónu */
export function initialLang(): Language {
  try {
    const saved = localStorage.getItem('snackpot-lang');
    if (saved === 'sk' || saved === 'de' || saved === 'en' || saved === 'cs' || saved === 'hu') return saved;
  } catch { /* bez úložiska */ }
  const n = navigator.language || '';
  return n.startsWith('de') ? 'de' : n.startsWith('sk') ? 'sk' : n.startsWith('cs') ? 'cs' : n.startsWith('hu') ? 'hu' : 'en';
}

export function rememberLang(l: Language) {
  try { localStorage.setItem('snackpot-lang', l); } catch { /* bez úložiska */ }
  document.documentElement.lang = l;
}

/** Bonusy ukladá server po slovensky – tu ich preložíme do jazyka hosťa. */
export function bonusNote(s: Strings, note: string): string {
  let m: RegExpMatchArray | null;
  if ((m = note.match(/^Séria (\d+) týždňov/))) return s.bonusStreak(Number(m[1]));
  if ((m = note.match(/^(\d+) objavených podnikov/))) return s.bonusDiscovery(Number(m[1]));
  if (note === 'Bonus za pozvanie') return s.bonusReferral;
  if (note === 'Kamarát prišiel na prvú návštevu') return s.bonusFriend;
  return note;
}
