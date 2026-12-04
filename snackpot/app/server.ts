import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { VENUES, distanceMeters } from './src/data';
import { parseReceipt, verifyReceipt } from './server/receipts';
import { Store, type Visit } from './server/store';
import { fetchNearby } from './server/nearby';
import { errorCode } from './server/errors';
import { XP } from './server/game';
import { firebaseVerifier, type Verifier } from './server/auth';
import { commandPrompt, parseCommandReply, planActions } from './server/commands';
import { CALL_KINDS, TableCalls, publicCall, type CallKind } from './server/tableCalls';
import { MENU_IMPORT_MAX_BYTES, MENU_IMPORT_PROMPT, MENU_IMPORT_TYPES, parseMenuDraft, rateLimiter, validateRegistration } from './server/venues';
import { MAX_OPEN_ORDERS_PER_USER, buildLines, canTransition, safeEqual, validateMenuItem, type OrderStatus } from './server/orders';
import { TRIAL_MONTHS, commissionRate, type ReportLang } from './server/billing';
import { autoSendEnabled, runTrialJobs, sendMessage, smtpMailer } from './server/trial-jobs';
import { BONUS, activeHappyHour, computeReward, jackpotVenueId, localTime } from './server/rewards';

// Funguje v dev (tsx, ESM) aj v produkcii (esbuild CJS bundle).
const ROOT = process.env.APP_ROOT || process.cwd();

const app = express();
app.set('trust proxy', true); // Cloud Run / reverse proxy
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

// Ku každej chybe doplní kód, ktorý appka preloží do jazyka hosťa (text ostáva ako záloha)
app.use((_req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body: any) => {
    if (body && body.success === false && typeof body.error === 'string' && !body.code) {
      const c = errorCode(body.error);
      if (c) Object.assign(body, c);
    }
    return json(body);
  };
  next();
});

const store = new Store(process.env.DATA_FILE || path.join(ROOT, 'data', 'db.json'));

// --- Prihlásenie (Firebase Auth) ------------------------------------------------------
let verifier: Verifier | null = process.env.FIREBASE_PROJECT_ID ? firebaseVerifier(process.env.FIREBASE_PROJECT_ID) : null;
/** Pre testy: vlastné overovanie tokenov */
export function setAuthVerifier(v: Verifier | null) { verifier = v; }

app.use(async (req, res, next) => {
  const token = req.header('x-firebase-token');
  if (!token || !verifier || !req.path.startsWith('/api/')) return next();
  const user = await verifier(token);
  if (!user) return res.status(401).json({ success: false, error: 'Prihlásenie vypršalo. Obnovte stránku.' });
  const device = deviceId(req);
  let internal = store.accountUser(user.uid);
  if (!internal) {
    // prvé prihlásenie: účet prevezme údaje tohto zariadenia (ak ešte nepatria inému účtu)
    internal = device && store.canMergeDevice(device) ? device : crypto.randomUUID();
    store.linkAccount(user.uid, internal);
  } else if (!user.anonymous && device && device !== internal && store.canMergeDevice(device) && store.hasUser(device)) {
    // trvalý účet na novom telefóne: body z tohto telefónu sa pripíšu k účtu
    store.mergeUser(device, internal);
  }
  if (!user.anonymous) store.markPermanent(user.uid);
  (req as express.Request & { uid?: string }).uid = internal;
  next();
});
const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

const VISIT_RADIUS_M = 150;
const STEMPEL_RADIUS_M = 80;
const MAX_GPS_ACCURACY_M = 100; // horšia presnosť = nedôveryhodná poloha
const MAX_VISITS_PER_DAY = 3;

// --- pomocné ------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function deviceId(req: express.Request): string | null {
  const id = String(req.header('x-user-id') || '');
  return UUID.test(id) ? id.toLowerCase() : null;
}

/**
 * Kto volá: s Firebase prihlásením interné ID účtu, inak ID zariadenia.
 * REQUIRE_AUTH=true (až keď všetky appky posielajú token) vypne prístup len s ID zariadenia.
 */
function userId(req: express.Request): string | null {
  const uid = (req as express.Request & { uid?: string }).uid;
  if (uid) return uid;
  if (verifier && process.env.REQUIRE_AUTH === 'true') return null;
  return deviceId(req);
}

function venueById(id: unknown) {
  return VENUES.find((v) => v.id === id && v.isPartner);
}

/** Podnik, ktorý môže prijímať objednávky zo stola: partner alebo samoobslužne zaregistrovaný. */
function shopById(id: unknown) {
  return venueById(id) ?? store.registeredVenue(String(id ?? ''));
}

/** Poloha musí prísť z telefónu (navigator.geolocation) – súradnice podniku berie server zo svojich dát. */
function checkGps(body: any, venue: { lat: number; lng: number }, radius: number): string | null {
  const { userLat, userLng, accuracy } = body ?? {};
  if (typeof userLat !== 'number' || typeof userLng !== 'number') {
    return 'Chýba poloha telefónu. Povoľte prístup k polohe.';
  }
  if (typeof accuracy === 'number' && accuracy > MAX_GPS_ACCURACY_M) {
    return `Poloha je príliš nepresná (±${Math.round(accuracy)} m). Skúste to vonku alebo pri okne.`;
  }
  const dist = distanceMeters(userLat, userLng, venue.lat, venue.lng);
  if (dist > radius) return `GPS mimo dosahu (${Math.round(dist)} m). Musíte byť priamo v podniku (< ${radius} m).`;
  return null;
}

function hashPin(salt: string, pin: string) {
  return crypto.createHash('sha256').update(salt + pin).digest('hex');
}

function requireAdmin(req: express.Request, res: express.Response): boolean {
  const token = process.env.ADMIN_TOKEN;
  const given = String(req.header('authorization') || '').replace(/^Bearer /, '');
  if (!token || given.length !== token.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token))) {
    res.status(401).json({ success: false, error: 'Neautorizované.' });
    return false;
  }
  return true;
}

const AI_TIMEOUT_MS = 15_000;
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`AI timeout ${ms} ms`)), ms).unref?.())]);
}

async function checkFoodPhoto(imageBase64: string): Promise<{ ok: boolean; note: string }> {
  if (!ai) return { ok: true, note: 'AI kontrola fotky nie je nakonfigurovaná.' };
  const clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const prompt = `Si prísny Anti-Fraud AI kontrolór pre gastro aplikáciu Snackpot.
Analyzuj túto fotku a odpovedz výhradne vo formáte JSON:
{"isRealFood": boolean, "isScreenPhoto": boolean, "reason": "krátky dôvod po slovensky"}
Pravidlá:
- isRealFood = true len ak je na fotke skutočné naservírované jedlo alebo nápoj.
- isScreenPhoto = true ak ide o fotku obrazovky monitora/mobilu, prázdny tanier alebo suroviny.`;
  let text: string;
  try {
    const response = await withTimeout(ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: clean, mimeType: 'image/jpeg' } }] }]
    }), AI_TIMEOUT_MS);
    text = response.text || '';
  } catch (e) {
    // Výpadok AI (kredit, limit, sieť) nesmie zablokovať cashback – bloček, poloha a
    // ochrana pred opakovaním sa kontrolujú ďalej. Do logu, aby sme o výpadku vedeli.
    console.error('AI kontrola fotky nedostupná:', (e as Error).message?.slice(0, 200));
    return { ok: true, note: '' };
  }
  const json = text.match(/\{[\s\S]*\}/);
  if (!json) return { ok: false, note: 'AI nevedela fotku vyhodnotiť, skúste ju odfotiť znova.' };
  let parsed: { isRealFood?: boolean; isScreenPhoto?: boolean; reason?: string };
  try { parsed = JSON.parse(json[0]); } catch { return { ok: false, note: 'AI nevedela fotku vyhodnotiť, skúste ju odfotiť znova.' }; }
  if (!parsed.isRealFood || parsed.isScreenPhoto) return { ok: false, note: parsed.reason || 'Fotka neprešla AI kontrolou.' };
  return { ok: true, note: 'Fotka jedla overená AI.' };
}

// --- API pre používateľov ------------------------------------------------------

app.get('/api/health', (_req, res) =>
  res.json({ status: 'ok', version: process.env.APP_VERSION || 'dev', revision: process.env.K_REVISION || null })
);

const partners = () => VENUES.filter((v) => v.isPartner);
const todaysJackpot = (now = new Date()) => jackpotVenueId(partners(), localTime(now).dateKey);

/** Odmena pre návštevu – percentá berie server z dát podniku, nikdy od klienta. */
function rewardFor(amount: number, venue: (typeof VENUES)[number], isNewGuest: boolean, now = new Date()) {
  return computeReward({
    amount, venue, isNewGuest, now,
    override: store.happyHourOverride(venue.id),
    jackpotVenueId: todaysJackpot(now)
  });
}

// Zoznam podnikov s aktuálnym stavom (happy hour, jackpot)
app.get('/api/venues', (_req, res) => {
  const now = new Date();
  const t = localTime(now);
  const jackpot = todaysJackpot(now);
  res.json({
    venues: VENUES.map((v) => ({
      id: v.id, name: v.name, category: v.category, isPartner: v.isPartner, lat: v.lat, lng: v.lng,
      cashbackPercent: v.cashbackPercent, newGuestPercent: v.newGuestPercent, maxCashback: v.maxCashback,
      happyHours: v.happyHours ?? [],
      happyHourNow: v.isPartner ? activeHappyHour(v, t, store.happyHourOverride(v.id)) : null,
      jackpot: v.id === jackpot
    }))
  });
});

app.get('/api/me', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const u = store.user(uid);
  const streak = store.streak(uid);
  res.json({
    success: true,
    wallet: u.wallet, pending: u.pending, xp: u.xp,
    pendingCount: store.pendingVisits().filter((v) => v.userId === uid).length,
    referralCode: u.referralCode,
    hasReferrer: Boolean(u.referredBy),
    streakWeeks: streak.weeks,
    streakThisWeek: streak.thisWeek,
    streakFreezeAvailable: streak.freezeAvailable,
    streakCovered: streak.covered,
    venuesVisited: u.venuesVisited.length,
    bonusRules: BONUS
  });
});

app.get('/api/me/month', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  res.json({ success: true, ...store.monthSummary(uid) });
});

app.get('/api/me/history', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const name = (id: string | null) => (id ? VENUES.find((v) => v.id === id)?.name ?? id : null);
  res.json({ success: true, items: store.history(uid).map((h) => ({ ...h, venueName: name(h.venueId) })) });
});

app.post('/api/referral', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const err = store.applyReferral(uid, String(req.body?.code || ''));
  if (err) return res.status(400).json({ success: false, error: err });
  res.json({ success: true });
});

// 1. Overenie návštevy: GPS + fiškálny bloček (+ AI kontrola fotky jedla)
app.post('/api/verify-visit', async (req, res) => {
  try {
    const uid = userId(req);
    if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });

    const venue = venueById(req.body?.venueId);
    if (!venue) return res.status(404).json({ success: false, error: 'Neznámy partnerský podnik.' });

    const gpsError = checkGps(req.body, venue, VISIT_RADIUS_M);
    if (gpsError) return res.status(403).json({ success: false, error: gpsError });

    const qrPayload = String(req.body?.qrPayload || '').trim();
    if (!qrPayload) return res.status(400).json({ success: false, error: 'Chýba QR kód z pokladničného bločku.' });

    // jeden bloček = pokladnica + číslo dokladu (nie celý text QR, inak by stačilo zmeniť podpis)
    const receiptHash = crypto.createHash('sha256').update(parseReceipt(qrPayload)?.uniqueKey ?? qrPayload).digest('hex');
    if (store.isReceiptUsed(receiptHash)) {
      return res.status(409).json({ success: false, error: 'Tento pokladničný doklad už bol použitý.' });
    }

    const dayAgo = Date.now() - 24 * 36e5;
    const recent = store.visitsSince(uid, dayAgo);
    if (recent.length >= MAX_VISITS_PER_DAY) {
      return res.status(429).json({ success: false, error: `Maximálne ${MAX_VISITS_PER_DAY} návštevy za 24 hodín.` });
    }
    if (recent.some((v) => v.venueId === venue.id)) {
      return res.status(429).json({ success: false, error: 'V tomto podniku ste dnes cashback už získali.' });
    }

    if (!req.body?.imageBase64) return res.status(400).json({ success: false, error: 'Chýba fotka jedla.' });
    const photo = await checkFoodPhoto(String(req.body.imageBase64));
    if (!photo.ok) return res.status(422).json({ success: false, error: photo.note, code: 'photo_rejected' });

    const check = await verifyReceipt(qrPayload, venue);
    const now = new Date();
    const isNewGuest = store.isNewGuest(uid, venue.id);
    const amount = check.parsed?.amount;
    // Bez sumy (napr. e-Kasa ešte neoverená) sa odmena dopočíta až pri overení.
    const r = typeof amount === 'number' ? rewardFor(amount, venue, isNewGuest, now) : null;
    const visit: Visit = {
      id: crypto.randomUUID(),
      userId: uid,
      venueId: venue.id,
      receiptHash,
      amount,
      reward: r?.reward ?? 0,
      venueCost: r?.venueCost ?? 0,
      snackpotCost: r?.snackpotCost ?? 0,
      isNewGuest,
      happyHour: r?.happyHour ?? false,
      jackpot: r?.jackpot ?? false,
      status: check.status,
      reason: check.reason,
      createdAt: now.toISOString()
    };
    const bonuses = store.recordVisit(visit, now);
    const u = store.user(uid);

    if (check.status === 'rejected') {
      return res.status(422).json({ success: false, error: check.reason });
    }
    return res.json({
      success: true,
      status: check.status,
      amount,
      percent: r?.percent ?? null,
      isNewGuest,
      happyHour: visit.happyHour,
      jackpot: visit.jackpot,
      credited: check.status === 'verified' ? visit.reward : 0,
      pendingAmount: check.status === 'pending' ? visit.reward : 0,
      bonuses: bonuses.filter((b) => b.userId === uid).map((b) => ({ type: b.type, amount: b.amount, note: b.note })),
      xpEarned: check.status === 'verified' ? 150 : 0,
      streak: check.status === 'verified'
        ? { weeks: store.streak(uid, now).weeks, milestone: bonuses.some((b) => b.userId === uid && b.type === 'streak'), freezeUsed: Boolean(visit.streakFreeze) }
        : null,
      wallet: u.wallet,
      pending: u.pending,
      xp: u.xp,
      message: `${check.reason} ${photo.note}`.trim()
    });
  } catch (err) {
    console.error('Verify error:', err);
    return res.status(500).json({ success: false, error: 'Chyba servera pri verifikácii.' });
  }
});

// Skutočné podniky v okolí (OpenStreetMap) – na mapu ako „zatiaľ nie partner“
app.get('/api/nearby', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || Number.isNaN(lat) || Number.isNaN(lng)) {
    return res.status(400).json({ success: false, error: 'Chýba poloha.' });
  }
  try {
    res.json({ success: true, venues: await fetchNearby(lat, lng) });
  } catch (err) {
    console.error('Nearby:', (err as Error).message);
    res.json({ success: true, venues: [], note: 'Podniky v okolí sa nepodarilo načítať.' });
  }
});

// 2. Tip na nový podnik (odmena až po schválení adminom)
app.post('/api/venue-tip', (req, res) => {
  const uid = userId(req);
  const osmId = String(req.body?.osmId || '').slice(0, 40);
  const text = (String(req.body?.text || '').trim() + (osmId ? ` [${osmId}]` : '')).slice(0, 240);
  if (!uid || !text) return res.status(400).json({ success: false, error: 'Chýba názov podniku.' });
  store.addTip(uid, text);
  res.json({ success: true });
});

// 3. B2B dochádzka personálu (Stempel): PIN musí patriť zamestnancovi daného podniku
app.post('/api/stempel', (req, res) => {
  const { pin, action } = req.body ?? {};
  const venue = venueById(req.body?.venueId);
  if (!venue) return res.status(404).json({ success: false, error: 'Neznámy podnik.' });
  if (!/^\d{4}$/.test(String(pin || ''))) {
    return res.status(400).json({ success: false, error: 'Zadajte platný 4-miestny osobný PIN.' });
  }
  const gpsError = checkGps(req.body, venue, STEMPEL_RADIUS_M);
  if (gpsError) return res.status(403).json({ success: false, error: gpsError });

  const employee = store.staffFor(venue.id).find((s) => hashPin(s.salt, String(pin)) === s.pinHash);
  if (!employee) return res.status(403).json({ success: false, error: 'Neplatný PIN pre tento podnik.' });

  const entry = {
    id: crypto.randomUUID(),
    venueId: venue.id,
    employeeName: employee.name,
    action: action === 'GEHT' ? ('GEHT' as const) : ('KOMMEN' as const),
    timestamp: new Date().toISOString(),
    gpsVerified: true
  };
  store.addStempel(entry);
  return res.json({ success: true, entry, logs: store.stempelLogs(venue.id) });
});

app.get('/api/stempel/logs', (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json({ logs: store.stempelLogs(String(req.query.venueId || '')) });
});

// --- Admin API (Authorization: Bearer $ADMIN_TOKEN) ------------------------------

app.get('/api/admin/pending', (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json({ visits: store.pendingVisits() });
});

app.post('/api/admin/pending/:id', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const amount = req.body?.amount === undefined ? undefined : Number(req.body.amount);
  if (amount !== undefined && !(amount > 0)) return res.status(400).json({ success: false, error: 'Neplatná suma.' });
  const v = store.resolvePending(
    req.params.id,
    Boolean(req.body?.approve),
    String(req.body?.note || ''),
    (amt, visit) => rewardFor(amt, venueById(visit.venueId)!, visit.isNewGuest, new Date(visit.createdAt)),
    amount
  );
  if (!v) return res.status(404).json({ success: false, error: 'Návšteva nečaká na overenie.' });
  res.json({ success: true, visit: v });
});

app.post('/api/admin/staff', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { venueId, name, pin } = req.body ?? {};
  if (!venueById(venueId) || !name || !/^\d{4}$/.test(String(pin))) {
    return res.status(400).json({ success: false, error: 'Treba venueId, name a 4-miestny pin.' });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  store.addStaff({ venueId, name: String(name), salt, pinHash: hashPin(salt, String(pin)) });
  res.json({ success: true });
});

// --- Podnik (Authorization: Bearer <token podniku>) ---------------------------------

function requireManager(req: express.Request, res: express.Response) {
  const venue = shopById(req.params.id);
  const token = String(req.header('authorization') || '').replace(/^Bearer /, '');
  if (!venue || !token || !store.isManager(venue.id, token)) {
    res.status(401).json({ success: false, error: 'Neplatný prístupový kód podniku.' });
    return null;
  }
  return venue;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Dashboard: čo Snackpot priniesol podniku
app.get('/api/venue/:id/stats', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
  res.json({
    success: true,
    venue: { id: venue.id, name: venue.name, cashbackPercent: venue.cashbackPercent, newGuestPercent: venue.newGuestPercent, maxCashback: venue.maxCashback },
    happyHourToday: store.happyHourOverride(venue.id),
    trial: store.trialInfo(venue.id),
    commissionRate: commissionRate(),
    stats: store.venueStats(venue.id, days)
  });
});

// Happy hour jedným klikom – platí len dnes
app.post('/api/venue/:id/happy-hour', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  if (req.body?.cancel) {
    store.setHappyHourOverride(venue.id, null);
    return res.json({ success: true, happyHourToday: null });
  }
  const { from, to } = req.body ?? {};
  const multiplier = Number(req.body?.multiplier);
  if (!HHMM.test(String(from)) || !HHMM.test(String(to)) || String(from) >= String(to)) {
    return res.status(400).json({ success: false, error: 'Zadajte čas od–do (HH:MM).' });
  }
  if (!(multiplier >= 1.1 && multiplier <= 3)) {
    return res.status(400).json({ success: false, error: 'Násobok musí byť 1,1 až 3.' });
  }
  const o = { dateKey: localTime(new Date()).dateKey, from: String(from), to: String(to), multiplier };
  store.setHappyHourOverride(venue.id, o);
  res.json({ success: true, happyHourToday: o });
});

app.post('/api/admin/venue-token', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const venue = shopById(req.body?.venueId);
  if (!venue) return res.status(404).json({ success: false, error: 'Neznámy podnik.' });
  res.json({ success: true, venueId: venue.id, token: store.createManagerToken(venue.id) });
});

// --- Samoobslužná registrácia prevádzky (/partner) ------------------------------------

const registerLimit = rateLimiter(5, 60 * 60_000);
const importLimit = rateLimiter(10, 60 * 60_000);

app.get('/api/partner/config', (_req, res) => res.json({ success: true, menuImport: Boolean(ai), commissionRate: commissionRate(), trialMonths: TRIAL_MONTHS }));

app.post('/api/partner/register', (req, res) => {
  if (!registerLimit(req.ip || 'x')) return res.status(429).json({ success: false, error: 'Príliš veľa pokusov. Skúste to o hodinu.' });
  const v = validateRegistration(req.body ?? {});
  if ('error' in v) return res.status(400).json({ success: false, error: v.error });
  store.registerVenue(v);
  // 3 mesiace bez provízie od registrácie; report pred koncom ide na e-mail podniku
  store.setVenueAccount({ venueId: v.id, trialStart: v.createdAt, contactName: '', contactEmail: v.email, lang: v.lang === 'de' || v.lang === 'en' ? v.lang : v.lang === 'sk' ? 'sk' : 'de' });
  const token = store.createManagerToken(v.id);
  console.log(`[partner] nová prevádzka ${v.id} (${v.country ?? '?'})`);
  res.json({ success: true, venue: { id: v.id, name: v.name }, token });
});

/** Overenie prístupového kódu + základné údaje pre portál podniku */
app.get('/api/venue/:id/info', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const reg = store.registeredVenue(venue.id);
  res.json({ success: true, venue: { id: venue.id, name: venue.name, cashback: venue.isPartner || reg?.status === 'partner' }, tables: store.tables(venue.id).length, items: store.menu(venue.id).length, trial: store.trialInfo(venue.id), commissionRate: commissionRate() });
});

/** Návrh menu z PDF alebo fotky jedálneho lístka (Gemini). Nič neukladá – podnik návrh skontroluje. */
app.post('/api/venue/:id/menu/import', async (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  if (!ai) return res.status(503).json({ success: false, error: 'Načítanie menu zo súboru nie je zapnuté.' });
  const mimeType = String(req.body?.mimeType || '');
  const data = String(req.body?.data || '').replace(/^data:[^;]+;base64,/, '');
  if (!MENU_IMPORT_TYPES.includes(mimeType)) return res.status(400).json({ success: false, error: 'Nepodporovaný súbor. Nahrajte PDF alebo fotku (JPG, PNG).' });
  if (!data || data.length * 0.75 > MENU_IMPORT_MAX_BYTES) return res.status(400).json({ success: false, error: 'Súbor je príliš veľký (max. 7 MB).' });
  if (!importLimit(venue.id)) return res.status(429).json({ success: false, error: 'Príliš veľa pokusov. Skúste to o hodinu.' });
  try {
    const response = await withTimeout(ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: MENU_IMPORT_PROMPT }, { inlineData: { data, mimeType } }] }],
      config: { responseMimeType: 'application/json' }
    }), 60_000);
    const items = parseMenuDraft(response.text || '', venue.id);
    if (!items.length) return res.status(422).json({ success: false, error: 'V súbore sme nenašli položky s cenou.' });
    res.json({ success: true, items });
  } catch (e) {
    console.error('menu import', e);
    res.status(502).json({ success: false, error: 'Súbor sa nepodarilo prečítať. Skúste ho znova alebo zadajte menu ručne.' });
  }
});

/** Uloženie skontrolovaného návrhu menu naraz */
app.post('/api/venue/:id/menu/bulk', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const raw = Array.isArray(req.body?.items) ? req.body.items.slice(0, 300) : [];
  const items = [];
  for (const r of raw) {
    const it = validateMenuItem(r ?? {}, venue.id);
    if ('error' in it) return res.status(400).json({ success: false, error: it.error });
    items.push(it);
  }
  if (!items.length) return res.status(400).json({ success: false, error: 'Košík je prázdny.' });
  res.json({ success: true, items: store.addMenuItems(venue.id, items, Boolean(req.body?.replace)) });
});

// --- Príkazy pre menu a otázky tímu Snackpot -------------------------------------------

const commandLimit = rateLimiter(60, 60 * 60_000);
const feedbackLimit = rateLimiter(10, 60 * 60_000);

/** Návrh zmien menu z vety. Nič neukladá – vráti náhľad na potvrdenie. */
app.post('/api/venue/:id/command', async (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  if (!ai) return res.status(503).json({ success: false, error: 'Príkazy pre menu nie sú zapnuté.' });
  const text = String(req.body?.text ?? '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ success: false, error: 'Chýba text.' });
  if (!commandLimit(venue.id)) return res.status(429).json({ success: false, error: 'Príliš veľa pokusov. Skúste to o hodinu.' });
  try {
    const menu = store.menu(venue.id);
    const response = await withTimeout(ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: commandPrompt(text, menu) }] }],
      config: { responseMimeType: 'application/json' }
    }), AI_TIMEOUT_MS);
    const r = parseCommandReply(response.text || '');
    res.json({ success: true, changes: planActions(r.actions, menu, venue.id), reply: r.reply, notMenu: r.notMenu });
  } catch (e) {
    console.error('command', (e as Error).message?.slice(0, 200));
    res.status(502).json({ success: false, error: 'Asistent je dočasne nedostupný. Skúste to neskôr alebo upravte menu ručne.' });
  }
});

/** Potvrdené zmeny: server ich znova overí voči aktuálnemu menu a až potom uloží. */
app.post('/api/venue/:id/command/apply', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const raw = Array.isArray(req.body?.actions) ? req.body.actions : [];
  const plan = planActions(raw, store.menu(venue.id), venue.id);
  if (!plan.length || plan.length !== raw.length) {
    return res.status(409).json({ success: false, error: 'Menu sa medzitým zmenilo. Zadajte príkaz znova.' });
  }
  for (const { action: a } of plan) {
    if (a.type === 'delete') store.deleteMenuItem(venue.id, a.id);
    else {
      const { type: _t, ...patch } = a;
      const existing = a.type === 'update' ? store.menu(venue.id).find((m) => m.id === a.id) : undefined;
      const item = validateMenuItem(patch, venue.id, existing);
      if (!('error' in item)) store.upsertMenuItem(item);
    }
  }
  res.json({ success: true, items: store.menu(venue.id), applied: plan.length });
});

/** Otázka, nápad alebo chýbajúca funkcia – uloží sa a pošle e-mailom tímu Snackpot */
app.post('/api/venue/:id/feedback', async (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const text = String(req.body?.text ?? '').trim().slice(0, 2000);
  if (text.length < 3) return res.status(400).json({ success: false, error: 'Chýba text.' });
  if (!feedbackLimit(venue.id)) return res.status(429).json({ success: false, error: 'Príliš veľa pokusov. Skúste to o hodinu.' });
  const f = store.addFeedback({ id: crypto.randomUUID(), venueId: venue.id, venueName: venue.name, text, createdAt: new Date().toISOString(), emailed: false });
  const to = process.env.FEEDBACK_EMAIL || process.env.LEGAL_EMAIL;
  const mailer = smtpMailer();
  if (to && mailer) {
    try {
      const reply = store.registeredVenue(venue.id)?.email;
      const body = `${text}\n\n— ${venue.name} (${venue.id})${reply ? `\nOdpovedať: ${reply}` : ''}`;
      const esc = body.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
      await mailer.send({ to, subject: `Snackpot – otázka od podniku ${venue.name}`, text: body, html: `<p style="white-space:pre-wrap">${esc}</p>`, ...(reply ? { replyTo: reply } : {}) });
      store.markFeedbackEmailed(f.id);
    } catch (e) {
      console.error('feedback mail', (e as Error).message);
    }
  }
  res.json({ success: true });
});

app.get('/api/venue/:id/feedback', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  res.json({ success: true, items: store.feedback(venue.id).map(({ text, createdAt }) => ({ text, createdAt })) });
});

app.get('/api/admin/feedback', (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json({ success: true, items: store.feedback() });
});

// --- Hra: truhlica, úlohy, ligy, rebríček (len XP, nikdy nebráni objednávke) --------------

app.get('/api/game', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  res.json({ success: true, ...store.game(uid) });
});

app.post('/api/game/chest', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const r = store.openChest(uid);
  if (!r) return res.status(409).json({ success: false, error: 'Truhlicu ste dnes už otvorili.' });
  res.json({ success: true, ...r, game: store.game(uid) });
});

app.post('/api/game/quests/:id/claim', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const r = store.claimQuest(uid, req.params.id);
  if (typeof r === 'string') return res.status(409).json({ success: false, error: r });
  res.json({ success: true, xp: r, game: store.game(uid) });
});

app.get('/api/game/leaderboard', (req, res) => {
  res.json({ success: true, ...store.leaderboard(userId(req)) });
});

app.post('/api/game/rank-visibility', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  store.setHideRank(uid, Boolean(req.body?.hide));
  res.json({ success: true, hideRank: Boolean(req.body?.hide) });
});

// --- Objednávanie zo stola: hostia ---------------------------------------------------

/** Verejné menu podniku (vypredané položky ostávajú, hosť ich vidí sivé ako „nedostupné“) */
app.get('/api/venues/:id/menu', (req, res) => {
  const venue = shopById(req.params.id);
  if (!venue) return res.status(404).json({ success: false, error: 'Neznámy podnik.' });
  const items = store.menu(venue.id);
  res.json({ success: true, venue: { id: venue.id, name: venue.name }, items, ordering: store.tables(venue.id).length > 0, cashback: Boolean(venueById(venue.id)), prepMinutes: store.prepMinutes(venue.id) });
});

/** Overenie QR kódu stola (objednávať sa dá len pri skutočnom stole) */
function checkTable(venueId: string, label: unknown, code: unknown) {
  const t = store.findTable(venueId, String(label ?? ''));
  return t && safeEqual(t.code, String(code ?? '')) ? t : null;
}

app.get('/api/venues/:id/table', (req, res) => {
  const venue = shopById(req.params.id);
  const t = venue && checkTable(venue.id, req.query.table, req.query.t);
  if (!t) return res.status(403).json({ success: false, error: 'Neplatný QR kód stola. Naskenujte kód priamo na stole.' });
  res.json({ success: true, table: t.label });
});

app.post('/api/orders', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const venue = shopById(req.body?.venueId);
  if (!venue) return res.status(404).json({ success: false, error: 'Neznámy podnik.' });
  const table = checkTable(venue.id, req.body?.table, req.body?.t);
  if (!table) return res.status(403).json({ success: false, error: 'Neplatný QR kód stola. Naskenujte kód priamo na stole.' });
  if (store.openOrdersOfUser(uid).length >= MAX_OPEN_ORDERS_PER_USER) {
    return res.status(429).json({ success: false, error: 'Máte už rozpracované objednávky. Počkajte, kým ich obsluha vybaví.' });
  }
  const built = buildLines(req.body ?? {}, store.menu(venue.id));
  if ('error' in built) return res.status(400).json({ success: false, error: built.error });
  const now = new Date().toISOString();
  const order = store.addOrder({
    id: crypto.randomUUID(), venueId: venue.id, table: table.label, userId: uid,
    lines: built.lines, note: built.note, total: built.total, status: 'new', createdAt: now, updatedAt: now
  });
  const social = store.awardSocial(venue.id, table.label);
  res.json({ success: true, order, socialXp: social.includes(uid) ? XP.social : 0, socialGuests: social.length });
});

/** Moje objednávky za posledných 24 h (stav sa sleduje opakovaným dopytom) */
app.get('/api/orders/mine', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  res.json({ success: true, orders: store.ordersOfUser(uid) });
});

app.post('/api/orders/:id/cancel', (req, res) => {
  const uid = userId(req);
  const o = store.order(req.params.id);
  if (!o || o.userId !== uid) return res.status(404).json({ success: false, error: 'Objednávka neexistuje.' });
  if (o.status !== 'new') return res.status(409).json({ success: false, error: 'Obsluha už objednávku prijala – zrušte ju, prosím, u čašníka.' });
  res.json({ success: true, order: store.setOrderStatus(o.id, 'cancelled') });
});

// --- Privolanie obsluhy zo stola -----------------------------------------------------

const tableCalls = new TableCalls();
const callLimit = rateLimiter(10, 60 * 60_000);

/** Hosť pri stole: „Zavolať obsluhu“ alebo „Chcem platiť“ */
app.post('/api/venues/:id/calls', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const venue = shopById(req.params.id);
  if (!venue) return res.status(404).json({ success: false, error: 'Neznámy podnik.' });
  const table = checkTable(venue.id, req.body?.table, req.body?.t);
  if (!table) return res.status(403).json({ success: false, error: 'Neplatný QR kód stola. Naskenujte kód priamo na stole.' });
  const kind = String(req.body?.kind) as CallKind;
  if (!CALL_KINDS.includes(kind)) return res.status(400).json({ success: false, error: 'Neznáma požiadavka.' });
  if (!callLimit(uid)) return res.status(429).json({ success: false, error: 'Obsluhu ste už volali viackrát. Počkajte, prosím, chvíľu.' });
  const r = tableCalls.add(venue.id, table.label, kind, uid);
  if (!r) return res.status(429).json({ success: false, error: 'Obsluha má práve veľa požiadaviek. Skúste to o chvíľu.' });
  res.json({ success: true, call: publicCall(r.call), calls: tableCalls.forTable(venue.id, table.label).map(publicCall) });
});

/** Stav výziev pri stole (hosť vidí, či ich obsluha vybavila) */
app.get('/api/venues/:id/calls', (req, res) => {
  const venue = shopById(req.params.id);
  const table = venue && checkTable(venue.id, req.query.table, req.query.t);
  if (!venue || !table) return res.status(403).json({ success: false, error: 'Neplatný QR kód stola. Naskenujte kód priamo na stole.' });
  res.json({ success: true, calls: tableCalls.forTable(venue.id, table.label).map(publicCall) });
});

// --- Objednávanie zo stola: podnik -------------------------------------------------

app.get('/api/venue/:id/orders', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  res.json({ success: true, orders: store.venueOrders(venue.id), calls: tableCalls.open(venue.id).map(publicCall) });
});

app.post('/api/venue/:id/calls/:cid/done', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const c = tableCalls.done(venue.id, req.params.cid);
  if (!c) return res.status(404).json({ success: false, error: 'Požiadavka už neexistuje.' });
  res.json({ success: true, call: publicCall(c), calls: tableCalls.open(venue.id).map(publicCall) });
});

app.post('/api/venue/:id/orders/:oid', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const o = store.order(req.params.oid);
  const to = String(req.body?.status) as OrderStatus;
  if (!o || o.venueId !== venue.id) return res.status(404).json({ success: false, error: 'Objednávka neexistuje.' });
  if (!canTransition(o.status, to)) return res.status(409).json({ success: false, error: 'Tento krok už nie je možný.' });
  res.json({ success: true, order: store.setOrderStatus(o.id, to) });
});

app.get('/api/venue/:id/menu', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  res.json({ success: true, items: store.menu(venue.id), cashback: Boolean(venueById(venue.id)), prepMinutes: store.prepMinutes(venue.id) });
});

/** Bežný čas prípravy, ktorý hosť uvidí pri objednávke (null = nezobrazovať) */
app.post('/api/venue/:id/prep-time', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const raw = req.body?.minutes;
  if (raw === null || raw === '' || raw === undefined) {
    store.setPrepMinutes(venue.id, null);
    return res.json({ success: true, prepMinutes: null });
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 120) return res.status(400).json({ success: false, error: 'Čas prípravy musí byť 1 až 120 minút.' });
  store.setPrepMinutes(venue.id, n);
  res.json({ success: true, prepMinutes: n });
});

app.post('/api/venue/:id/menu', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const existing = req.body?.id ? store.menu(venue.id).find((m) => m.id === req.body.id) : undefined;
  if (req.body?.id && !existing) return res.status(404).json({ success: false, error: 'Položka neexistuje.' });
  const item = validateMenuItem(req.body ?? {}, venue.id, existing);
  if ('error' in item) return res.status(400).json({ success: false, error: item.error });
  res.json({ success: true, item: store.upsertMenuItem(item) });
});

app.delete('/api/venue/:id/menu/:itemId', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  if (!store.deleteMenuItem(venue.id, req.params.itemId)) return res.status(404).json({ success: false, error: 'Položka neexistuje.' });
  res.json({ success: true });
});

app.get('/api/venue/:id/tables', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  res.json({ success: true, tables: store.tables(venue.id) });
});

/** Stoly: zoznam názvov ("1".."12", "Terasa 1", "Izba 12"); existujúce si nechajú QR kód */
app.post('/api/venue/:id/tables', (req, res) => {
  const venue = requireManager(req, res);
  if (!venue) return;
  const labels: string[] = Array.isArray(req.body?.labels)
    ? [...new Set<string>(req.body.labels.map((l: unknown) => String(l).trim().slice(0, 30)).filter(Boolean))]
    : [];
  if (labels.length === 0 || labels.length > 200) return res.status(400).json({ success: false, error: 'Zadajte 1 až 200 stolov.' });
  res.json({ success: true, tables: store.setTables(venue.id, labels) });
});

// --- Admin: účty podnikov, skúšobná doba, reporty --------------------------------

// Zmluva s podnikom: začiatok 3-mesačnej skúšobnej doby, kontakt pre report
app.post('/api/admin/venue-account', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { venueId, trialStart, contactName = '', contactEmail, lang = 'de' } = req.body ?? {};
  if (!shopById(venueId)) return res.status(404).json({ success: false, error: 'Neznámy podnik.' });
  if (!['sk', 'de', 'en'].includes(lang)) return res.status(400).json({ success: false, error: 'Jazyk sk / de / en.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(contactEmail || ''))) {
    return res.status(400).json({ success: false, error: 'Neplatný e-mail podniku.' });
  }
  const start = trialStart ? new Date(trialStart) : new Date();
  if (Number.isNaN(start.getTime())) return res.status(400).json({ success: false, error: 'Neplatný dátum.' });
  store.setVenueAccount({
    venueId, trialStart: start.toISOString(),
    contactName: String(contactName), contactEmail: String(contactEmail), lang: lang as ReportLang
  });
  res.json({ success: true, trialMonths: TRIAL_MONTHS, trial: store.trialInfo(venueId) });
});

app.get('/api/admin/outbox', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const status = req.query.status as Parameters<typeof store.outbox>[0];
  res.json({ autoSend: autoSendEnabled(), smtp: Boolean(process.env.SMTP_URL), messages: store.outbox(status) });
});

// Náhľad reportu v prehliadači
app.get('/api/admin/outbox/:id/preview', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const m = store.message(req.params.id);
  if (!m) return res.status(404).send('Nenájdené');
  res.type('html').send(m.html);
});

// Ručné odoslanie (aj pre reporty v stave 'review' po posúdení človekom)
app.post('/api/admin/outbox/:id/send', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const m = store.message(req.params.id);
  if (!m || m.status === 'sent') return res.status(404).json({ success: false, error: 'Správa neexistuje alebo už bola odoslaná.' });
  try {
    res.json({ success: true, message: await sendMessage(store, m, smtpMailer()) });
  } catch (err) {
    res.status(502).json({ success: false, error: (err as Error).message });
  }
});

app.post('/api/admin/run-trial-jobs', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json({ success: true, created: await runTrialJobs(store) });
});

// Impressum a Datenschutz: údaje prevádzkovateľa sa dosadia z nastavení (LEGAL_*),
// aby osobné údaje neboli vo verejnom repozitári. Kým chýbajú, stránka to viditeľne povie.
const LEGAL_KEYS = ['LEGAL_NAME', 'LEGAL_FORM', 'LEGAL_ADDRESS', 'LEGAL_EMAIL', 'LEGAL_PHONE', 'LEGAL_UID', 'LEGAL_REGISTER',
  'LEGAL_AUTHORITY', 'LEGAL_CHAMBER', 'HOSTING_REGION', 'MAIL_PROVIDER'] as const;
const escHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
function renderLegal(file: string) {
  let html = fs.readFileSync(file, 'utf8');
  const missing = LEGAL_KEYS.filter((k) => !process.env[k]);
  for (const k of LEGAL_KEYS) html = html.split(`{{${k}}}`).join(escHtml(process.env[k] || '[wird ergänzt]'));
  const notice = ['LEGAL_NAME', 'LEGAL_ADDRESS', 'LEGAL_EMAIL'].some((k) => missing.includes(k as (typeof LEGAL_KEYS)[number]))
    ? '<p class="notice">Die Angaben zum Betreiber werden derzeit ergänzt. · Údaje o prevádzkovateľovi doplňujeme.</p>'
    : '';
  return html.split('{{LEGAL_NOTICE}}').join(notice);
}

// Frontend: marketingový web na /, aplikácia (PWA) na /app/
const WEB_DIR = process.env.WEB_DIR || path.join(ROOT, '..', 'web');
app.use('/api', (_req, res) => res.status(404).json({ success: false, error: 'Neznámy endpoint.' }));
app.use('/app', express.static(path.join(ROOT, 'dist'), {
  index: 'index.html',
  maxAge: '1h',
  // service worker a manifest sa nesmú dlho cachovať, inak by sa nové verzie nedostali k ľuďom
  setHeaders: (res, file) => {
    if (/(sw\.js|manifest\.webmanifest|index\.html)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
  }
}));
// Staré odkazy na appku (napr. QR stojany ?venue=…) presmerovať do /app/
app.get(['/partner', '/partner/'], (_req, res) => res.redirect(302, '/app/?partner'));
app.get('/', (req, res, next) => (req.query.venue ? res.redirect(302, '/app/' + req.url.slice(1)) : next()));
for (const [route, file] of [['impressum', 'impressum.html'], ['datenschutz', 'datenschutz.html']]) {
  app.get([`/${route}`, `/${file}`], (_req, res) => {
    try {
      res.type('html').send(renderLegal(path.join(WEB_DIR, file)));
    } catch {
      res.status(404).send('Not found');
    }
  });
}
app.use('/', express.static(WEB_DIR, { maxAge: '10m' }));

const PORT = Number(process.env.PORT || 3000);
if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(PORT, () => console.log(`Snackpot Server running on http://localhost:${PORT}`));
  // nečinné spojenia držať dlhšie ako klient / load balancer, inak pri nápore padajú na ECONNRESET
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  // Cloud Run pošle pred vypnutím SIGTERM – dopísať databázu a až potom skončiť
  const shutdown = (sig: string) => {
    console.log(`${sig}: ukladám dáta a končím`);
    server.close();
    store.close().catch((e) => console.error('Uloženie pri vypnutí zlyhalo:', e)).finally(() => process.exit(0));
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('exit', () => store.flushSyncOnExit());
  // Reporty na konci skúšobnej doby – pri štarte a potom každých 6 hodín
  const tick = () => runTrialJobs(store).catch((err) => console.error('Trial jobs:', err));
  tick();
  setInterval(tick, 6 * 36e5);
}

export { store };

export { app };
