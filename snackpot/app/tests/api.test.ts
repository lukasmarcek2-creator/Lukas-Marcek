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
  assert.equal(data.credited, 2);
  assert.equal(data.wallet, 2);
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
  assert.equal(saved.users[USER].wallet, 2);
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
