import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { VENUES, distanceMeters } from './src/data';
import { verifyReceipt } from './server/receipts';
import { Store } from './server/store';

// Funguje v dev (tsx, ESM) aj v produkcii (esbuild CJS bundle).
const ROOT = process.env.APP_ROOT || process.cwd();

const app = express();
app.use(express.json({ limit: '10mb' }));

const store = new Store(process.env.DATA_FILE || path.join(ROOT, 'data', 'db.json'));
const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

const VISIT_RADIUS_M = 150;
const STEMPEL_RADIUS_M = 80;
const MAX_GPS_ACCURACY_M = 100; // horšia presnosť = nedôveryhodná poloha
const MAX_VISITS_PER_DAY = 3;

// --- pomocné ------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Anonymné ID zariadenia (pred spustením nahradiť Firebase Auth). */
function userId(req: express.Request): string | null {
  const id = String(req.header('x-user-id') || '');
  return UUID.test(id) ? id.toLowerCase() : null;
}

function venueById(id: unknown) {
  return VENUES.find((v) => v.id === id && v.isPartner);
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

async function checkFoodPhoto(imageBase64: string): Promise<{ ok: boolean; note: string }> {
  if (!ai) return { ok: true, note: 'AI kontrola fotky nie je nakonfigurovaná.' };
  const clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const prompt = `Si prísny Anti-Fraud AI kontrolór pre gastro aplikáciu Snackpot.
Analyzuj túto fotku a odpovedz výhradne vo formáte JSON:
{"isRealFood": boolean, "isScreenPhoto": boolean, "reason": "krátky dôvod po slovensky"}
Pravidlá:
- isRealFood = true len ak je na fotke skutočné naservírované jedlo alebo nápoj.
- isScreenPhoto = true ak ide o fotku obrazovky monitora/mobilu, prázdny tanier alebo suroviny.`;
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { data: clean, mimeType: 'image/jpeg' } }] }]
  });
  const json = (response.text || '').match(/\{[\s\S]*\}/);
  if (!json) return { ok: false, note: 'AI nevedela fotku vyhodnotiť, skúste ju odfotiť znova.' };
  const parsed = JSON.parse(json[0]);
  if (!parsed.isRealFood || parsed.isScreenPhoto) return { ok: false, note: parsed.reason || 'Fotka neprešla AI kontrolou.' };
  return { ok: true, note: 'Fotka jedla overená AI.' };
}

// --- API pre používateľov ------------------------------------------------------

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/me', (req, res) => {
  const uid = userId(req);
  if (!uid) return res.status(400).json({ success: false, error: 'Chýba ID zariadenia.' });
  const u = store.user(uid);
  res.json({ success: true, wallet: u.wallet, pending: u.pending, xp: u.xp });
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

    const receiptHash = crypto.createHash('sha256').update(qrPayload).digest('hex');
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
    if (!photo.ok) return res.status(422).json({ success: false, error: photo.note });

    const check = await verifyReceipt(qrPayload, venue);
    // Odmenu určuje server podľa podniku – nikdy nie klient.
    const visit = {
      id: crypto.randomUUID(),
      userId: uid,
      venueId: venue.id,
      receiptHash,
      amount: check.parsed?.amount,
      reward: venue.reward,
      status: check.status,
      reason: check.reason,
      createdAt: new Date().toISOString()
    };
    store.recordVisit(visit);
    const u = store.user(uid);

    if (check.status === 'rejected') {
      return res.status(422).json({ success: false, error: check.reason });
    }
    return res.json({
      success: true,
      status: check.status,
      credited: check.status === 'verified' ? venue.reward : 0,
      pendingAmount: check.status === 'pending' ? venue.reward : 0,
      xpEarned: check.status === 'verified' ? 150 : 0,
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

// 2. Tip na nový podnik (odmena až po schválení adminom)
app.post('/api/venue-tip', (req, res) => {
  const uid = userId(req);
  const text = String(req.body?.text || '').trim().slice(0, 200);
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
  const v = store.resolvePending(req.params.id, Boolean(req.body?.approve), String(req.body?.note || ''));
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

// Production build frontendu
app.use(express.static(path.join(ROOT, 'dist')));

const PORT = Number(process.env.PORT || 3000);
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => console.log(`Snackpot Server running on http://localhost:${PORT}`));
}

export { app };
