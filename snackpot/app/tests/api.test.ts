import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-'));
process.env.DATA_FILE = path.join(tmp, 'db.json');
process.env.ADMIN_TOKEN = 'test-admin-token';
delete process.env.GEMINI_API_KEY;
const { app } = await import('../server');
const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const USER = '11111111-1111-4111-8111-111111111111';
let walletAfterFirst = 0;
const post = (p: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user-id': USER, ...headers }, body: JSON.stringify(body) });

const inWirtshaus = { userLat: 47.7114, userLng: 13.6213, accuracy: 10 };
const freshRksv = () => `_R1-AT1_DEMO-KASSA-1_B-${Math.random()}_${new Date(Date.now() - 6e5).toISOString().slice(0, 19)}_10,00_0,00_0,00_0,00_0,00_U_Z_S_sig${Math.random()}`;

test('bug 1: GPS sa nedá obísť – poloha ďaleko od podniku je zamietnutá', async () => {
  const r = await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: freshRksv(), imageBase64: 'x', userLat: 48.14, userLng: 17.1 });
  assert.equal(r.status, 403);
});

test('bug 1: chýbajúca poloha je zamietnutá', async () => {
  const r = await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: freshRksv(), imageBase64: 'x' });
  assert.equal(r.status, 403);
});

test('bug 2+3: odmenu určuje server, nie klient; neplatný bloček nič nepripíše', async () => {
  const bad = await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: 'hocico', imageBase64: 'x', rewardAmount: 999, ...inWirtshaus });
  assert.equal(bad.status, 422);
  const ok = await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: freshRksv(), imageBase64: 'x', rewardAmount: 999, ...inWirtshaus });
  const data = await ok.json();
  // bloček 10 € → percento podniku (prvá návšteva), nikdy nie 999 od klienta
  const base = Math.round(10 * data.percent) / 100;
  assert.equal(data.isNewGuest, true);
  assert.equal(data.credited, data.jackpot ? base * 2 : base);
  assert.equal(data.wallet, data.credited);
  walletAfterFirst = data.wallet;
});

test('bug 3: ten istý bloček sa nedá použiť dvakrát', async () => {
  const qr = freshRksv();
  const u2 = { 'x-user-id': '22222222-2222-4222-8222-222222222222' };
  assert.equal((await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: qr, imageBase64: 'x', ...inWirtshaus }, u2)).status, 200);
  const again = { 'x-user-id': '33333333-3333-4333-8333-333333333333' };
  assert.equal((await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: qr, imageBase64: 'x', ...inWirtshaus }, again)).status, 409);
});

test('bug 4: dáta prežijú reštart (sú v súbore)', async () => {
  const saved = JSON.parse(fs.readFileSync(process.env.DATA_FILE!, 'utf8'));
  assert.equal(saved.users[USER].wallet, walletAfterFirst);
});

test('dochádzka: náhodný PIN neprejde, PIN zamestnanca áno', async () => {
  const gpsOk = { venueId: 'demo-4', ...inWirtshaus };
  assert.equal((await post('/api/stempel', { ...gpsOk, pin: '1234', action: 'KOMMEN' })).status, 403);
  await post('/api/admin/staff', { venueId: 'demo-4', name: 'Anna', pin: '4321' }, { authorization: 'Bearer test-admin-token' });
  const r = await post('/api/stempel', { ...gpsOk, pin: '4321', action: 'KOMMEN' });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).entry.employeeName, 'Anna');
});

test('admin API bez tokenu je zamknuté', async () => {
  assert.equal((await fetch(base + '/api/admin/pending')).status, 401);
});

test('kamarát: kód sa dá použiť raz, bonus obom po prvej overenej návšteve', async () => {
  const inviter = { 'x-user-id': '44444444-4444-4444-8444-444444444444' };
  const friend = { 'x-user-id': '55555555-5555-4555-8555-555555555555' };
  const code = (await (await fetch(base + '/api/me', { headers: inviter })).json()).referralCode;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal((await post('/api/referral', { code: 'XXXXXX' }, friend)).status, 400);
  assert.equal((await post('/api/referral', { code }, inviter)).status, 400); // vlastný kód
  assert.equal((await post('/api/referral', { code }, friend)).status, 200);
  assert.equal((await post('/api/referral', { code }, friend)).status, 400); // druhýkrát nie
  const r = await (await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: freshRksv(), imageBase64: 'x', ...inWirtshaus }, friend)).json();
  assert.ok(r.bonuses.some((b: { type: string }) => b.type === 'referral'));
  const inv = await (await fetch(base + '/api/me', { headers: inviter })).json();
  assert.equal(inv.wallet, 3);
});

test('podnik: dashboard a happy hour len s prístupovým kódom podniku', async () => {
  const admin = { authorization: 'Bearer test-admin-token' };
  assert.equal((await fetch(base + '/api/venue/demo-4/stats')).status, 401);
  const { token } = await (await post('/api/admin/venue-token', { venueId: 'demo-4' }, admin)).json();
  const auth = { authorization: `Bearer ${token}` };
  // kód iného podniku neplatí
  assert.equal((await fetch(base + '/api/venue/demo-1/stats', { headers: auth })).status, 401);
  const s = await (await fetch(base + '/api/venue/demo-4/stats', { headers: auth })).json();
  assert.ok(s.stats.visits >= 3);
  assert.ok(s.stats.newGuests >= 3);
  assert.ok(s.stats.revenue > 0);
  assert.equal((await post('/api/venue/demo-4/happy-hour', { from: '17:00', to: '14:00', multiplier: 2 }, auth)).status, 400);
  assert.equal((await post('/api/venue/demo-4/happy-hour', { from: '00:00', to: '23:59', multiplier: 9 }, auth)).status, 400);
  const hh = await (await post('/api/venue/demo-4/happy-hour', { from: '00:00', to: '23:59', multiplier: 2 }, auth)).json();
  assert.equal(hh.happyHourToday.multiplier, 2);
  const venues = (await (await fetch(base + '/api/venues')).json()).venues;
  assert.equal(venues.find((v: { id: string }) => v.id === 'demo-4').happyHourNow.multiplier, 2);
  await post('/api/venue/demo-4/happy-hour', { cancel: true }, auth);
});

test('mesačná karta sumarizuje overené návštevy', async () => {
  const m = await (await fetch(base + '/api/me/month', { headers: { 'x-user-id': USER } })).json();
  assert.equal(m.visits, 1);
  assert.equal(m.cashback, walletAfterFirst);
});

test('chyby majú kód na preklad (aj s parametrami)', async () => {
  const far = await (await post('/api/verify-visit', { venueId: 'demo-4', qrPayload: freshRksv(), imageBase64: 'x', userLat: 48.14, userLng: 17.1, accuracy: 10 })).json();
  assert.equal(far.code, 'gps_far');
  assert.ok(far.params.m > 1000);
  assert.equal(far.params.r, 150);
  const fresh = { 'x-user-id': '88888888-8888-4888-8888-888888888888' };
  assert.equal((await (await post('/api/referral', { code: 'XXXXXX' }, fresh)).json()).code, 'ref_invalid');
  assert.equal((await (await post('/api/referral', { code: 'XXXXXX' })).json()).code, 'ref_after_visit');
});

test('registrácia prevádzky: kód, menu naraz, stoly, objednávka hosťa – bez cashbacku', async () => {
  const bad = await post('/api/partner/register', { name: 'X', email: 'zly' });
  assert.equal(bad.status, 400);
  const r = await post('/api/partner/register', { name: 'Gasthaus Test', email: 'Test@Example.at', category: 'Wirtshaus', lang: 'de' });
  const reg = await r.json();
  assert.equal(r.status, 200);
  assert.match(reg.venue.id, /^gasthaus-test-[0-9a-f]{6}$/);
  const id = reg.venue.id;
  const auth = { authorization: `Bearer ${reg.token}` };
  // bez kódu nič
  assert.equal((await fetch(`${base}/api/venue/${id}/info`)).status, 401);
  const info = await (await fetch(`${base}/api/venue/${id}/info`, { headers: auth })).json();
  assert.deepEqual([info.venue.cashback, info.items, info.tables], [false, 0, 0]);
  // AI import bez kľúča je vypnutý (žiadna simulácia)
  const cfg = await (await fetch(`${base}/api/partner/config`)).json();
  assert.equal(cfg.menuImport, false);
  assert.equal((await post(`/api/venue/${id}/menu/import`, { mimeType: 'application/pdf', data: 'eA==' }, auth)).status, 503);
  // menu naraz, chybná položka zastaví celé uloženie
  assert.equal((await post(`/api/venue/${id}/menu/bulk`, { items: [{ name: 'Gulasch', price: 'x' }] }, auth)).status, 400);
  const bulk = await (await post(`/api/venue/${id}/menu/bulk`, { items: [
    { category: 'Hauptspeisen', name: 'Gulasch', price: 12.9, allergens: ['a', 'Z', 'G'] },
    { category: 'Getränke', name: 'Almdudler', price: 3.6 }
  ] }, auth)).json();
  assert.equal(bulk.items.length, 2);
  assert.deepEqual(bulk.items[0].allergens, ['A', 'G']);
  const tables = await (await post(`/api/venue/${id}/tables`, { labels: ['1', '2'] }, auth)).json();
  const t = tables.tables[0];
  const menu = await (await fetch(`${base}/api/venues/${id}/menu`)).json();
  assert.equal(menu.ordering, true);
  const order = await post('/api/orders', { venueId: id, table: t.label, t: t.code, items: [{ id: bulk.items[0].id, qty: 2 }] },
    { 'x-user-id': '77777777-7777-4777-8777-777777777777' });
  assert.equal((await order.json()).order.total, 25.8);
  // nie je na mape cashbacku ani v overovaní bločkov
  const venues = await (await fetch(`${base}/api/venues`)).json();
  assert.equal(venues.venues.some((v: { id: string }) => v.id === id), false);
  const visit = await post('/api/verify-visit', { venueId: id, qrPayload: freshRksv(), imageBase64: 'x', ...inWirtshaus });
  assert.equal(visit.status, 404);
});

test('príkazy a otázky podniku: príkaz bez AI je vypnutý, otázka sa uloží, overené zmeny sa uložia', async () => {
  const reg = await (await post('/api/partner/register', { name: 'Feedback Bistro', email: 'f@example.at' })).json();
  const id = reg.venue.id;
  const auth = { authorization: `Bearer ${reg.token}` };
  assert.equal((await post(`/api/venue/${id}/command`, { text: 'zdraž pivo' }, auth)).status, 503);
  assert.equal((await post(`/api/venue/${id}/feedback`, { text: 'ok' })).status, 401);
  assert.equal((await post(`/api/venue/${id}/feedback`, { text: 'Chýba mi rozdelenie účtu.' }, auth)).status, 200);
  const mine = await (await fetch(`${base}/api/venue/${id}/feedback`, { headers: auth })).json();
  assert.equal(mine.items[0].text, 'Chýba mi rozdelenie účtu.');
  const all = await (await fetch(`${base}/api/admin/feedback`, { headers: { authorization: 'Bearer test-admin-token' } })).json();
  assert.equal(all.items[0].venueName, 'Feedback Bistro');
  // potvrdenie náhľadu (to isté, čo vráti /command)
  const add = await (await post(`/api/venue/${id}/command/apply`, { actions: [{ type: 'add', name: 'Toast', category: 'Snacks', price: 5 }] }, auth)).json();
  assert.equal(add.applied, 1);
  const toast = add.items.find((m: { name: string }) => m.name === 'Toast');
  const upd = await (await post(`/api/venue/${id}/command/apply`, { actions: [{ type: 'update', id: toast.id, price: 5.5, available: false }] }, auth)).json();
  assert.deepEqual([upd.items[0].price, upd.items[0].available], [5.5, false]);
  // zastaraný náhľad (položka už neexistuje) sa neuloží
  await fetch(`${base}/api/venue/${id}/menu/${toast.id}`, { method: 'DELETE', headers: auth });
  assert.equal((await post(`/api/venue/${id}/command/apply`, { actions: [{ type: 'update', id: toast.id, price: 6 }] }, auth)).status, 409);
});

test('prihlásenie: anonymný účet prevezme zariadenie, Google účet na novom telefóne zlúči body', async () => {
  const { setAuthVerifier, store } = await import('../server');
  // falošné tokeny len pre test: "anon:<uid>" alebo "perm:<uid>"
  setAuthVerifier(async (t) => {
    const [kind, uid] = t.split(':');
    return kind === 'anon' || kind === 'perm' ? { uid, anonymous: kind === 'anon' } : null;
  });
  try {
    const PHONE_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const PHONE_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const asUser = (device: string, token?: string) => ({ 'x-user-id': device, ...(token ? { 'x-firebase-token': token } : {}) });
    // telefón A: body bez účtu
    store.user(PHONE_A).wallet = 3;
    // neplatný token = 401
    assert.equal((await fetch(`${base}/api/me`, { headers: asUser(PHONE_A, 'zly') })).status, 401);
    // anonymné prihlásenie na A prevezme údaje zariadenia
    let me = await (await fetch(`${base}/api/me`, { headers: asUser(PHONE_A, 'anon:ua') })).json();
    assert.equal(me.wallet, 3);
    // ten istý účet sa stane trvalým (Google) – rovnaké uid
    me = await (await fetch(`${base}/api/me`, { headers: asUser(PHONE_A, 'perm:ua') })).json();
    assert.equal(me.wallet, 3);
    // telefón B: vlastné body aj anonymný účet, potom prihlásenie tým istým Google účtom
    store.user(PHONE_B).wallet = 2;
    await fetch(`${base}/api/me`, { headers: asUser(PHONE_B, 'anon:ub') });
    me = await (await fetch(`${base}/api/me`, { headers: asUser(PHONE_B, 'perm:ua') })).json();
    assert.equal(me.wallet, 5);
    // cudzí trvalý účet si zariadenie A už nezoberie
    me = await (await fetch(`${base}/api/me`, { headers: asUser(PHONE_A, 'perm:zlodej') })).json();
    assert.equal(me.wallet, 0);
    // bez tokenu funguje appka ako doteraz (kým nie je REQUIRE_AUTH)
    assert.equal((await fetch(`${base}/api/me`, { headers: asUser(PHONE_B) })).status, 200);
  } finally {
    setAuthVerifier(null);
  }
});

test('hra: truhlica raz denne, úloha za objednávku, rebríček s prezývkami, Stôl spolu', async () => {
  const G = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const h = { 'x-user-id': G };
  let g = await (await fetch(`${base}/api/game`, { headers: h })).json();
  assert.equal(g.chest.available, true);
  const c = await (await post('/api/game/chest', {}, h)).json();
  assert.ok(c.xp >= 10 && c.xp <= 40);
  assert.equal((await post('/api/game/chest', {}, h)).status, 409);
  // úloha „objednaj pri stole“ – až keď obsluha podá
  assert.equal((await post('/api/game/quests/order/claim', {}, h)).status, 409);
  const reg = await (await post('/api/partner/register', { name: 'Game Bar', email: 'g@example.at' })).json();
  const auth = { authorization: `Bearer ${reg.token}` };
  const menu = await (await post(`/api/venue/${reg.venue.id}/menu/bulk`, { items: [{ name: 'Cola', category: 'Drinks', price: 3 }] }, auth)).json();
  const t = (await (await post(`/api/venue/${reg.venue.id}/tables`, { labels: ['1'] }, auth)).json()).tables[0];
  const order = (u: string) => post('/api/orders', { venueId: reg.venue.id, table: '1', t: t.code, items: [{ id: menu.items[0].id, qty: 1 }] }, { 'x-user-id': u });
  const o1 = await (await order(G)).json();
  assert.equal(o1.socialXp, 0);
  await order('dddddddd-dddd-4ddd-8ddd-dddddddddddd');
  const o3 = await (await order('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')).json();
  assert.equal(o3.socialXp, 30);
  assert.equal(o3.socialGuests, 3);
  for (const s of ['accepted', 'served']) await post(`/api/venue/${reg.venue.id}/orders/${o1.order.id}`, { status: s }, auth);
  const q = await (await post('/api/game/quests/order/claim', {}, h)).json();
  assert.equal(q.xp, 50);
  assert.equal((await post('/api/game/quests/order/claim', {}, h)).status, 409);
  g = q.game;
  assert.equal(g.weekXp, c.xp + 30 + 20 + 50);
  // rebríček: prezývky, nie ID; skrytie
  const lb = await (await fetch(`${base}/api/game/leaderboard`, { headers: h })).json();
  assert.ok(lb.top.some((r: { me: boolean }) => r.me));
  assert.ok(!JSON.stringify(lb).includes(G));
  await post('/api/game/rank-visibility', { hide: true }, h);
  const lb2 = await (await fetch(`${base}/api/game/leaderboard`)).json();
  assert.equal(lb2.top.length, lb.top.length - 1);
});
