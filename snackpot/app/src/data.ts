export type Language = 'sk' | 'de' | 'en';

export interface Venue {
  id: string;
  name: string;
  category: string;
  isPartner: boolean;
  reward: number;
  lat: number;
  lng: number;
  distance: string;
  happyHourBonus?: string;
}

export const VENUES: Venue[] = [
  {
    id: 'v-1',
    name: 'Fabrika The Beer Pub',
    category: 'Burger & Craft Beer',
    isPartner: true,
    reward: 2.50,
    lat: 48.1486,
    lng: 17.1077,
    distance: '120 m',
    happyHourBonus: '+50% (14:00–16:30)'
  },
  {
    id: 'v-2',
    name: 'Urban House',
    category: 'Bistro & Specialty Coffee',
    isPartner: true,
    reward: 1.50,
    lat: 48.1452,
    lng: 17.1065,
    distance: '240 m'
  },
  {
    id: 'v-3',
    name: 'Meštiansky Pivovar',
    category: 'Tradičná kuchyňa',
    isPartner: true,
    reward: 3.00,
    lat: 48.1471,
    lng: 17.1092,
    distance: '310 m'
  },
  {
    id: 'v-4',
    name: 'Mondieu Laboratoire',
    category: 'Raňajky & Dezerty',
    isPartner: true,
    reward: 1.20,
    lat: 48.1438,
    lng: 17.1081,
    distance: '420 m'
  },
  {
    id: 'v-5',
    name: 'Slovak Pub',
    category: 'Slovenská klasika',
    isPartner: true,
    reward: 2.00,
    lat: 48.1465,
    lng: 17.1114,
    distance: '510 m'
  },
  {
    id: 'v-6',
    name: 'La Pala Pizza',
    category: 'Neapolská pizza',
    isPartner: false,
    reward: 0,
    lat: 48.1445,
    lng: 17.1101,
    distance: '650 m'
  },
  {
    id: 'v-7',
    name: 'Bukowski Bar',
    category: 'Koktaily & Tapas',
    isPartner: false,
    reward: 0,
    lat: 48.1459,
    lng: 17.1048,
    distance: '780 m'
  }
];

export const TRANSLATIONS = {
  sk: {
    subtitle: 'Zarábaj jedlom • e-Kasa & Stempel Hub',
    wallet: 'Peňaženka',
    tabRadar: 'Radar',
    tabVerify: 'Overiť',
    tabStempel: 'Dochádzka',
    tabCrowd: 'Tip na podnik',
    radarTitle: 'Gastro Radar (Bratislava – Staré Mesto)',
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
  }
};
