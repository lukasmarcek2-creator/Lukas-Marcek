// Pretest: 50 hostí + 1 registrovaný podnik prechádzajú appku v skutočnom prehliadači (Playwright).
// Spustenie: npm run build && E2E_PORT=3150 npx tsx e2e/agents.ts
// Server spustí sám s čistou databázou (DATA_FILE v dočasnom priečinku). Nič neposiela von.
// Výsledok: e2e/out/results.json (kroky, časy, chyby, prístupnosť, nepreložené texty).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Browser, BrowserContext, Page } from 'playwright';
// Playwright je v kontajneri nainštalovaný globálne (nie v package.json)
const { chromium, devices } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
import { S } from '../src/ui';
import { OG, OV } from '../src/orderStrings';
import { PS } from '../src/partnerStrings';
import { GS } from '../src/gameStrings';
import { L as ME } from '../src/meStrings';
import type { Language } from '../src/data';

const PORT = Number(process.env.E2E_PORT || 3150);
const BASE = `http://localhost:${PORT}`;
const ADMIN = 'e2e-admin';
const OUT = path.join(import.meta.dirname, 'out');
const AXE_PATH = process.env.AXE_PATH || '';
const AXE = AXE_PATH && fs.existsSync(AXE_PATH) ? fs.readFileSync(AXE_PATH, 'utf8') : '';
const WIRTSHAUS = { latitude: 47.7114, longitude: 13.6213, accuracy: 10 };
const VIENNA = { latitude: 48.2082, longitude: 16.3738, accuracy: 10 };
const PHOTO = path.join(OUT, 'food.png');

// ---------------------------------------------------------------- záznam výsledkov
interface Step { name: string; ok: boolean; ms: number; note?: string }
interface AgentResult {
  id: string; role: string; lang: Language; device: string; journey: string;
  steps: Step[]; pageErrors: string[]; consoleErrors: string[]; http: string[]; a11y: string[]; i18n: string[];
  ms: number;
}

const results: AgentResult[] = [];

function agent(id: string, role: string, lang: Language, device: string, journey: string): AgentResult {
  const r: AgentResult = { id, role, lang, device, journey, steps: [], pageErrors: [], consoleErrors: [], http: [], a11y: [], i18n: [], ms: 0 };
  results.push(r);
  return r;
}

async function step<T>(r: AgentResult, name: string, fn: () => Promise<T>): Promise<T | undefined> {
  const t0 = Date.now();
  try {
    const v = await fn();
    r.steps.push({ name, ok: true, ms: Date.now() - t0, note: typeof v === 'string' ? v : undefined });
    return v;
  } catch (e) {
    r.steps.push({ name, ok: false, ms: Date.now() - t0, note: (e as Error).message.split('\n')[0].slice(0, 240) });
    return undefined;
  }
}

function watch(p: Page, r: AgentResult, expected4xx: RegExp[] = []) {
  p.on('pageerror', (e) => r.pageErrors.push(e.message.slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) r.consoleErrors.push(m.text().slice(0, 200)); });
  p.on('response', (res) => {
    const u = new URL(res.url());
    if (u.host !== `localhost:${PORT}`) return;
    const s = res.status();
    if (s >= 500 || (s >= 400 && !expected4xx.some((x) => x.test(`${s} ${u.pathname}`)))) r.http.push(`${s} ${res.request().method()} ${u.pathname}`);
  });
}

async function axe(p: Page, r: AgentResult, screen: string) {
  if (!AXE) return;
  try {
    await p.waitForTimeout(900); // dobehnúť animácie (anim-rise), inak axe hlási falošný kontrast
    await p.addScriptTag({ content: AXE });
    const v = await p.evaluate(async () => {
      // @ts-expect-error axe je vložený skriptom
      const res = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
      return res.violations.map((x: { id: string; nodes: { target: string[] }[] }) => `${x.id} (${x.nodes.length}×) ${x.nodes[0].target.join(' ')}`);
    });
    for (const x of v) r.a11y.push(`${screen}: ${x}`);
  } catch (e) { r.a11y.push(`${screen}: axe zlyhal ${(e as Error).message.slice(0, 80)}`); }
}

// Slová, ktoré sa v nemeckej/anglickej/českej/maďarskej verzii nesmú objaviť (nepreložené).
const SK_ONLY = ['Späť', 'Zavrieť', 'Ďalej', 'Použiť', 'Získať', 'Skenuj', 'Pridať', 'Odmeny', 'bloček', 'Uložiť', 'Zmazať', 'Chýba', 'Maximálne', 'pokladničný', 'GPS mimo', 'podnik', 'Objednávka', 'Prihlás', 'zariadenia'];
async function i18nCheck(p: Page, r: AgentResult, screen: string) {
  if (r.lang === 'sk') return;
  const found = await p.evaluate((words) => {
    const texts = [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title],[placeholder]')].map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''} ${e.getAttribute('placeholder') ?? ''}`)].join('\n');
    return words.filter((w) => texts.includes(w)).map((w) => {
      const line = texts.split('\n').find((l) => l.includes(w)) ?? '';
      return `${w} → „${line.trim().slice(0, 80)}“`;
    });
  }, r.lang === 'cs' ? SK_ONLY.filter((w) => !['podnik', 'Objednávka', 'Chýba', 'Skenuj'].includes(w)) : SK_ONLY);
  for (const f of found) r.i18n.push(`${screen}: ${f}`);
}

// ---------------------------------------------------------------- pomocné
const DEVICES = ['iPhone 13', 'Pixel 7', 'Galaxy S9+', 'iPhone SE', 'Galaxy A55', 'iPad Mini'] as const;
const LOCALE: Record<Language, string> = { sk: 'sk-SK', de: 'de-AT', en: 'en-GB', cs: 'cs-CZ', hu: 'hu-HU' };

async function newCtx(b: Browser, device: string, lang: Language, geo?: typeof WIRTSHAUS | null): Promise<BrowserContext> {
  const d = { ...devices[device] };
  return b.newContext({
    ...d, locale: LOCALE[lang], timezoneId: 'Europe/Vienna',
    ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {})
  });
}

const vienna10min = (ageMin: number) => {
  const d = new Date(Date.now() - ageMin * 60_000);
  const s = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(d);
  return s.replace(' ', 'T');
};
const receipt = (no: string, ageMin = 10, sum = '24,50', sig = 'sig' + no) =>
  `_R1-AT1_DEMO-KASSA-1_B-${no}_${vienna10min(ageMin)}_${sum}_0,00_0,00_0,00_0,00_U_Z_S_${sig}`;

async function api(pathname: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(BASE + pathname, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(j).slice(0, 160)}`);
  return j;
}

// ---------------------------------------------------------------- podnik (registrovaný cez /partner)
interface VenueState { id?: string; code?: string; tables: { label: string; url: string }[]; ordersSeen: Set<number>; served: number; calls: number; stop: boolean }
const venue: VenueState = { tables: [], ordersSeen: new Set(), served: 0, calls: 0, stop: false };
const MENU = [
  { cat: 'Suppen', name: 'Rindsuppe', price: '4,80' },
  { cat: 'Hauptspeisen', name: 'Backhendl', price: '14,90' },
  { cat: 'Hauptspeisen', name: 'Spinatknödel', price: '12,50' },
  { cat: 'Getränke', name: 'Almdudler 0,35', price: '3,60' },
  { cat: 'Getränke', name: 'Zwickl 0,5', price: '4,90' }
];

async function venueSetup(b: Browser) {
  const lang: Language = 'de';
  const r = agent('podnik', 'registrovaný podnik', lang, 'iPad Mini', 'registrácia → menu → stoly → smena');
  const t0 = Date.now();
  const P = PS[lang];
  const ctx = await newCtx(b, 'iPad Mini', lang, WIRTSHAUS);
  const p = await ctx.newPage();
  watch(p, r, [/^401 \/api\/venue\/zly/]);
  await step(r, 'otvoriť /partner', async () => { await p.goto(`${BASE}/partner`); await p.getByText(P.register).first().waitFor(); });
  await axe(p, r, 'partner-start');
  await step(r, 'formulár podniku', async () => {
    await p.getByText(P.register).first().click();
    await p.fill('input[autocomplete=organization]', 'Agenten-Testwirt');
    await p.getByRole('button', { name: P.types[0] }).click();
    await p.fill('input[type=email]', 'test@example.at');
    await p.check('input[type=checkbox]');
  });
  await axe(p, r, 'partner-form');
  await step(r, 'vytvoriť podnik + kód', async () => {
    await p.getByRole('button', { name: P.create }).click();
    await p.waitForSelector('code');
    venue.code = (await p.textContent('code'))!.trim();
    venue.id = venue.code.split('.')[0];
    return `id ${venue.id}`;
  });
  await step(r, 'menu ručne (5 položiek)', async () => {
    await p.getByRole('button', { name: P.next }).click();
    const aiUpload = await p.getByText(P.menuUpload).count();
    for (let i = 0; i < MENU.length; i++) {
      await p.getByText(P.menuManual).click();
      await p.locator(`input[aria-label="${P.itemName}"]`).nth(i).fill(MENU[i].name);
      await p.locator(`input[aria-label="${P.price}"]`).nth(i).fill(MENU[i].price);
      const cat = p.locator(`input[aria-label="${P.category}"]`).nth(i);
      if (await cat.count()) await cat.fill(MENU[i].cat);
    }
    await p.getByRole('button', { name: P.saveMenu(MENU.length) }).click();
    return aiUpload ? 'upload PDF viditeľný' : 'upload PDF skrytý (bez AI kľúča) – správne';
  });
  await step(r, 'stoly 12 + Terasse 1', async () => {
    await p.getByText(P.tablesCount).waitFor();
    await p.fill('input[inputmode=numeric]', '12');
    await p.locator(`text=${P.tablesExtra} >> xpath=.. >> input`).fill('Terrasse 1');
    await p.getByRole('button', { name: P.createTables }).click();
    await p.getByText(P.doneTitle).waitFor();
  });
  await axe(p, r, 'partner-done');
  await step(r, 'tlač QR (okno tlače)', async () => {
    const [popup] = await Promise.all([p.waitForEvent('popup', { timeout: 5000 }).catch(() => null), p.getByRole('button', { name: /QR-Codes drucken/ }).click()]);
    if (!popup) return 'bez popup okna (tlač v tom istom okne)';
    await popup.waitForLoadState();
    const html = await popup.content();
    const n = (html.match(/<img[^>]+src="data:image\/png/g) ?? []).length;
    const cashbackPromise = /Cashback/i.test(html);
    await popup.close();
    if (cashbackPromise) throw new Error(`stojan sľubuje Cashback, hoci podnik cashback nemá (${n} QR)`);
    return `${n} QR`;
  });
  r.ms += Date.now() - t0;
  await step(r, 'čas registrácia → prvý QR', async () => `${((Date.now() - t0) / 1000).toFixed(1)} s (cieľ < 10 min)`);
  // stoly cez API (rovnaké ako vytlačené)
  const tabs = await api(`/api/venue/${venue.id}/tables`, undefined, { authorization: 'Bearer ' + venue.code!.split('.').slice(1).join('.') }).catch(() => null);
  const list = (tabs?.tables ?? []) as { label: string; code: string }[];
  venue.tables = list.map((t) => ({ label: t.label, url: `${BASE}/app/?venue=${encodeURIComponent(venue.id!)}&table=${encodeURIComponent(t.label)}&t=${encodeURIComponent(t.code)}` }));
  await api(`/api/venue/${venue.id}/prep-time`, { minutes: 15 }, { authorization: 'Bearer ' + venue.code!.split('.').slice(1).join('.') });
  await step(r, 'stoly dostupné cez API', async () => { if (venue.tables.length < 13) throw new Error(`len ${venue.tables.length} stolov`); return `${venue.tables.length} stolov`; });

  // smena: obsluha spracúva objednávky v reálnom čase
  await step(r, 'otvoriť objednávky + začať smenu', async () => {
    await p.getByRole('link', { name: P.openOrders }).or(p.getByRole('button', { name: P.openOrders })).first().click();
    await p.getByText(P.shift).click();
    await p.getByText(P.shiftOn).waitFor();
  });
  await axe(p, r, 'portal-orders');
  return { r, p, ctx };
}

async function venueShift(r: AgentResult, p: Page) {
  const V = OV('de');
  const t0 = Date.now();
  let actions = 0;
  while (!venue.stop) {
    const acc = p.getByRole('button', { name: V.accept, exact: true });
    const srv = p.getByRole('button', { name: V.serve, exact: true });
    const call = p.getByRole('button', { name: V.callDoneBtn });
    try {
      if (await call.count()) { await call.first().click(); actions++; venue.calls++; }
      else if (await acc.count()) { await acc.first().click(); actions++; }
      else if (await srv.count()) { await srv.first().click(); actions++; venue.served++; }
      else await p.waitForTimeout(700);
    } catch { await p.waitForTimeout(300); }
    await p.waitForTimeout(250);
  }
  r.steps.push({ name: 'smena: prijať → podať objednávky (UI)', ok: venue.served > 0, ms: Date.now() - t0, note: `${actions} kliknutí, ${venue.served} podaných, ${venue.calls} privolaní vybavených` });
}

async function venueAfter(b: Browser, r: AgentResult, p: Page) {
  const P = PS.de;
  const V = OV('de');
  await step(r, 'karta Menü & Tische', async () => { await p.getByRole('tab', { name: P.menu }).click(); await p.getByText('Backhendl').first().waitFor(); });
  await axe(p, r, 'portal-menu');
  await step(r, 'čas prípravy cez rozhranie (20 min)', async () => {
    await p.fill('#prep-min', '20');
    await p.getByRole('button', { name: OV('de').prepSave }).click();
    await p.getByText(OV('de').prepSaved).first().waitFor();
    const m = await api(`/api/venues/${venue.id}/menu`);
    if (m.prepMinutes !== 20) throw new Error(`server má ${m.prepMinutes}`);
  });
  await step(r, 'vypredané: Spinatknödel', async () => {
    const row = p.locator('li', { hasText: 'Spinatknödel' }).first();
    await row.getByRole('button', { name: V.available }).click();
    await row.getByRole('button', { name: V.soldOut }).waitFor();
  });
  await step(r, 'hosť vidí vypredané', async () => {
    const g = await (await newCtx(b, 'Pixel 7', 'de')).newPage();
    await g.goto(venue.tables[0].url);
    await g.getByText('Backhendl').first().waitFor();
    const row = g.locator('li', { hasText: 'Spinatknödel' }).first();
    await row.waitFor();
    const label = await row.getByText(OG('de').unavailable).count();
    const addBtns = await row.getByRole('button', { name: /Spinatknödel/ }).count();
    // aj keby niekto poslal objednávku priamo, server ju odmietne
    await g.context().close();
    if (!label) throw new Error('vypredaná položka nemá nápis „nedostupné“');
    if (addBtns) throw new Error('vypredanú položku sa dá pridať do košíka');
    return 'vypredaná položka je sivá s nápisom „nedostupné“, nedá sa pridať';
  });
  await step(r, 'nová položka s alergénmi', async () => {
    await p.getByRole('button', { name: V.addItem }).click();
    await p.fill(`input[aria-label="${V.name}"]`, 'Kaiserschmarrn');
    await p.fill(`input[aria-label="${V.price}"]`, '9,50');
    await p.fill(`input[aria-label="${V.category}"]`, 'Desserts');
    for (const c of ['A', 'C', 'G']) await p.locator(`button[aria-label^="${c} – "]`).click();
    await p.getByRole('button', { name: V.save, exact: true }).first().click();
    await p.locator('li', { hasText: 'Kaiserschmarrn' }).first().waitFor();
  });
  await step(r, 'zmazať položku Rindsuppe', async () => {
    const li = () => p.locator('li', { hasText: 'Rindsuppe' }).first();
    await li().getByRole('button', { name: `${V.delete}: Rindsuppe` }).click();
    // 1. potvrdenie: „Nechať“ → položka ostane
    await li().getByRole('alertdialog').waitFor();
    await li().getByRole('button', { name: V.keep, exact: true }).click();
    await p.waitForTimeout(400);
    if (!(await li().count())) throw new Error('položka zmizla aj po „Behalten“');
    // 2. potvrdenie: „Löschen“ → zmazaná
    await li().getByRole('button', { name: `${V.delete}: Rindsuppe` }).click();
    await li().getByRole('alertdialog').getByRole('button', { name: V.delete, exact: true }).click();
    await p.waitForTimeout(800);
    if (await p.locator('li', { hasText: 'Rindsuppe' }).count()) throw new Error('položka ostala');
    return 'pýta potvrdenie; „Behalten“ nechá, „Löschen“ zmaže';
  });
  await step(r, 'príkaz (AI) – dostupnosť', async () => {
    const n = await p.getByText(P.cmdTitle).count();
    return n ? 'pole príkazov viditeľné' : 'pole príkazov skryté (bez AI kľúča) – správne';
  });
  await step(r, 'otázka / chýbajúca funkcia', async () => {
    await p.getByRole('tab', { name: P.orders }).click();
    const box = p.locator('textarea').last();
    await box.scrollIntoViewIfNeeded();
    await box.fill('Agent-Test: Rechnung am Tisch auf mehrere Gäste aufteilen?');
    await p.getByRole('button', { name: P.fbSend }).click();
    await p.getByText(P.fbThanks).waitFor();
  });
  await step(r, 'otázka uložená pre majiteľa', async () => {
    const f = await api('/api/admin/feedback', undefined, { authorization: 'Bearer ' + ADMIN });
    const list = f.items ?? [];
    if (!list.some((x: { text: string }) => x.text.includes('Agent-Test'))) throw new Error('nenašla sa v /api/admin/feedback');
    return `${list.length} správ, odoslaná e-mailom: ${list[list.length - 1].emailed ? 'áno' : 'nie (bez SMTP)'}`;
  });
  await step(r, 'druhé zariadenie: zlý kód', async () => {
    const p2 = await (await newCtx(b, 'Galaxy A55', 'de')).newPage();
    watch(p2, r, [/^40[13] /]);
    await p2.goto(`${BASE}/partner`);
    await p2.getByText(P.haveCode).click();
    await p2.locator('input').first().fill('falsch.code');
    await p2.getByRole('button', { name: P.login }).click();
    await p2.getByText(P.badCode).waitFor({ timeout: 5000 });
    await p2.locator('input').first().fill(venue.code!);
    await p2.getByRole('button', { name: P.login }).click();
    await p2.getByText('Agenten-Testwirt').first().waitFor();
    await p2.context().close();
    return 'zlý kód odmietnutý, správny prihlásil';
  });
  await step(r, 'štatistiky podniku (provízia 5 %)', async () => {
    const s = await api(`/api/venue/${venue.id}/stats`, undefined, { authorization: 'Bearer ' + venue.code!.split('.').slice(1).join('.') }).catch((e) => ({ err: e.message }));
    return JSON.stringify(s).slice(0, 200);
  });
}

// ---------------------------------------------------------------- hostia
type Journey = 'order' | 'order-note' | 'order-cancel' | 'order-twice' | 'scan' | 'scan-camera' | 'fraud-reuse' | 'fraud-far' | 'fraud-old' | 'fraud-nogps' | 'fraud-resign' | 'fraud-second' | 'explore' | 'offline' | 'bad-table';

async function guestOrder(b: Browser, r: AgentResult, tableIdx: number, opts: { note?: boolean; cancel?: boolean; twice?: boolean }) {
  const t = OG(r.lang);
  const ctx = await newCtx(b, r.device, r.lang);
  const p = await ctx.newPage();
  watch(p, r);
  const table = venue.tables[tableIdx % venue.tables.length];
  const t0 = Date.now();
  await step(r, 'QR stola → menu', async () => { await p.goto(table.url); await p.getByText('Backhendl').first().waitFor(); });
  await i18nCheck(p, r, 'menu');
  if (r.id.endsWith('01') || r.id.endsWith('11') || r.id.endsWith('21')) await axe(p, r, 'menu');
  const picks = ['Backhendl', 'Almdudler 0,35', 'Zwickl 0,5'].slice(0, 1 + (Number(r.id.slice(-1)) % 3));
  await step(r, `košík (${picks.length})`, async () => {
    for (const name of picks) await p.getByRole('button', { name: `${t.add}: ${name}` }).click();
    await p.getByText(t.items(picks.length)).click();
  });
  if (opts.note) await step(r, 'poznámka pre kuchyňu', async () => { await p.locator('textarea').fill('ohne Zwiebel / bez cibule'); });
  await step(r, 'odoslať objednávku', async () => {
    await p.getByRole('button', { name: new RegExp(`^${t.order} ·`) }).click();
    await p.locator('h1', { hasText: new RegExp(t.orderNo(4242).replace('4242', '\\d+')) }).waitFor({ timeout: 8000 });
  });
  await step(r, 'čas prípravy podľa podniku', async () => {
    await p.getByText(t.prepInfo(15)).waitFor({ timeout: 3000 });
  });
  await step(r, 'čas QR → odoslaná objednávka', async () => {
    const s = (Date.now() - t0) / 1000;
    if (s > 30) throw new Error(`${s.toFixed(1)} s > 30 s`);
    return `${s.toFixed(1)} s`;
  });
  await i18nCheck(p, r, 'stav');
  if (opts.cancel) {
    await step(r, 'zrušiť objednávku', async () => {
      await p.getByRole('button', { name: t.cancel }).click({ timeout: 3000 });
      await p.getByText(t.status.cancelled).first().waitFor();
    });
    await ctx.close();
    return;
  }
  await step(r, 'obsluha podala (stav v reálnom čase)', async () => {
    const t1 = Date.now();
    await p.locator('ol li span.font-bold', { hasText: t.status.served }).waitFor({ timeout: 45_000 });
    return `${((Date.now() - t1) / 1000).toFixed(1)} s od odoslania`;
  });
  if (!opts.twice) {
    await step(r, 'privolať obsluhu: účet', async () => {
      await p.getByRole('button', { name: t.callTitle }).click();
      await p.getByRole('button', { name: t.callBill }).click();
      await p.getByText(t.callWaiting.bill).or(p.getByText(t.callDone)).first().waitFor({ timeout: 8000 });
    });
    await i18nCheck(p, r, 'privolanie');
    await step(r, 'obsluha vybavila privolanie', async () => {
      const t1 = Date.now();
      await p.getByText(t.callDone).first().waitFor({ timeout: 45_000 });
      return `${((Date.now() - t1) / 1000).toFixed(1)} s`;
    });
  }
  await step(r, '„Stôl spolu“ bonus', async () => {
    const n = await p.getByText(GS[r.lang].social(30)).count();
    return n ? 'zobrazený' : 'nie (menej ako 3 hostia pri stole)';
  });
  if (opts.twice) {
    await step(r, 'objednať ešte niečo', async () => {
      await p.getByRole('button', { name: t.orderMore }).click();
      await p.getByRole('button', { name: `${t.add}: Zwickl 0,5` }).click();
      await p.getByText(t.items(1)).click();
      await p.getByRole('button', { name: new RegExp(`^${t.order} ·`) }).click();
      await p.locator('h1', { hasText: new RegExp(t.orderNo(4242).replace('4242', '\\d+')) }).waitFor({ timeout: 8000 });
    });
  }
  await step(r, 'po podaní: XP v hre', async () => {
    const g = await p.evaluate(async () => (await fetch('/api/game', { headers: { 'x-user-id': localStorage.getItem('snackpot-device-id') ?? '' } })).json());
    return `týždeň ${g.weekXp} XP, úloha objednávky ${g.quests?.find((q: { id: string }) => q.id === 'order')?.progress}/1`;
  });
  await ctx.close();
}

async function guestScan(b: Browser, r: AgentResult, kind: Journey, no: string) {
  const s = S[r.lang];
  const geo = kind === 'fraud-far' ? VIENNA : kind === 'fraud-nogps' ? null : WIRTSHAUS;
  const ctx = await newCtx(b, r.device, r.lang, geo);
  const p = await ctx.newPage();
  watch(p, r, [/^(403|409|422|429) \/api\/verify-visit/]);
  await step(r, 'otvoriť appku', async () => { await p.goto(`${BASE}/app/`); await p.getByRole('button', { name: s.navScan }).waitFor(); });
  await i18nCheck(p, r, 'domov');
  if (Number(no) % 7 === 0) await axe(p, r, 'domov');
  await step(r, 'Skenuj → vybrať podnik', async () => {
    await p.getByRole('button', { name: s.navScan }).click();
    await p.locator('main button', { hasText: 'Wirtshaus' }).click();
  });
  if (kind === 'scan-camera') {
    await step(r, 'odfotiť jedlo fotoaparátom v appke', async () => {
      await p.getByRole('button', { name: s.shoot }).click({ timeout: 8000 });
      await p.getByText(s.step2).waitFor();
    });
  } else {
    await step(r, 'odfotiť jedlo (z galérie)', async () => { await p.setInputFiles('input[type=file]', PHOTO); await p.getByText(s.step2).waitFor(); });
  }
  await step(r, 'tipy na sken (prvé skenovanie)', async () => {
    await p.getByText(s.tipsTitle).waitFor({ timeout: 5000 });
    await p.getByRole('button', { name: s.tipsOk }).click();
    await p.getByRole('button', { name: s.tipsShow }).waitFor();
  });
  if (kind === 'scan-camera') {
    await step(r, 'QR kamera beží, kód zadaný ručne', async () => {
      const t = await p.getByText(s.camError).or(p.getByText(s.manual)).first().textContent({ timeout: 5000 });
      return `zobrazené: ${t?.trim().slice(0, 60)}`;
    });
  }
  const code = kind === 'fraud-old' ? receipt(no, 20 * 60) : kind === 'fraud-reuse' ? receipt('1000') : kind === 'fraud-resign' ? receipt('1001', 10, '24,50', 'sigUPRAVENY') : receipt(no);
  await step(r, 'zadať kód ručne', async () => {
    await manualEntry(p, s.manual);
    await p.fill('textarea', code);
    await p.getByRole('button', { name: s.next }).click();
  });
  if (Number(no) % 7 === 0) await axe(p, r, 'odoslanie');
  const expectOk = kind === 'scan' || kind === 'scan-camera' || kind === 'fraud-second';
  await step(r, expectOk ? 'získať cashback' : `podvod: ${kind}`, async () => {
    await p.getByRole('button', { name: s.send }).click();
    const ok = p.getByText(s.youGot).or(p.getByText(s.pendingTitle));
    const err = p.locator('div.fixed main div.text-coral').first();
    await ok.or(err).first().waitFor({ timeout: 10_000 });
    const success = await ok.count();
    const msg = success ? (await p.locator('body').innerText()).match(/[0-9]+[,.][0-9]{2}\s?€/)?.[0] ?? 'ok' : (await err.innerText()).trim();
    if (expectOk && !success) throw new Error(`zamietnuté: ${msg}`);
    if (!expectOk && success) throw new Error(`PODVOD PREŠIEL: ${msg}`);
    return success ? `pripísané ${msg}` : `zamietnuté: ${msg}`;
  });
  await i18nCheck(p, r, 'výsledok skenu');
  if (kind === 'fraud-second') {
    // druhý bloček v tom istom podniku v ten istý deň
    await step(r, 'podvod: druhý bloček v ten istý deň', async () => {
      await p.getByRole('button', { name: s.great }).click();
      await p.getByRole('button', { name: s.navScan }).click();
      await p.locator('main button', { hasText: 'Wirtshaus' }).click();
      await p.setInputFiles('input[type=file]', PHOTO);
      await manualEntry(p, s.manual);
      await p.fill('textarea', receipt(no + '9'));
      await p.getByRole('button', { name: s.next }).click();
      await p.getByRole('button', { name: s.send }).click();
      const err = p.locator('div.fixed main div.text-coral').first();
      await err.or(p.getByText(s.youGot)).first().waitFor({ timeout: 10_000 });
      if (await p.getByText(s.youGot).count()) throw new Error('PODVOD PREŠIEL: druhý cashback v ten istý deň');
      return `zamietnuté: ${(await err.innerText()).trim()}`;
    });
    await i18nCheck(p, r, 'druhý sken');
  }
  if (expectOk && kind !== 'fraud-second') {
    await step(r, 'peňaženka ukazuje zostatok', async () => {
      await p.getByRole('button', { name: s.great }).click();
      await p.getByRole('button', { name: s.navRewards }).click();
      await p.getByText(s.balance).first().waitFor({ state: 'attached' });
    });
    await gameJourney(p, r);
  }
  await ctx.close();
}

/** Kamera v headless prehliadači zlyhá a appka sama prepne na ručné zadanie – alebo treba kliknúť na tlačidlo. */
async function manualEntry(p: Page, label: string) {
  for (let i = 0; i < 40; i++) {
    if (await p.locator('textarea').count()) return;
    const b = p.getByRole('button', { name: label });
    if (await b.count()) await b.click({ timeout: 1000 }).catch(() => {});
    await p.waitForTimeout(250);
  }
  throw new Error('pole na ručné zadanie kódu sa neobjavilo');
}

async function gameJourney(p: Page, r: AgentResult) {
  const g = GS[r.lang];
  await step(r, 'denná truhlica', async () => {
    await p.getByRole('button', { name: g.chest }).click();
    await p.getByText(/XP/).first().waitFor();
    return (await p.locator('[role=status]').filter({ hasText: 'XP' }).first().innerText()).trim();
  });
  await step(r, 'úloha „2 podniky“ (1 navštívený)', async () => {
    const t = await p.locator('li', { hasText: g.quest.venues }).innerText();
    return t.replace(/\s+/g, ' ').slice(0, 80);
  });
  await step(r, 'rebríček', async () => {
    await p.getByRole('button', { name: g.board }).click();
    await p.locator('#board-title').waitFor();
    const me = await p.locator('ol li', { hasText: `(${g.you})` }).count();
    if (Number(r.id.slice(-1)) % 2 === 0) {
      await p.getByRole('checkbox').click();
      await p.getByRole('checkbox').and(p.locator(':not(:checked)')).waitFor({ timeout: 5000 });
      await p.waitForTimeout(300);
      // skrytý hráč vidí len sám seba; ostatní ho v rebríčku nesmú vidieť
      const seen = await p.evaluate(async () => {
        const mine = await (await fetch('/api/game/leaderboard', { headers: { 'x-user-id': localStorage.getItem('snackpot-device-id') ?? '' } })).json();
        const other = await (await fetch('/api/game/leaderboard', { headers: { 'x-user-id': crypto.randomUUID() } })).json();
        const me = [...mine.top, ...(mine.me ? [mine.me] : [])].find((x: { me: boolean }) => x.me);
        if (!me) return 'self-missing';
        return other.top.some((x: { nick: number[]; xp: number }) => x.nick.join() === me.nick.join() && x.xp === me.xp) ? 'visible' : 'hidden';
      });
      if (seen === 'self-missing') throw new Error('po skrytí nevidím ani sám seba');
      if (seen === 'visible') throw new Error('po skrytí ma ostatní stále vidia v rebríčku');
      return 'skrytý pre ostatných, sám sa vidím (opt-out funguje)';
    }
    if (!me) throw new Error('nie som v rebríčku');
    return 'som v rebríčku (prezývka)';
  });
  await i18nCheck(p, r, 'hra');
  if (r.id.endsWith('2')) await axe(p, r, 'rebríček');
}

async function guestExplore(b: Browser, r: AgentResult) {
  const s = S[r.lang];
  const ctx = await newCtx(b, r.device, r.lang, WIRTSHAUS);
  const p = await ctx.newPage();
  watch(p, r);
  await step(r, 'otvoriť appku', async () => { await p.goto(`${BASE}/app/`); await p.getByRole('button', { name: s.navScan }).waitFor(); });
  await p.getByRole('button', { name: s.list, exact: true }).click().catch(() => {});
  await axe(p, r, 'objavuj');
  await step(r, 'hľadať „Wirtshaus“', async () => {
    await p.getByPlaceholder(s.searchPh).fill('wirtshaus');
    await p.locator('article', { hasText: 'Wirtshaus' }).first().waitFor();
    const n = await p.locator('article').count();
    await p.getByPlaceholder(s.searchPh).fill('');
    return `${n} výsledok`;
  });
  await step(r, 'filter Kaviarne', async () => {
    await p.getByRole('button', { name: s.filterCafe }).click();
    const n = await p.locator('article').count();
    await p.getByRole('button', { name: s.filterAll, exact: true }).click();
    return `${n} kaviarní`;
  });
  await step(r, 'mapa', async () => {
    await p.getByRole('button', { name: s.map, exact: true }).click();
    await p.locator('.leaflet-container').waitFor({ timeout: 8000 });
    await p.getByRole('button', { name: s.list, exact: true }).click();
  });
  await step(r, 'detail podniku', async () => {
    await p.locator('article').first().locator('button').first().click();
    await p.getByRole('dialog').waitFor();
    await axe(p, r, 'detail');
    await p.keyboard.press('Escape');
  });
  await step(r, 'profil → zmena jazyka', async () => {
    await p.getByRole('button', { name: s.navProfile }).click();
    const target: Language = r.lang === 'de' ? 'en' : 'de';
    await p.getByRole('button', { name: target === 'de' ? /Deutsch/ : /English/ }).first().click();
    await p.getByRole('button', { name: S[target].navScan }).waitFor();
    await p.getByRole('button', { name: r.lang === 'de' ? /Deutsch/ : r.lang === 'sk' ? /Slovensky|Slovenčina/ : r.lang === 'en' ? /English/ : r.lang === 'cs' ? /Česky|Čeština/ : /Magyar/ }).first().click();
    await p.getByRole('button', { name: s.navScan }).waitFor();
  });
  await i18nCheck(p, r, 'profil');
  const M = ME[r.lang];
  await step(r, 'tip na podnik (Odmeny)', async () => {
    await p.getByRole('button', { name: s.navRewards }).click();
    await p.getByPlaceholder(M.tipPh).fill('Agent-Test Café, Graz');
    await p.getByRole('button', { name: M.tipBtn }).click();
    await p.getByText(M.tipOk).waitFor();
  });
  await step(r, 'Datenschutz a Impressum', async () => {
    const d = await ctx.newPage();
    const res = await d.goto(`${BASE}/datenschutz`);
    const txt = await d.locator('body').innerText();
    const imp = await (await ctx.newPage()).goto(`${BASE}/impressum`);
    if (!res?.ok() || !imp?.ok()) throw new Error(`HTTP ${res?.status()} / ${imp?.status()}`);
    if (/\{\{LEGAL_/.test(txt)) throw new Error('neinštanciované {{LEGAL_*}}');
    return txt.includes('Firebase') ? 'obsahuje nové sekcie (Firebase, Rangliste)' : 'chýba Firebase sekcia';
  });
  await step(r, 'pozvánka (referral kód)', async () => {
    const code = (await p.getByText(M.yourCode).locator('xpath=..').innerText()).match(/[A-Z0-9]{5,}/)?.[0];
    if (!code) throw new Error('kód sa nezobrazil');
    return `kód ${code}`;
  });
  await ctx.close();
}

async function guestOffline(b: Browser, r: AgentResult) {
  const t = OG(r.lang);
  const ctx = await newCtx(b, r.device, r.lang);
  const p = await ctx.newPage();
  watch(p, r);
  await step(r, 'QR stola → menu', async () => { await p.goto(venue.tables[5].url); await p.getByText('Backhendl').first().waitFor(); });
  await step(r, 'košík, potom výpadok siete', async () => {
    await p.getByRole('button', { name: `${t.add}: Backhendl` }).click();
    await p.getByText(t.items(1)).click();
    await ctx.setOffline(true);
    await p.getByRole('button', { name: new RegExp(`^${t.order} ·`) }).click();
    await p.waitForTimeout(2500);
    const alert = await p.locator('[role=alert], .text-coral').first().innerText().catch(() => '');
    if (!alert) throw new Error('žiadna chybová hláška pri výpadku siete');
    return `hláška: ${alert.trim().slice(0, 80)}`;
  });
  await i18nCheck(p, r, 'offline');
  await step(r, 'sieť späť → odoslať znova', async () => {
    await ctx.setOffline(false);
    await p.getByRole('button', { name: new RegExp(`^${t.order} ·`) }).click();
    await p.getByText(t.status.new).first().waitFor({ timeout: 8000 });
  });
  await ctx.close();
}

async function guestBadTable(b: Browser, r: AgentResult) {
  const t = OG(r.lang);
  const ctx = await newCtx(b, r.device, r.lang);
  const p = await ctx.newPage();
  watch(p, r, [/^403 \/api\/(orders|venue)/, /^404 /]);
  await step(r, 'falošný QR stola', async () => {
    await p.goto(`${BASE}/app/?venue=${venue.id}&table=99&t=FALSCH`);
    await p.waitForTimeout(1500);
    const add = p.getByRole('button', { name: `${t.add}: Backhendl` });
    if (await add.count()) {
      await add.click();
      await p.getByText(t.items(1)).click();
      await p.getByRole('button', { name: new RegExp(`^${t.order} ·`) }).click();
      await p.waitForTimeout(1500);
      if (await p.getByText(t.status.new).count()) throw new Error('objednávka z falošného stola prešla');
    }
    const msg = await p.getByText(t.invalidTable).or(p.getByText(t.browseOnly)).first().innerText().catch(() => '');
    return msg ? `odmietnuté: ${msg.slice(0, 80)}` : 'odmietnuté (bez vysvetlenia)';
  });
  await i18nCheck(p, r, 'zlý stôl');
  await ctx.close();
}

// ---------------------------------------------------------------- plán 50 hostí
function plan(): { id: string; lang: Language; device: string; journey: Journey; table: number; no: string; role: string }[] {
  const langs: Language[] = ['de', 'sk', 'de', 'en', 'sk', 'de', 'cs', 'hu', 'de', 'sk'];
  const J: [Journey, number, string][] = [
    ['order', 14, 'hosť pri stole'], ['order-note', 3, 'hosť s poznámkou'], ['order-cancel', 3, 'hosť ruší'], ['order-twice', 2, 'hosť objedná 2×'],
    ['scan', 12, 'hosť skenuje bloček'], ['scan-camera', 2, 'hosť bez kamery'],
    ['fraud-reuse', 2, 'podvod: rovnaký bloček'], ['fraud-far', 1, 'podvod: ďaleko od podniku'], ['fraud-old', 1, 'podvod: starý bloček'],
    ['fraud-nogps', 1, 'hosť bez polohy'], ['fraud-resign', 1, 'podvod: upravený podpis'], ['fraud-second', 1, 'podvod: 2. bloček v ten deň'],
    ['explore', 4, 'prieskumník'], ['offline', 2, 'hosť so slabou sieťou'], ['bad-table', 1, 'falošný QR stola']
  ];
  const out = [];
  let i = 0;
  for (const [journey, n, role] of J) {
    for (let k = 0; k < n; k++, i++) {
      out.push({
        id: `host-${String(i + 1).padStart(2, '0')}`, lang: langs[i % langs.length], device: DEVICES[i % DEVICES.length], journey, role,
        // prví traja hostia sedia pri stole 1 (Stôl spolu), ostatní rozhádzaní
        table: i < 3 ? 0 : 1 + (i % 12), no: String(2000 + i)
      });
    }
  }
  return out;
}

async function runGuest(b: Browser, g: ReturnType<typeof plan>[number]) {
  const r = agent(g.id, g.role, g.lang, g.device, g.journey);
  const t0 = Date.now();
  try {
    switch (g.journey) {
      case 'order': await guestOrder(b, r, g.table, {}); break;
      case 'order-note': await guestOrder(b, r, g.table, { note: true }); break;
      case 'order-cancel': await guestOrder(b, r, g.table, { cancel: true }); break;
      case 'order-twice': await guestOrder(b, r, g.table, { twice: true }); break;
      case 'explore': await guestExplore(b, r); break;
      case 'offline': await guestOffline(b, r); break;
      case 'bad-table': await guestBadTable(b, r); break;
      default: await guestScan(b, r, g.journey, g.no);
    }
  } catch (e) { r.steps.push({ name: 'agent spadol', ok: false, ms: 0, note: (e as Error).message.slice(0, 200) }); }
  r.ms = Date.now() - t0;
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()!); }));
}

// ---------------------------------------------------------------- beh
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  // malé „jedlo“ (PNG) na nahratie
  fs.writeFileSync(PHOTO, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAGElEQVR4nGP4z8DwnwEJMDEwMDBiFQAA5k4DAVYkKyMAAAAASUVORK5CYII=', 'base64'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-e2e-'));
  const srv = spawn('node', ['build/server.cjs'], {
    cwd: path.join(import.meta.dirname, '..'),
    env: { ...process.env, PORT: String(PORT), DATA_FILE: path.join(dir, 'db.json'), ADMIN_TOKEN: ADMIN, GEMINI_API_KEY: process.env.E2E_GEMINI_API_KEY ?? '', SMTP_URL: '', FIREBASE_PROJECT_ID: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let srvLog = '';
  srv.stdout.on('data', (d) => (srvLog += d));
  srv.stderr.on('data', (d) => (srvLog += d));
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/api/health'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }

  // falošná kamera (testovací obraz) – overí fotenie priamo v appke
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const started = Date.now();
  try {
    // bloček 1000/1001 použije najprv „poctivý“ hosť – podvodníci ho skúsia znova
    await api('/api/verify-visit', { venueId: 'demo-4', imageBase64: 'data:image/png;base64,AA', qrPayload: receipt('1000'), userLat: WIRTSHAUS.latitude, userLng: WIRTSHAUS.longitude, accuracy: 10 }, { 'x-user-id': crypto.randomUUID() }).catch((e) => console.error('seed 1000', e.message));
    await api('/api/verify-visit', { venueId: 'demo-4', imageBase64: 'data:image/png;base64,AA', qrPayload: receipt('1001'), userLat: WIRTSHAUS.latitude, userLng: WIRTSHAUS.longitude, accuracy: 10 }, { 'x-user-id': crypto.randomUUID() }).catch((e) => console.error('seed 1001', e.message));

    const { r: vr, p: vp } = await venueSetup(b);
    if (!venue.tables.length) throw new Error('podnik nemá stoly – hostia nemôžu objednávať');
    const shift = venueShift(vr, vp);
    await pool(plan(), Number(process.env.E2E_PARALLEL || 8), (g) => runGuest(b, g));
    venue.stop = true;
    await shift;
    await venueAfter(b, vr, vp);
  } finally {
    await b.close();
    srv.kill();
  }
  const summary = {
    at: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000), agents: results.length,
    failedSteps: results.flatMap((r) => r.steps.filter((s) => !s.ok).map((s) => `${r.id} [${r.lang}/${r.journey}] ${s.name}: ${s.note}`)),
    serverErrors: srvLog.split('\n').filter((l) => /error|Error|ERR/.test(l)).slice(0, 30)
  };
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ summary, results }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
