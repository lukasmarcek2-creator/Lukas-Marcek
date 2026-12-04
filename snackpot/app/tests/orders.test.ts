import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-orders-'));
process.env.DATA_FILE = path.join(tmp, 'db.json');
process.env.ADMIN_TOKEN = 'test-admin-token';
const { app } = await import('../server');
const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const GUEST = { 'x-user-id': '66666666-6666-4666-8666-666666666666' };
const call = (method: string, p: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(base + p, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });

let venueAuth: Record<string, string> = {};
let otherAuth: Record<string, string> = {};
let table5 = { label: '', code: '' };

test('podnik nastaví stoly; každý dostane tajný kód, existujúce si ho nechajú', async () => {
  const admin = { authorization: 'Bearer test-admin-token' };
  venueAuth = { authorization: `Bearer ${(await (await call('POST', '/api/admin/venue-token', { venueId: 'demo-4' }, admin)).json()).token}` };
  otherAuth = { authorization: `Bearer ${(await (await call('POST', '/api/admin/venue-token', { venueId: 'demo-1' }, admin)).json()).token}` };
  const t1 = (await (await call('POST', '/api/venue/demo-4/tables', { labels: ['1', '5', 'Terasa 2'] }, venueAuth)).json()).tables;
  assert.equal(t1.length, 3);
  table5 = t1.find((t: { label: string }) => t.label === '5');
  assert.ok(table5.code.length >= 10);
  const t2 = (await (await call('POST', '/api/venue/demo-4/tables', { labels: ['5', '6'] }, venueAuth)).json()).tables;
  assert.equal(t2.find((t: { label: string }) => t.label === '5').code, table5.code);
});

test('verejné menu obsahuje len dostupné položky', async () => {
  const d = await (await call('GET', '/api/venues/demo-4/menu')).json();
  assert.ok(d.items.length >= 5);
  assert.equal(d.ordering, true);
});

test('bez správneho kódu stola sa objednať nedá', async () => {
  const r = await call('POST', '/api/orders', { venueId: 'demo-4', table: '5', t: 'zly-kod', items: [{ id: 'w2', qty: 1 }] }, GUEST);
  assert.equal(r.status, 403);
});

test('sumu počíta server z menu, nie z požiadavky', async () => {
  const r = await call('POST', '/api/orders', {
    venueId: 'demo-4', table: '5', t: table5.code, total: 0.01, note: 'bez cibule',
    items: [{ id: 'w2', qty: 2, price: 0.01 }, { id: 'w5', qty: 1 }]
  }, GUEST);
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.order.total, 38.7); // 2 × 16,90 + 4,90
  assert.equal(d.order.table, '5');
  assert.equal(d.order.status, 'new');
  assert.equal(d.order.note, 'bez cibule');
});

test('neplatné množstvo a neexistujúca položka sú odmietnuté', async () => {
  assert.equal((await call('POST', '/api/orders', { venueId: 'demo-4', table: '5', t: table5.code, items: [{ id: 'w2', qty: 0 }] }, GUEST)).status, 400);
  assert.equal((await call('POST', '/api/orders', { venueId: 'demo-4', table: '5', t: table5.code, items: [{ id: 'neexistuje', qty: 1 }] }, GUEST)).status, 400);
});

test('nedostupná položka sa objednať nedá, hosť ju vidí ako nedostupnú', async () => {
  await call('POST', '/api/venue/demo-4/menu', { id: 'w4', available: false }, venueAuth);
  const r = await call('POST', '/api/orders', { venueId: 'demo-4', table: '5', t: table5.code, items: [{ id: 'w4', qty: 1 }] }, GUEST);
  assert.equal(r.status, 400);
  const pub = await (await call('GET', '/api/venues/demo-4/menu')).json();
  assert.equal(pub.items.find((i: { id: string }) => i.id === 'w4')?.available, false);
});

test('obsluha vidí objednávku a mení stav len povolenými krokmi; iný podnik nie', async () => {
  const list = (await (await call('GET', '/api/venue/demo-4/orders', undefined, venueAuth)).json()).orders;
  const o = list[0];
  assert.equal((await call('GET', '/api/venue/demo-4/orders', undefined, otherAuth)).status, 401);
  assert.equal((await call('POST', `/api/venue/demo-1/orders/${o.id}`, { status: 'accepted' }, otherAuth)).status, 404);
  assert.equal((await call('POST', `/api/venue/demo-4/orders/${o.id}`, { status: 'served' }, venueAuth)).status, 409); // new → served nie
  assert.equal((await call('POST', `/api/venue/demo-4/orders/${o.id}`, { status: 'accepted' }, venueAuth)).status, 200);
  // hosť už nemôže zrušiť prijatú objednávku
  assert.equal((await call('POST', `/api/orders/${o.id}/cancel`, {}, GUEST)).status, 409);
  assert.equal((await call('POST', `/api/venue/demo-4/orders/${o.id}`, { status: 'served' }, venueAuth)).status, 200);
  const mine = (await (await call('GET', '/api/orders/mine', undefined, GUEST)).json()).orders;
  assert.equal(mine[0].status, 'served');
});

test('podnik upraví menu: pridá, zmení cenu, zmaže', async () => {
  const added = (await (await call('POST', '/api/venue/demo-4/menu', { name: 'Apfelstrudel', price: 6.5, category: 'Desserts' }, venueAuth)).json()).item;
  const changed = (await (await call('POST', '/api/venue/demo-4/menu', { id: added.id, price: 6.9 }, venueAuth)).json()).item;
  assert.equal(changed.price, 6.9);
  assert.equal(changed.name, 'Apfelstrudel');
  assert.equal((await call('POST', '/api/venue/demo-4/menu', { name: '', price: 1 }, venueAuth)).status, 400);
  assert.equal((await call('DELETE', `/api/venue/demo-4/menu/${added.id}`, undefined, venueAuth)).status, 200);
});

test('najviac 3 otvorené objednávky na zariadenie', async () => {
  const g = { 'x-user-id': '77777777-7777-4777-8777-777777777777' };
  const order = () => call('POST', '/api/orders', { venueId: 'demo-4', table: '5', t: table5.code, items: [{ id: 'w1', qty: 1 }] }, g);
  for (let i = 0; i < 3; i++) assert.equal((await order()).status, 200);
  assert.equal((await order()).status, 429);
});
