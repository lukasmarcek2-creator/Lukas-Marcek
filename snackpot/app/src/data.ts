export type Language = 'sk' | 'de' | 'en' | 'cs' | 'hu';

export interface HappyHour {
  /** Dni v týždni 1 = pondelok … 7 = nedeľa */
  days: number[];
  from: string; // "14:00"
  to: string; // "16:30"
  /** Násobok percenta cashbacku, napr. 1.5 = +50 % */
  multiplier: number;
}

export interface Venue {
  id: string;
  name: string;
  category: string;
  isPartner: boolean;
  lat: number;
  lng: number;
  /** Cashback v % z účtu pre vracajúceho sa hosťa */
  cashbackPercent: number;
  /** Vyššie % pri prvej návšteve hosťa v tomto podniku (noví hostia sú to, za čo podnik platí najradšej) */
  newGuestPercent: number;
  /** Strop cashbacku za jednu návštevu v € – podnik nikdy nezaplatí viac */
  maxCashback: number;
  /** Pravidelné happy hours v slabých hodinách */
  happyHours?: HappyHour[];
  /** Kódy pokladníc e-Kasa (SK), ktoré patria tomuto podniku – vyplní sa pri onboardingu. */
  ekasaCashRegisterCodes?: string[];
  /** IČO prevádzkovateľa (SK) – na kontrolu, že bloček je z tohto podniku. */
  ico?: string;
  /** Kassen-ID z RKSV (AT) – vyplní sa pri onboardingu. */
  rksvKassenIds?: string[];
}

const WEEKDAYS = [1, 2, 3, 4, 5];

// DEMO DÁTA – vymyslené podniky. Skutočné podniky sem patria až po podpise
// partnerskej zmluvy (inak by šlo o klamlivé označenie „PARTNER“).
export const VENUES: Venue[] = [
  {
    id: 'demo-1',
    name: 'Demo Burger Bistro',
    category: 'Burger & Craft Beer',
    isPartner: true,
    cashbackPercent: 5,
    newGuestPercent: 10,
    maxCashback: 5,
    lat: 48.1486,
    lng: 17.1077,
    happyHours: [{ days: WEEKDAYS, from: '14:00', to: '16:30', multiplier: 1.5 }],
    ekasaCashRegisterCodes: ['88812345678900001'],
    rksvKassenIds: []
  },
  {
    id: 'demo-2',
    name: 'Demo Coffee House',
    category: 'Bistro & Specialty Coffee',
    isPartner: true,
    cashbackPercent: 6,
    newGuestPercent: 12,
    maxCashback: 3,
    lat: 48.1452,
    lng: 17.1065
  },
  {
    id: 'demo-3',
    name: 'Demo Pivovar',
    category: 'Tradičná kuchyňa',
    isPartner: true,
    cashbackPercent: 4,
    newGuestPercent: 8,
    maxCashback: 6,
    lat: 48.1471,
    lng: 17.1092
  },
  {
    id: 'demo-4',
    name: 'Demo Wirtshaus Bad Ischl',
    category: 'Österreichische Küche',
    isPartner: true,
    cashbackPercent: 5,
    newGuestPercent: 10,
    maxCashback: 6,
    lat: 47.7113,
    lng: 13.6212,
    happyHours: [{ days: [2, 3, 4], from: '14:30', to: '17:00', multiplier: 2 }],
    rksvKassenIds: ['DEMO-KASSA-1']
  },
  {
    id: 'demo-5',
    name: 'Demo Pizzeria (nepartner)',
    category: 'Neapolská pizza',
    isPartner: false,
    cashbackPercent: 0,
    newGuestPercent: 0,
    maxCashback: 0,
    lat: 48.1445,
    lng: 17.1101
  }
];

/** Vzdialenosť v metroch (Haversine). Používa ju server aj klient. */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const TRANSLATIONS = {
  sk: {
    subtitle: 'Zarábaj jedlom • e-Kasa & Stempel Hub',
    wallet: 'Peňaženka',
    tabRadar: 'Radar',
    tabVerify: 'Overiť',
    tabStempel: 'Dochádzka',
    tabCrowd: 'Tip na podnik',
    radarTitle: 'Gastro Radar',
    partnerBadge: 'PARTNER',
    nonPartnerBadge: 'TIP NA MAPU',
    verifyTitle: 'Dvojfázová AI & e-Kasa Verifikácia',
    verifyDesc: 'Odfoť jedlo cez kameru v appke a naskenuj QR kód z pokladničného bločku.',
    step1Food: '1. Fotka jedla na tanieri (In-App Kamera)',
    step2Receipt: '2. e-Kasa / RKSV QR kód z bločku',
    btnVerify: 'Overiť cez Gemini AI & e-Kasu',
    stempelTitle: 'Mitarbeiter Zeiterfassung (Stempel)',
    stempelDesc: 'Naskenujte QR kód na pracovisku. Poloha sa overuje hardvérovo cez GPS.',
    pinLabel: 'Zadajte osobný 4-miestny PIN:',
    btnKommen: '🟢 KOMMEN (Príchod)',
    btnGeht: '🔴 GEHT (Odchod)',
    crowdTitle: 'Nenašiel si svoj podnik? Získaj večeru zdarma!',
    crowdDesc: 'Navrhni obľúbenú reštauráciu. Keď ju zaradíme do databázy, pripíšeme ti 10 € kredit na večeru.',
    crowdBtn: 'Odoslať tip na podnik (+10 € odmena)'
  },
  de: {
    subtitle: 'Verdiene mit Essen • RKSV & Zeiterfassung',
    wallet: 'Geldbörse',
    tabRadar: 'Radar',
    tabVerify: 'Prüfen',
    tabStempel: 'Stempel',
    tabCrowd: 'Lokal-Tipp',
    radarTitle: 'Gastro-Radar (Wien / Bratislava Zentrum)',
    partnerBadge: 'PARTNER',
    nonPartnerBadge: 'LOKAL-TIPP',
    verifyTitle: '2-Phasen KI & Kassenbon-Prüfung',
    verifyDesc: 'Essen über In-App-Kamera fotografieren und QR-Code vom Beleg scannen.',
    step1Food: '1. Foto der Speise am Teller (In-App Kamera)',
    step2Receipt: '2. RKSV / e-Kasa QR-Code vom Beleg',
    btnVerify: 'Mit Gemini KI & Beleg prüfen',
    stempelTitle: 'Mitarbeiter Zeiterfassung (Stempel)',
    stempelDesc: 'QR-Code im Betrieb scannen. Standort wird per GPS verifiziert.',
    pinLabel: 'Persönlichen 4-stelligen PIN eingeben:',
    btnKommen: '🟢 KOMMEN',
    btnGeht: '🔴 GEHT',
    crowdTitle: 'Dein Lokal fehlt? Hol dir ein Gratis-Abendessen!',
    crowdDesc: 'Schlage ein Restaurant vor. Sobald es live ist, erhältst du 10 € Guthaben.',
    crowdBtn: 'Lokal vorschlagen (+10 € Bonus)'
  },
  en: {
    subtitle: 'Earn by Eating • e-Kasa & Staff Hub',
    wallet: 'Wallet',
    tabRadar: 'Radar',
    tabVerify: 'Verify',
    tabStempel: 'Timeclock',
    tabCrowd: 'Suggest',
    radarTitle: 'Gastro Radar (City Center)',
    partnerBadge: 'PARTNER',
    nonPartnerBadge: 'SUGGESTED',
    verifyTitle: '2-Step AI & Receipt Verification',
    verifyDesc: 'Snap your dish via in-app camera and scan the fiscal receipt QR code.',
    step1Food: '1. Photo of served meal (In-App Camera)',
    step2Receipt: '2. Fiscal Receipt QR Code',
    btnVerify: 'Verify with Gemini AI & e-Kasa',
    stempelTitle: 'Staff Timeclock (Zeiterfassung)',
    stempelDesc: 'Scan workplace QR code. GPS geofence verified automatically.',
    pinLabel: 'Enter personal 4-digit PIN:',
    btnKommen: '🟢 CLOCK IN (Kommen)',
    btnGeht: '🔴 CLOCK OUT (Geht)',
    crowdTitle: 'Missing your favorite spot? Get a free dinner!',
    crowdDesc: 'Suggest a restaurant. Once onboarded, you earn €10 dinner credit.',
    crowdBtn: 'Submit Venue Tip (+€10 Reward)'
  },
  cs: {
    subtitle: 'Vydělávej jídlem', wallet: 'Peněženka', tabRadar: 'Radar', tabVerify: 'Ověřit', tabStempel: 'Docházka', tabCrowd: 'Tip',
    radarTitle: 'Gastro radar', partnerBadge: 'PARTNER', nonPartnerBadge: 'TIP',
    verifyTitle: 'Ověření návštěvy', verifyDesc: 'Vyfoť jídlo a naskenuj QR kód z účtenky.', step1Food: '1. Fotka jídla', step2Receipt: '2. QR kód z účtenky', btnVerify: 'Ověřit',
    stempelTitle: 'Docházka personálu', stempelDesc: 'Přihlášení osobním PINem přímo na pracovišti. Poloha se ověřuje přes GPS.', pinLabel: 'Zadejte osobní 4místný PIN',
    btnKommen: '🟢 Příchod', btnGeht: '🔴 Odchod', crowdTitle: 'Chybí tvůj podnik?', crowdDesc: 'Navrhni ho a získej kredit 10 €.', crowdBtn: 'Odeslat tip'
  },
  hu: {
    subtitle: 'Egyél és keress', wallet: 'Pénztárca', tabRadar: 'Radar', tabVerify: 'Ellenőrzés', tabStempel: 'Munkaidő', tabCrowd: 'Tipp',
    radarTitle: 'Gasztro radar', partnerBadge: 'PARTNER', nonPartnerBadge: 'TIPP',
    verifyTitle: 'Látogatás ellenőrzése', verifyDesc: 'Fotózd le az ételt és szkenneld a blokk QR-kódját.', step1Food: '1. Étel fotója', step2Receipt: '2. A blokk QR-kódja', btnVerify: 'Ellenőrzés',
    stempelTitle: 'Munkaidő-nyilvántartás', stempelDesc: 'Bejelentkezés személyes PIN-kóddal a munkahelyen. A helyzetet GPS ellenőrzi.', pinLabel: 'Adja meg a 4 jegyű PIN-kódját',
    btnKommen: '🟢 Érkezés', btnGeht: '🔴 Távozás', crowdTitle: 'Hiányzik a helyed?', crowdDesc: 'Ajánld és kapj 10 € jóváírást.', crowdBtn: 'Tipp küldése'
  }
};
