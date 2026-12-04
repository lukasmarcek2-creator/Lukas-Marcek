import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { CALL_TTL_MS, DONE_VISIBLE_MS, TableCalls } from '../server/tableCalls';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-calls-'));
process.env.DATA_FILE = path.join(tmp, 'db.json');
process.env.ADMIN_TOKEN = 'test-admin-token';
const { app } = await import('../server');
const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const GUEST = { 'x-user-id': '77777777-7777-4777-8777-777777777777' };
const GUEST2 = { 'x-user-id': '88888888-8888-4888-8888-888888888888' };
const call = (method: string, p: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(base + p, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });

let staff: Record<string, string> = {};
let other: Record<string, string> = {};
let t3 = { label: '', code: '' };

test('príprava: podnik má stoly', async () => {
  const admin = { authorization: 'Bearer test-admin-token' };
  staff = { authorization: `Bearer ${(await (await call('POST', '/api/admin/venue-token', { venueId: 'demo-4' }, admin)).json()).token}` };
  other = { authorization: `Bearer ${(await (await call('POST', '/api/admin/venue-token', { venueId: 'demo-1' }, admin)).json()).token}` };
  const tables = (await (await call('POST', '/api/venue/demo-4/tables', { labels: ['3', '4'] }, staff)).json()).tables;
  t3 = tables.find((t: { label: string }) => t.label === '3');
});

test('bez platného QR kódu stola sa obsluha privolať nedá', async () => {
  const r = await call('POST', '/api/venues/demo-4/calls', { table: '3', t: 'zly', kind: 'bill' }, GUEST);
  assert.equal(r.status, 403);
  assert.equal((await call('GET', '/api/venues/demo-4/calls?table=3&t=zly')).status, 403);
});

test('neznámy druh požiadavky je odmietnutý', async () => {
  const r = await call('POST', '/api/venues/demo-4/calls', { table: '3', t: t3.code, kind: 'beer' }, GUEST);
  assert.equal(r.status, 400);
  assert.equal((await r.json()).code, 'call_kind');
});

test('hosť požiada o účet, obsluha to vidí; druhé ťuknutie nevytvorí duplikát', async () => {
  const r = await call('POST', '/api/venues/demo-4/calls', { table: '3', t: t3.code, kind: 'bill' }, GUEST);
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.call.kind, 'bill');
  assert.equal(d.call.table, '3');
  assert.equal(d.call.userId, undefined, 'hosťovi sa neposiela ID iných hostí');
  // kamarát pri tom istom stole ťukne tiež
  const again = await (await call('POST', '/api/venues/demo-4/calls', { table: '3', t: t3.code, kind: 'bill' }, GUEST2)).json();
  assert.equal(again.call.id, d.call.id);

  const list = await (await call('GET', '/api/venue/demo-4/orders', undefined, staff)).json();
  assert.equal(list.calls.filter((c: { table: string }) => c.table === '3').length, 1);
  // iný podnik výzvu nevidí
  const foreign = await (await call('GET', '/api/venue/demo-1/orders', undefined, other)).json();
  assert.equal(foreign.calls.length, 0);
});

test('obsluha výzvu vybaví; hosť vidí, že ju prevzala', async () => {
  const open = (await (await call('GET', '/api/venue/demo-4/orders', undefined, staff)).json()).calls;
  const id = open[0].id;
  // cudzí podnik ju vybaviť nemôže
  assert.equal((await call('POST', `/api/venue/demo-1/calls/${id}/done`, {}, other)).status, 404);
  const r = await call('POST', `/api/venue/demo-4/calls/${id}/done`, {}, staff);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).calls.length, 0);
  const guest = await (await call('GET', `/api/venues/demo-4/calls?table=3&t=${t3.code}`)).json();
  assert.equal(guest.calls.length, 1);
  assert.ok(guest.calls[0].doneAt);
});

test('bez prístupového kódu podniku sa výzva vybaviť nedá', async () => {
  assert.equal((await call('POST', '/api/venue/demo-4/calls/x/done', {})).status, 401);
});

test('limit: najviac 10 privolaní za hodinu na hosťa', async () => {
  const g = { 'x-user-id': '99999999-9999-4999-8999-999999999999' };
  let last = 0;
  for (let i = 0; i < 11; i++) {
    last = (await call('POST', '/api/venues/demo-4/calls', { table: '3', t: t3.code, kind: 'help' }, g)).status;
  }
  assert.equal(last, 429);
});

test('čas prípravy: zadáva ho len podnik, hosť ho vidí v menu', async () => {
  assert.equal((await (await call('GET', '/api/venues/demo-4/menu')).json()).prepMinutes, null);
  assert.equal((await call('POST', '/api/venue/demo-4/prep-time', { minutes: 20 })).status, 401);
  const bad = await call('POST', '/api/venue/demo-4/prep-time', { minutes: 500 }, staff);
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, 'prep_range');
  assert.equal((await (await call('POST', '/api/venue/demo-4/prep-time', { minutes: 20 }, staff)).json()).prepMinutes, 20);
  assert.equal((await (await call('GET', '/api/venues/demo-4/menu')).json()).prepMinutes, 20);
  await call('POST', '/api/venue/demo-4/prep-time', { minutes: null }, staff);
  assert.equal((await (await call('GET', '/api/venues/demo-4/menu')).json()).prepMinutes, null);
});

test('TableCalls: výzvy po čase zmiznú', () => {
  const c = new TableCalls();
  const t0 = Date.parse('2026-12-04T18:00:00Z');
  const a = c.add('v', '1', 'help', 'u', t0)!;
  assert.ok(a.created);
  assert.equal(c.open('v', t0 + 1000).length, 1);
  assert.equal(c.open('v', t0 + CALL_TTL_MS + 1).length, 0, 'nevybavená výzva po 30 min zmizne');

  const b = c.add('v', '2', 'bill', 'u', t0)!;
  c.done('v', b.call.id, t0 + 1000);
  assert.equal(c.open('v', t0 + 2000).length, 0);
  assert.equal(c.forTable('v', '2', t0 + 2000).length, 1, 'hosť ešte chvíľu vidí „prevzaté“');
  assert.equal(c.forTable('v', '2', t0 + 1000 + DONE_VISIBLE_MS + 1).length, 0);
  // po vybavení sa dá zavolať znova
  assert.ok(c.add('v', '2', 'bill', 'u', t0 + 3000)!.created);
});
