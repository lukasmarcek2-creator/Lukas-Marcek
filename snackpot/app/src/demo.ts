// UKÁŽKOVÝ REŽIM (VITE_DEMO=1): server je nahradený simuláciou v prehliadači.
// Používa sa len na predvedenie appky bez backendu – nič sa neposiela na server.
import { DEMO_MENUS, VENUES } from './data';
import { errorCode } from '../server/errors';

export const DEMO = import.meta.env.VITE_DEMO === '1';
export const DEMO_VENUE_CODE = 'demo';
export const DEMO_PIN = '1234';

/** Ukážkový bloček RKSV s čerstvým dátumom (pokladňa podniku Demo Wirtshaus) */
export function demoReceipt(): string {
  // RKSV nesie miestny rakúsky čas
  const d = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .format(new Date(Date.now() - 10 * 60e3)).replace(' ', 'T');
  return `_R1-AT1_DEMO-KASSA-1_Beleg-${Math.floor(Math.random() * 1e5)}_${d}_24,50_6,80_0,00_0,00_0,00_U_Z_S_sig${Math.random().toString(36).slice(2)}`;
}

/** Malý obrázok taniera ako ukážková fotka jedla */
export const DEMO_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#3a2a1f"/><circle cx="200" cy="210" r="150" fill="#f4efe7"/><circle cx="200" cy="210" r="112" fill="#fff"/><ellipse cx="200" cy="205" rx="80" ry="34" fill="#c8782f"/><rect x="128" y="190" width="144" height="18" rx="6" fill="#6b3a1e"/><ellipse cx="200" cy="182" rx="82" ry="38" fill="#e9a948"/><circle cx="175" cy="168" r="4" fill="#fff6df"/><circle cx="205" cy="160" r="4" fill="#fff6df"/><circle cx="230" cy="170" r="4" fill="#fff6df"/><path d="M122 212 q78 26 156 0" stroke="#5cb85c" stroke-width="10" fill="none"/></svg>`
  );

const r2 = (n: number) => Math.round(n * 100) / 100;
const JACKPOT = 'demo-1';
const HAPPY: Record<string, { from: string; to: string; multiplier: number }> = {};

function nowMin() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Aby bolo v ukážke vždy niečo „živé“: happy hour v Demo Pivovare beží ešte ~95 minút
HAPPY['demo-3'] = { from: hhmm(Math.max(nowMin() - 30, 0)), to: hhmm(Math.min(nowMin() + 95, 23 * 60 + 59)), multiplier: 2 };

interface State {
  wallet: number; xp: number; streakWeeks: number; visited: string[]; referred: boolean;
  visits: { venueId: string; amount: number; reward: number; isNew: boolean; at: number }[];
  logs: { id: string; employeeName: string; timestamp: string; action: string; venueId: string }[];
}
let st: State = { wallet: 0, xp: 0, streakWeeks: 0, visited: [], referred: false, visits: [], logs: [] };
try {
  const saved = localStorage.getItem('snackpot-demo');
  if (saved) st = { ...st, ...JSON.parse(saved) };
} catch { /* bez úložiska */ }
const save = () => { try { localStorage.setItem('snackpot-demo', JSON.stringify(st)); } catch { /* nič */ } };

function liveVenues() {
  const m = nowMin();
  return VENUES.map((v) => {
    const o = HAPPY[v.id];
    const toM = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    const on = o && m >= toM(o.from) && m < toM(o.to);
    return { ...v, happyHours: v.happyHours ?? [], happyHourNow: on ? { multiplier: o.multiplier, until: o.to } : null, jackpot: v.id === JACKPOT };
  });
}

/** Ukážkové štatistiky podniku za 30 dní (aby prehľad nebol prázdny) */
function demoStats(venueId: string) {
  const own = st.visits.filter((v) => v.venueId === venueId);
  const byHour = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 6, 14, 11, 4, 7, 9, 6, 10, 12, 8, 4, 1, 0];
  const visits = 98 + own.length;
  const revenue = r2(2390 + own.reduce((a, v) => a + v.amount, 0));
  const cashbackCost = r2(161.4 + own.reduce((a, v) => a + v.reward, 0));
  return { days: 30, visits, newGuests: 41 + own.filter((v) => v.isNew).length, returningGuests: 57 + own.filter((v) => !v.isNew).length,
    uniqueGuests: 63, happyHourVisits: 22, revenue, cashbackCost, fees: 0, costShare: r2((cashbackCost / revenue) * 100), byHour };
}

type Handler = (body: any, headers: Record<string, string>, url: URL) => [number, unknown];

const routes: [RegExp, string, Handler][] = [
  [/^\/api\/venues$/, 'GET', () => [200, { venues: liveVenues() }]],
  [/^\/api\/me$/, 'GET', () => [200, {
    success: true, wallet: st.wallet, pending: 0, xp: st.xp, pendingCount: 0, referralCode: 'SNACK7', hasReferrer: st.referred,
    streakWeeks: st.streakWeeks, streakThisWeek: st.visits.some((v) => Date.now() - v.at < 7 * 864e5), venuesVisited: st.visited.length,
    bonusRules: { referral: 3, streakEveryWeeks: 4, streak: 2, discovery: { 5: 2, 10: 5 }, jackpotMax: 3 }
  }]],
  [/^\/api\/me\/month$/, 'GET', () => [200, {
    success: true, month: new Date().toISOString().slice(0, 7), visits: st.visits.length, venues: st.visited.length,
    cashback: r2(st.visits.reduce((a, v) => a + v.reward, 0)), bonuses: 0, streakWeeks: st.streakWeeks
  }]],
  [/^\/api\/me\/history$/, 'GET', () => [200, { success: true, items: st.visits.slice().reverse().map((v) => ({
    kind: 'visit', at: new Date(v.at).toISOString(), venueName: VENUES.find((x) => x.id === v.venueId)?.name ?? v.venueId,
    amount: v.reward, bill: v.amount, status: 'verified', jackpot: v.venueId === JACKPOT, happyHour: false, note: '' })) }]],
  [/^\/api\/referral$/, 'POST', (b) => {
    if (String(b?.code).toUpperCase() === 'SNACK7') return [400, { success: false, error: 'Vlastný kód sa použiť nedá.' }];
    if (!/^[A-Z2-9]{6}$/.test(String(b?.code))) return [400, { success: false, error: 'Neplatný kód.' }];
    st.referred = true; save();
    return [200, { success: true }];
  }],
  [/^\/api\/venue-tip$/, 'POST', () => [200, { success: true }]],
  [/^\/api\/verify-visit$/, 'POST', (b) => {
    const v = liveVenues().find((x) => x.id === b?.venueId && x.isPartner);
    if (!v) return [404, { success: false, error: 'Neznámy partnerský podnik.' }];
    const qr = String(b?.qrPayload || '');
    const f = qr.split('_');
    if (!qr.startsWith('_R1-AT') && !/O-[0-9A-F]{32}/i.test(qr)) return [422, { success: false, error: 'QR kód nie je pokladničný doklad e-Kasa ani RKSV.' }];
    if (st.visits.some((x) => x.venueId === v.id && Date.now() - x.at < 864e5)) {
      return [429, { success: false, error: 'V tomto podniku ste dnes cashback už získali. (V ukážke skúste iný podnik.)' }];
    }
    const amount = qr.startsWith('_R1-AT') ? r2(f.slice(5, 10).reduce((a, x) => a + Number(x.replace(',', '.')), 0)) : 18.9;
    const isNew = !st.visited.includes(v.id);
    const percent = (isNew ? v.newGuestPercent : v.cashbackPercent) * (v.happyHourNow?.multiplier ?? 1);
    const venueCost = r2(Math.min(amount * percent / 100, v.maxCashback));
    const reward = v.jackpot ? r2(venueCost + Math.min(venueCost, 3)) : venueCost;
    const bonuses: { type: string; amount: number; note: string }[] = [];
    if (st.visits.length === 0) st.streakWeeks = 1;
    if (isNew) {
      st.visited.push(v.id);
      if (st.visited.length === 5) bonuses.push({ type: 'discovery', amount: 2, note: '5 objavených podnikov' });
    }
    if (st.referred && st.visits.length === 0) bonuses.push({ type: 'referral', amount: 3, note: 'Bonus za pozvanie' });
    st.visits.push({ venueId: v.id, amount, reward, isNew, at: Date.now() });
    st.wallet = r2(st.wallet + reward + bonuses.reduce((a, x) => a + x.amount, 0));
    st.xp += 150;
    save();
    return [200, { success: true, status: 'verified', amount, percent: r2(percent), isNewGuest: isNew, happyHour: Boolean(v.happyHourNow),
      jackpot: v.jackpot, credited: reward, pendingAmount: 0, bonuses, xpEarned: 150, wallet: st.wallet, pending: 0, xp: st.xp,
      message: 'Ukážka' }];
  }],
  [/^\/api\/venue\/([\w-]+)\/stats$/, 'GET', (_b, h, url) => {
    if ((h.authorization || '') !== `Bearer ${DEMO_VENUE_CODE}`) return [401, { success: false, error: `Neplatný kód. V ukážke použite „${DEMO_VENUE_CODE}“.` }];
    const id = url.pathname.split('/')[3];
    return [200, { success: true, happyHourToday: HAPPY[id] ? { dateKey: '', ...HAPPY[id] } : null,
      trial: { trialStart: new Date(Date.now() - 40 * 864e5).toISOString(), trialEnd: new Date(Date.now() + 52 * 864e5).toISOString(), inTrial: true },
      commissionRate: 0.05, stats: demoStats(id) }];
  }],
  [/^\/api\/venue\/([\w-]+)\/happy-hour$/, 'POST', (b, h, url) => {
    if ((h.authorization || '') !== `Bearer ${DEMO_VENUE_CODE}`) return [401, { success: false, error: 'Neplatný prístupový kód podniku.' }];
    const id = url.pathname.split('/')[3];
    if (b?.cancel) { delete HAPPY[id]; return [200, { success: true, happyHourToday: null }]; }
    if (!/^\d\d:\d\d$/.test(b?.from) || !/^\d\d:\d\d$/.test(b?.to) || b.from >= b.to) return [400, { success: false, error: 'Zadajte čas od–do (HH:MM).' }];
    HAPPY[id] = { from: b.from, to: b.to, multiplier: Number(b.multiplier) };
    return [200, { success: true, happyHourToday: HAPPY[id] }];
  }],
  [/^\/api\/stempel$/, 'POST', (b) => {
    if (String(b?.pin) !== DEMO_PIN) return [403, { success: false, error: `Neplatný PIN. V ukážke použite ${DEMO_PIN}.` }];
    const entry = { id: String(Date.now()), venueId: b.venueId, employeeName: 'Anna (Demo)', action: b.action === 'GEHT' ? 'GEHT' : 'KOMMEN', timestamp: new Date().toISOString() };
    st.logs.unshift(entry); save();
    return [200, { success: true, entry, logs: st.logs.filter((l) => l.venueId === b.venueId).slice(0, 10) }];
  }]
];

// --- objednávanie zo stola (ukážka: kuchyňa sama posúva stav) ---
const MENUS: Record<string, { id: string; category: string; name: string; description?: string; price: number; emoji?: string; allergens?: string[]; available: boolean; venueId: string; sort: number }[]> =
  Object.fromEntries(Object.entries(DEMO_MENUS).map(([v, list]) => [v, list.map((m, i) => ({ ...m, venueId: v, available: true, sort: i }))]));
const TABLES: Record<string, { label: string; code: string }[]> = Object.fromEntries(Object.keys(DEMO_MENUS).map((v) => [v, ['1', '2', '3', '4', '5', 'Terasa 1'].map((label) => ({ label, code: 'demo' }))]));
type DemoOrder = { id: string; number: number; venueId: string; table: string; userId: string; lines: { itemId: string; name: string; price: number; qty: number }[]; note: string; total: number; status: string; createdAt: string; updatedAt: string };
const ORDERS: DemoOrder[] = [];
const advance = (o: DemoOrder) => {
  const flow = ['new', 'accepted', 'preparing', 'served'];
  const age = (Date.now() - Date.parse(o.createdAt)) / 1000;
  if (o.status !== 'cancelled' && o.userId === 'me') o.status = flow[Math.min(3, Math.floor(age / 6))];
  return o;
};
const PREP: Record<string, number> = {};
type DemoCall = { id: string; venueId: string; table: string; kind: 'help' | 'bill'; createdAt: string; doneAt: string | null };
let CALLS: DemoCall[] = [];
// ukážka: obsluha výzvu sama „vybaví“ po 8 s, po ďalších 2 min zmizne
const liveCalls = () => {
  const now = Date.now();
  CALLS = CALLS.filter((c) => !c.doneAt || now - Date.parse(c.doneAt) < 120_000);
  for (const c of CALLS) if (!c.doneAt && now - Date.parse(c.createdAt) > 8000) c.doneAt = new Date().toISOString();
  return CALLS;
};
const venueAuth = (h: Record<string, string>) => (h.authorization || '') === `Bearer ${DEMO_VENUE_CODE}`;

routes.push(
  [/^\/api\/venues\/([\w-]+)\/menu$/, 'GET', (_b, _h, url) => {
    const id = url.pathname.split('/')[3];
    const v = VENUES.find((x) => x.id === id);
    return [200, { success: true, venue: { id, name: v?.name ?? id }, items: MENUS[id] ?? [], ordering: true, prepMinutes: PREP[id] ?? null }];
  }],
  [/^\/api\/venues\/([\w-]+)\/table$/, 'GET', (_b, _h, url) => [200, { success: true, table: url.searchParams.get('table') }]],
  [/^\/api\/orders$/, 'POST', (b) => {
    const menu = MENUS[b?.venueId] ?? [];
    const lines = (b?.items ?? []).map((i: { id: string; qty: number }) => {
      const m = menu.find((x) => x.id === i.id)!;
      return { itemId: m.id, name: m.name, price: m.price, qty: i.qty };
    });
    const now = new Date().toISOString();
    const o: DemoOrder = { id: String(Date.now()), number: ORDERS.length + 1, venueId: b.venueId, table: b.table, userId: 'me', lines, note: b.note || '',
      total: r2(lines.reduce((s: number, l: { price: number; qty: number }) => s + l.price * l.qty, 0)), status: 'new', createdAt: now, updatedAt: now };
    ORDERS.push(o);
    return [200, { success: true, order: o }];
  }],
  [/^\/api\/venues\/([\w-]+)\/calls$/, 'POST', (b, _h, url) => {
    const venueId = url.pathname.split('/')[3];
    if (b?.kind !== 'help' && b?.kind !== 'bill') return [400, { success: false, error: 'Neznáma požiadavka.' }];
    const open = liveCalls().find((c) => c.venueId === venueId && c.table === b.table && c.kind === b.kind && !c.doneAt);
    const call = open ?? { id: String(Date.now()), venueId, table: String(b.table), kind: b.kind, createdAt: new Date().toISOString(), doneAt: null };
    if (!open) CALLS.push(call);
    return [200, { success: true, call, calls: CALLS.filter((c) => c.venueId === venueId && c.table === call.table) }];
  }],
  [/^\/api\/venues\/([\w-]+)\/calls$/, 'GET', (_b, _h, url) => [200, { success: true,
    calls: liveCalls().filter((c) => c.venueId === url.pathname.split('/')[3] && c.table === url.searchParams.get('table')) }]],
  [/^\/api\/orders\/mine$/, 'GET', () => [200, { success: true, orders: ORDERS.map(advance).slice().reverse() }]],
  [/^\/api\/orders\/(\w+)\/cancel$/, 'POST', (_b, _h, url) => {
    const o = ORDERS.find((x) => x.id === url.pathname.split('/')[3]);
    if (!o || advance(o).status !== 'new') return [409, { success: false, error: 'Obsluha už objednávku prijala.' }];
    o.status = 'cancelled';
    return [200, { success: true, order: o }];
  }],
  [/^\/api\/venue\/([\w-]+)\/orders$/, 'GET', (_b, h, url) => venueAuth(h)
    ? [200, { success: true, orders: ORDERS.filter((o) => o.venueId === url.pathname.split('/')[3]).map(advance),
      calls: liveCalls().filter((c) => c.venueId === url.pathname.split('/')[3] && !c.doneAt) }]
    : [401, { success: false, error: `Neplatný kód. V ukážke použite „${DEMO_VENUE_CODE}“.` }]],
  [/^\/api\/venue\/([\w-]+)\/orders\/(\w+)$/, 'POST', (b, h, url) => {
    if (!venueAuth(h)) return [401, { success: false, error: 'Neplatný prístupový kód podniku.' }];
    const o = ORDERS.find((x) => x.id === url.pathname.split('/')[5]);
    if (!o) return [404, { success: false, error: 'Objednávka neexistuje.' }];
    o.status = b.status; o.userId = 'venue'; // obsluha prevzala riadenie
    return [200, { success: true, order: o }];
  }],
  [/^\/api\/venue\/([\w-]+)\/menu$/, 'GET', (_b, h, url) => venueAuth(h)
    ? [200, { success: true, items: MENUS[url.pathname.split('/')[3]] ?? [], prepMinutes: PREP[url.pathname.split('/')[3]] ?? null }] : [401, { success: false, error: 'Neplatný prístupový kód podniku.' }]],
  [/^\/api\/venue\/([\w-]+)\/prep-time$/, 'POST', (b, h, url) => {
    if (!venueAuth(h)) return [401, { success: false, error: 'Neplatný prístupový kód podniku.' }];
    const id = url.pathname.split('/')[3];
    if (b?.minutes === null || b?.minutes === '') { delete PREP[id]; return [200, { success: true, prepMinutes: null }]; }
    const n = Number(b?.minutes);
    if (!Number.isInteger(n) || n < 1 || n > 120) return [400, { success: false, error: 'Čas prípravy musí byť 1 až 120 minút.' }];
    PREP[id] = n;
    return [200, { success: true, prepMinutes: n }];
  }],
  [/^\/api\/venue\/([\w-]+)\/menu$/, 'POST', (b, h, url) => {
    if (!venueAuth(h)) return [401, { success: false, error: 'Neplatný prístupový kód podniku.' }];
    const id = url.pathname.split('/')[3];
    const list = (MENUS[id] ??= []);
    const ex = list.find((m) => m.id === b.id);
    if (ex) Object.assign(ex, Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined && v !== '')));
    else list.push({ id: String(Date.now()), venueId: id, category: b.category || 'Menu', name: b.name, description: b.description, price: Number(b.price) || 0, emoji: b.emoji, allergens: b.allergens, available: true, sort: list.length });
    return [200, { success: true, item: ex ?? list[list.length - 1] }];
  }],
  [/^\/api\/venue\/([\w-]+)\/menu\/([\w-]+)$/, 'DELETE', (_b, h, url) => {
    if (!venueAuth(h)) return [401, { success: false, error: 'Neplatný prístupový kód podniku.' }];
    const id = url.pathname.split('/')[3];
    MENUS[id] = (MENUS[id] ?? []).filter((m) => m.id !== url.pathname.split('/')[5]);
    return [200, { success: true }];
  }],
  [/^\/api\/venue\/([\w-]+)\/tables$/, 'GET', (_b, h, url) => venueAuth(h)
    ? [200, { success: true, tables: TABLES[url.pathname.split('/')[3]] ?? [] }] : [401, { success: false, error: 'Neplatný prístupový kód podniku.' }]],
  [/^\/api\/venue\/([\w-]+)\/tables$/, 'POST', (b, h, url) => {
    if (!venueAuth(h)) return [401, { success: false, error: 'Neplatný prístupový kód podniku.' }];
    TABLES[url.pathname.split('/')[3]] = (b.labels as string[]).map((label) => ({ label, code: 'demo' }));
    return [200, { success: true, tables: TABLES[url.pathname.split('/')[3]] }];
  }]
);

/** Presmeruje volania /api/* na simuláciu */
export function installDemoApi() {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return real(input, init);
    const method = (init?.method || 'GET').toUpperCase();
    const headers = Object.fromEntries(Object.entries((init?.headers as Record<string, string>) || {}).map(([k, v]) => [k.toLowerCase(), v]));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const route = routes.find(([re, m]) => m === method && re.test(url.pathname));
    const [status, data] = route ? route[2](body, headers, url) : [404, { success: false, error: 'Neznámy endpoint.' }];
    // rovnako ako skutočný server: k textu chyby pridať kód, appka ho preloží do jazyka hosťa
    const d = data as { error?: unknown; code?: string };
    if (typeof d.error === 'string' && !d.code) Object.assign(d, errorCode(d.error) ?? {});
    await new Promise((r) => setTimeout(r, 250)); // pocit skutočnej siete
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  };
}
