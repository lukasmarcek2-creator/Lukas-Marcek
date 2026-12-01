// Texty nového rozhrania (SK / DE / EN) a drobné pomocné funkcie pre dizajn.
import { useEffect, useRef, useState } from 'react';
import type { Language } from './data';

export const S = {
  sk: {
    navDiscover: 'Objavuj', navRewards: 'Odmeny', navScan: 'Skenuj', navVenue: 'Podnik', navProfile: 'Profil',
    hello: 'Kde dnes ješ?', balance: 'Peňaženka', pending: (n: number) => `${n}× čaká na overenie`,
    now: 'Teraz', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `končí o ${t}`, happyEndsIn: (m: string) => `ešte ${m}`,
    list: 'Zoznam', map: 'Mapa', firstVisit: 'pri 1. návšteve', max: (m: number) => `max ${m} €`, back: 'späť z účtu',
    notPartner: 'Zatiaľ nie je partner', go: 'Skenovať tu', open: 'Detail',
    scanTitle: 'Skenuj a zarob', whereAreYou: 'Kde si?', nearest: 'najbližšie', locating: 'Hľadám polohu…', noGps: 'Bez polohy – vyber podnik zo zoznamu',
    step1: 'Odfoť jedlo', step1Hint: 'Fotka slúži len na overenie návštevy.', takePhoto: 'Otvoriť fotoaparát', retake: 'Odfotiť znova',
    step2: 'Naskenuj QR z bločku', step2Hint: 'Namier kameru na QR kód na pokladničnom bločku.', manual: 'Zadať kód ručne', manualPh: 'Text QR kódu z bločku',
    camError: 'Kameru sa nepodarilo spustiť. Zadaj kód ručne.', qrOk: 'QR kód načítaný',
    step3: 'Odoslať na overenie', send: 'Získať cashback', sending: 'Overujem…', next: 'Ďalej',
    youGot: 'Získal si', pendingTitle: 'Prijaté!', pendingText: 'Bloček overíme dodatočne a cashback ti pripíšeme.', bonus: 'Bonus', great: 'Super', share: 'Pochváliť sa',
    business: 'Pre podniky', dashboard: 'Prehľad', timeclock: 'Dochádzka',
    profile: 'Profil', language: 'Jazyk', tipTitle: 'Chýba tu tvoj obľúbený podnik?', tipText: 'Navrhni ho – keď sa stane partnerom, dostaneš 10 € kredit.', tipPh: 'Názov podniku a mesto', tipBtn: 'Odoslať tip', tipOk: 'Ďakujeme, tip sme prijali!',
    privacy: 'Fotky slúžia len na overenie návštevy. Poloha sa používa len na mapu a pri skenovaní.', version: 'Verzia',
    nearbyTitle: 'V okolí', nearbyHint: 'Zatiaľ nie partneri. Daj vedieť, kde chceš Snackpot.', wantHere: 'Chcem tu Snackpot', wanted: 'Zaznamenané – ozveme sa podniku', notPartnerYet: 'Zatiaľ nie je partner Snackpotu', nearbyNoGps: 'Povoľ polohu a uvidíš skutočné podniky okolo seba.', osm: 'Dáta o podnikoch: © OpenStreetMap'
  },
  de: {
    navDiscover: 'Entdecken', navRewards: 'Boni', navScan: 'Scannen', navVenue: 'Lokal', navProfile: 'Profil',
    hello: 'Wo isst du heute?', balance: 'Geldbörse', pending: (n: number) => `${n}× in Prüfung`,
    now: 'Jetzt', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `endet um ${t}`, happyEndsIn: (m: string) => `noch ${m}`,
    list: 'Liste', map: 'Karte', firstVisit: 'beim 1. Besuch', max: (m: number) => `max. ${m} €`, back: 'vom Beleg zurück',
    notPartner: 'Noch kein Partner', go: 'Hier scannen', open: 'Details',
    scanTitle: 'Scannen & verdienen', whereAreYou: 'Wo bist du?', nearest: 'am nächsten', locating: 'Standort wird gesucht…', noGps: 'Ohne Standort – Lokal aus der Liste wählen',
    step1: 'Essen fotografieren', step1Hint: 'Das Foto dient nur der Prüfung des Besuchs.', takePhoto: 'Kamera öffnen', retake: 'Neu aufnehmen',
    step2: 'QR-Code am Beleg scannen', step2Hint: 'Halte die Kamera auf den QR-Code am Kassenbon.', manual: 'Code manuell eingeben', manualPh: 'Text des QR-Codes',
    camError: 'Kamera konnte nicht starten. Bitte Code manuell eingeben.', qrOk: 'QR-Code erkannt',
    step3: 'Zur Prüfung senden', send: 'Cashback holen', sending: 'Wird geprüft…', next: 'Weiter',
    youGot: 'Du bekommst', pendingTitle: 'Erhalten!', pendingText: 'Wir prüfen den Beleg nachträglich und schreiben dir das Cashback gut.', bonus: 'Bonus', great: 'Super', share: 'Teilen',
    business: 'Für Lokale', dashboard: 'Übersicht', timeclock: 'Zeiterfassung',
    profile: 'Profil', language: 'Sprache', tipTitle: 'Dein Lieblingslokal fehlt?', tipText: 'Schlag es vor – wird es Partner, bekommst du 10 € Guthaben.', tipPh: 'Name des Lokals und Ort', tipBtn: 'Tipp senden', tipOk: 'Danke, Tipp erhalten!',
    privacy: 'Fotos dienen nur der Prüfung des Besuchs. Der Standort wird nur für die Karte und beim Scannen verwendet.', version: 'Version',
    nearbyTitle: 'In der Nähe', nearbyHint: 'Noch keine Partner. Sag uns, wo du Snackpot willst.', wantHere: 'Snackpot hier wünschen', wanted: 'Notiert – wir melden uns beim Lokal', notPartnerYet: 'Noch kein Snackpot-Partner', nearbyNoGps: 'Standort erlauben, um echte Lokale in deiner Nähe zu sehen.', osm: 'Lokaldaten: © OpenStreetMap'
  },
  en: {
    navDiscover: 'Discover', navRewards: 'Rewards', navScan: 'Scan', navVenue: 'Venue', navProfile: 'Profile',
    hello: 'Where are you eating today?', balance: 'Wallet', pending: (n: number) => `${n}× being verified`,
    now: 'Now', jackpot: 'Jackpot ×2', happyEnds: (t: string) => `ends at ${t}`, happyEndsIn: (m: string) => `${m} left`,
    list: 'List', map: 'Map', firstVisit: 'on 1st visit', max: (m: number) => `max €${m}`, back: 'back of the bill',
    notPartner: 'Not a partner yet', go: 'Scan here', open: 'Details',
    scanTitle: 'Scan & earn', whereAreYou: 'Where are you?', nearest: 'nearest', locating: 'Finding your location…', noGps: 'No location – pick a place from the list',
    step1: 'Snap your meal', step1Hint: 'The photo is only used to verify your visit.', takePhoto: 'Open camera', retake: 'Retake',
    step2: 'Scan the receipt QR', step2Hint: 'Point the camera at the QR code on your receipt.', manual: 'Enter code manually', manualPh: 'Text of the QR code',
    camError: 'Could not start the camera. Please enter the code manually.', qrOk: 'QR code captured',
    step3: 'Send for verification', send: 'Get cashback', sending: 'Verifying…', next: 'Next',
    youGot: 'You got', pendingTitle: 'Received!', pendingText: 'We will verify the receipt and add your cashback.', bonus: 'Bonus', great: 'Great', share: 'Share',
    business: 'For venues', dashboard: 'Overview', timeclock: 'Timeclock',
    profile: 'Profile', language: 'Language', tipTitle: 'Missing your favourite place?', tipText: 'Suggest it – once it becomes a partner you get €10 credit.', tipPh: 'Venue name and city', tipBtn: 'Send tip', tipOk: 'Thanks, tip received!',
    privacy: 'Photos are only used to verify visits. Location is only used for the map and while scanning.', version: 'Version',
    nearbyTitle: 'Nearby', nearbyHint: 'Not partners yet. Tell us where you want Snackpot.', wantHere: 'I want Snackpot here', wanted: 'Noted – we will reach out to the venue', notPartnerYet: 'Not a Snackpot partner yet', nearbyNoGps: 'Allow location to see real places around you.', osm: 'Venue data: © OpenStreetMap'
  }
} satisfies Record<Language, Record<string, unknown>>;

export type Strings = (typeof S)['sk'];

export const money = (n: number, lang: Language) =>
  new Intl.NumberFormat(lang === 'de' ? 'de-AT' : lang === 'sk' ? 'sk-SK' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(n);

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
