// Záťažový test: 1000 virtuálnych hostí naraz + obsluha v podnikoch + hostia v skutočnom prehliadači.
// Spustenie: npm run build && LOAD_USERS=1000 LOAD_RAMP=60 npx tsx e2e/load.ts
//   LOAD_USERS  – počet hostí (predvolene 1000)
//   LOAD_RAMP   – za koľko sekúnd sa všetci pripoja (0 = nápor naraz)
//   LOAD_BROWSERS – koľko z nich ide cez skutočný prehliadač (predvolene 20)
// Server sa spustí s čistou dočasnou databázou. Nič sa neposiela von (AI, e-mail, Firebase vypnuté).
// Výsledok: e2e/out/load-<ramp>.json
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
import { OG } from '../src/orderStrings';

const PORT = Number(process.env.LOAD_PORT || 3160);
const BASE = `http://localhost:${PORT}`;
const USERS = Number(process.env.LOAD_USERS || 1000);
const RAMP = Number(process.env.LOAD_RAMP ?? 60);
const BROWSERS = Number(process.env.LOAD_BROWSERS ?? 20);
const ADMIN = 'load-admin-' + crypto.randomUUID();
const OUT = path.join(import.meta.dirname, 'out');
const ORDER_VENUES = ['demo-1', 'demo-2', 'demo-3', 'demo-4'];
const WIRTSHAUS = { lat: 47.7114, lng: 13.6213 }; // demo-4 (prijíma RKSV bločky DEMO-KASSA-1)
// fotka z mobilu po zmenšení v appke má ~150–250 kB (base64)
const PHOTO = 'data:image/jpeg;base64,' + crypto.randomBytes(150_000).toString('base64');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const think = () => sleep(800 + Math.random() * 2200); // človek číta / klikne

// ---------------------------------------------------------------- meranie
type Rec = { ms: number[]; codes: Record<string, number> };
const stats = new Map<string, Rec>();
const unexpected: string[] = [];
async function call(name: string, method: string, p: string, body?: unknown, headers: Record<string, string> = {}, okCodes = [200]) {
  const t0 = performance.now();
  let status = 0;
  let data: any = {};
  try {
    const res = await fetch(BASE + p, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    status = res.status;
    data = await res.json().catch(() => ({}));
  } catch (e) {
    status = (e as Error).name === 'TimeoutError' ? -1 : -2;
    const c = (e as { cause?: { code?: string; message?: string } }).cause;
    if (status === -2) data = { cause: c?.code ?? c?.message ?? String(e) };
  }
  const ms = performance.now() - t0;
  const r = stats.get(name) ?? { ms: [], codes: {} };
  r.ms.push(ms);
  r.codes[status] = (r.codes[status] ?? 0) + 1;
  stats.set(name, r);
  if (!okCodes.includes(status) && unexpected.length < 50) unexpected.push(`${name} → ${status} ${JSON.stringify(data).slice(0, 140)}`);
  return { status, data };
}
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))]) : 0; };

const vienna = (ageMin: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  .format(new Date(Date.now() - ageMin * 60_000)).replace(' ', 'T');
const receipt = (no: number) => `_R1-AT1_DEMO-KASSA-1_B-L${no}_${vienna(5 + (no % 30))}_${(12 + (no % 40)).toFixed(2).replace('.', ',')}_0,00_0,00_0,00_0,00_U_Z_S_sigL${no}`;

// ---------------------------------------------------------------- server + zdroje
let peakRss = 0;
const cpuSamples: number[] = [];
const loopLag: number[] = [];
function sampleProc(pid: number) {
  let last = 0;
  let lastT = performance.now();
  const tick = os.cpus().length && Number(process.env.CLK_TCK || 100);
  return setInterval(() => {
    try {
      const st = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ');
      const cpu = (Number(st[11]) + Number(st[12])) / tick; // utime+stime v sekundách
      const now = performance.now();
      if (last) cpuSamples.push(Math.round(((cpu - last) / ((now - lastT) / 1000)) * 100));
      last = cpu; lastT = now;
      const rss = Number(fs.readFileSync(`/proc/${pid}/statm`, 'utf8').split(' ')[1]) * 4096;
      peakRss = Math.max(peakRss, rss);
    } catch { /* proces skončil */ }
  }, 1000);
}
// odozva servera „naprázdno“ – ak je blokovaný (napr. zápis súboru), stúpne
function probeLag() {
  return setInterval(async () => {
    const t0 = performance.now();
    try { await fetch(BASE + '/api/health', { signal: AbortSignal.timeout(30_000) }); loopLag.push(performance.now() - t0); } catch { loopLag.push(30_000); }
  }, 500);
}

// ---------------------------------------------------------------- aktéri
type Table = { label: string; code: string };
const tables: Record<string, Table[]> = {};
const auth: Record<string, Record<string, string>> = {};
let stop = false;
const served: number[] = []; // čas od odoslania po „podané“ (ms)
const orderSentAt = new Map<string, number>();

async function staff(venueId: string) {
  // obsluha: tablet obnovuje objednávky každé 3 s a vybavuje ich
  while (!stop) {
    const { data } = await call('obsluha: zoznam objednávok', 'GET', `/api/venue/${venueId}/orders`, undefined, auth[venueId]);
    for (const o of (data.orders ?? []) as { id: string; status: string }[]) {
      if (o.status === 'new') await call('obsluha: prijať', 'POST', `/api/venue/${venueId}/orders/${o.id}`, { status: 'accepted' }, auth[venueId], [200, 409]);
      else if (o.status === 'accepted' || o.status === 'preparing') {
        const r = await call('obsluha: podať', 'POST', `/api/venue/${venueId}/orders/${o.id}`, { status: 'served' }, auth[venueId], [200, 409]);
        const t = orderSentAt.get(o.id);
        if (r.status === 200 && t) served.push(Date.now() - t);
      }
    }
    await sleep(3000);
  }
}

let journeysDone = 0;
async function guest(i: number) {
  const uid = { 'x-user-id': crypto.randomUUID() };
  const venueId = ORDER_VENUES[i % ORDER_VENUES.length];
  const table = tables[venueId][i % tables[venueId].length];
  // 1) QR na stole → menu
  await call('hosť: zoznam podnikov', 'GET', '/api/venues', undefined, uid);
  await call('hosť: overenie stola', 'GET', `/api/venues/${venueId}/table?table=${encodeURIComponent(table.label)}&t=${table.code}`, undefined, uid);
  const menu = await call('hosť: menu', 'GET', `/api/venues/${venueId}/menu`, undefined, uid);
  await think();
  // 2) objednávka
  const items = ((menu.data.items ?? []) as { id: string; available?: boolean }[]).filter((m) => m.available !== false).slice(0, 1 + (i % 3)).map((m) => ({ id: m.id, qty: 1 + (i % 2) }));
  const o = await call('hosť: odoslať objednávku', 'POST', '/api/orders', { venueId, table: table.label, t: table.code, note: i % 5 ? '' : 'bez cibule', items }, uid);
  if (o.data.order?.id) orderSentAt.set(o.data.order.id, Date.now());
  // 3) sleduje stav (appka obnovuje každé 4 s)
  for (let k = 0; k < 3; k++) { await sleep(4000); await call('hosť: stav objednávky', 'GET', '/api/orders/mine', undefined, uid); }
  // 4) hra počas čakania
  await call('hosť: hra', 'GET', '/api/game', undefined, uid);
  await call('hosť: truhlica', 'POST', '/api/game/chest', {}, uid, [200]);
  await think();
  // 5) po zaplatení sken bločku (cashback) – len v Wirtshaus (prijíma demo pokladňu)
  if (venueId === 'demo-4' || i % 3 === 0) {
    await call('hosť: sken bločku (fotka + QR)', 'POST', '/api/verify-visit', { venueId: 'demo-4', imageBase64: PHOTO, qrPayload: receipt(i), userLat: WIRTSHAUS.lat + (Math.random() - 0.5) * 0.0004, userLng: WIRTSHAUS.lng, accuracy: 15 }, uid);
  }
  await call('hosť: peňaženka', 'GET', '/api/me', undefined, uid);
  await call('hosť: rebríček', 'GET', '/api/game/leaderboard', undefined, uid);
  journeysDone++;
}

// skutoční hostia v prehliadači počas špičky – koľko trvá QR → odoslaná objednávka
const uiTimes: number[] = [];
const uiErrors: string[] = [];
async function browserGuests(n: number) {
  if (!n) return;
  const b = await chromium.launch();
  const t = OG('de');
  try {
    await Promise.all(Array.from({ length: n }, async (_, k) => {
      await sleep((RAMP * 1000 * (0.3 + 0.5 * (k / n))) || k * 100); // počas najväčšej záťaže
      const ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'de-AT' });
      await ctx.addInitScript(() => { try { localStorage.setItem('snackpot-lang', 'de'); } catch { /* */ } });
      const p = await ctx.newPage();
      const tb = tables['demo-4'][k % tables['demo-4'].length];
      const t0 = Date.now();
      try {
        await p.goto(`${BASE}/app/?venue=demo-4&table=${encodeURIComponent(tb.label)}&t=${encodeURIComponent(tb.code)}`, { timeout: 60_000 });
        const add = p.getByRole('button', { name: new RegExp(`^${t.add}: `) }).first();
        await add.waitFor({ timeout: 60_000 });
        await add.click();
        await p.getByText(t.items(1)).click();
        await p.getByRole('button', { name: new RegExp(`^${t.order} ·`) }).click();
        await p.locator('h1', { hasText: new RegExp(t.orderNo(4242).replace('4242', '\\d+')) }).waitFor({ timeout: 60_000 });
        uiTimes.push(Date.now() - t0);
      } catch (e) { uiErrors.push((e as Error).message.split('\n')[0].slice(0, 160)); }
      await ctx.close();
    }));
  } finally { await b.close(); }
}

// ---------------------------------------------------------------- beh
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-load-'));
  const dbFile = path.join(dir, 'db.json');
  const srv = spawn('node', ['build/server.cjs'], {
    cwd: path.join(import.meta.dirname, '..'),
    env: { ...process.env, PORT: String(PORT), DATA_FILE: dbFile, ADMIN_TOKEN: ADMIN, GEMINI_API_KEY: '', SMTP_URL: '', FIREBASE_PROJECT_ID: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let srvErr = '';
  srv.stderr.on('data', (d) => (srvErr += d));
  srv.stdout.on('data', () => { /* zahodiť */ });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/api/health'); break; } catch { await sleep(200); } }
  const sampler = sampleProc(srv.pid!);

  try {
    // podniky: kód obsluhy + 30 stolov
    for (const v of ORDER_VENUES) {
      const tok = await call('príprava', 'POST', '/api/admin/venue-token', { venueId: v }, { authorization: `Bearer ${ADMIN}` });
      auth[v] = { authorization: `Bearer ${tok.data.token}` };
      const labels = Array.from({ length: 30 }, (_, k) => String(k + 1));
      tables[v] = (await call('príprava', 'POST', `/api/venue/${v}/tables`, { labels }, auth[v])).data.tables;
    }
    stats.clear();
    const lag = probeLag();
    const started = Date.now();
    const staffRuns = ORDER_VENUES.map(staff);
    const ui = browserGuests(BROWSERS);
    await Promise.all(Array.from({ length: USERS }, async (_, i) => {
      await sleep(RAMP ? (i / USERS) * RAMP * 1000 : Math.random() * 2000);
      await guest(i);
    }));
    await ui;
    // obsluha dobehne zvyšok
    for (let k = 0; k < 10 && served.length < orderSentAt.size; k++) await sleep(1000);
    stop = true;
    await Promise.all(staffRuns);
    clearInterval(lag);
    const seconds = (Date.now() - started) / 1000;

    const endpoints = Object.fromEntries([...stats.entries()].map(([k, r]) => [k, { n: r.ms.length, p50: pct(r.ms, 0.5), p95: pct(r.ms, 0.95), p99: pct(r.ms, 0.99), max: pct(r.ms, 1), codes: r.codes }]));
    const totalReq = [...stats.values()].reduce((n, r) => n + r.ms.length, 0);
    const failed = [...stats.values()].reduce((n, r) => n + Object.entries(r.codes).filter(([c]) => Number(c) >= 500 || Number(c) < 0).reduce((a, [, v]) => a + v, 0), 0);
    const summary = {
      at: new Date().toISOString(),
      users: USERS, rampSeconds: RAMP, browsers: BROWSERS, seconds: Math.round(seconds),
      journeysDone, requests: totalReq, rps: Math.round(totalReq / seconds), serverErrorsOrTimeouts: failed,
      orders: orderSentAt.size, servedOrders: served.length,
      sentToServed_s: { p50: +(pct(served, 0.5) / 1000).toFixed(1), p95: +(pct(served, 0.95) / 1000).toFixed(1) },
      browserQrToOrder_s: { n: uiTimes.length, p50: +(pct(uiTimes, 0.5) / 1000).toFixed(1), p95: +(pct(uiTimes, 0.95) / 1000).toFixed(1), max: +(pct(uiTimes, 1) / 1000).toFixed(1), errors: uiErrors },
      healthLag_ms: { p50: pct(loopLag, 0.5), p95: pct(loopLag, 0.95), max: pct(loopLag, 1) },
      serverCpuPct: { avg: Math.round(cpuSamples.reduce((a, b) => a + b, 0) / Math.max(1, cpuSamples.length)), max: Math.max(0, ...cpuSamples) },
      serverPeakRssMB: Math.round(peakRss / 1048576),
      dbFileMB: +(fs.statSync(dbFile).size / 1048576).toFixed(1),
      unexpected: unexpected.slice(0, 20),
      serverStderr: srvErr.split('\n').filter(Boolean).slice(0, 10),
      endpoints
    };
    fs.writeFileSync(path.join(OUT, `load-${RAMP}.json`), JSON.stringify(summary, null, 2));
    const { endpoints: _e, ...short } = summary;
    console.log(JSON.stringify(short, null, 2));
    console.table(Object.fromEntries(Object.entries(endpoints).map(([k, v]) => [k, { n: v.n, p50: v.p50, p95: v.p95, p99: v.p99, max: v.max }])));
  } finally {
    clearInterval(sampler);
    srv.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
