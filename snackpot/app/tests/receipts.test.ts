import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localReceiptTime, parseReceipt, verifyReceipt } from '../server/receipts';
import { VENUES } from '../src/data';

const now = new Date('2026-12-01T13:00:00');
const at = VENUES.find((v) => v.id === 'demo-4')!;
const sk = VENUES.find((v) => v.id === 'demo-1')!;
const rksv = (kassa: string, date: string) =>
  `_R1-AT1_${kassa}_Beleg-1_${date}_18,90_5,50_0,00_0,00_0,00_MSt3_Zert-1_SigPrev_sigXYZ`;

test('RKSV: suma sa spočíta zo všetkých daňových skupín', () => {
  assert.equal(parseReceipt(rksv('DEMO-KASSA-1', '2026-12-01T12:30:00'))?.amount, 24.4);
});

test('RKSV: čerstvý bloček z pokladnice podniku je overený', async () => {
  assert.equal((await verifyReceipt(rksv('DEMO-KASSA-1', '2026-12-01T12:30:00'), at, now)).status, 'verified');
});

test('RKSV: bloček z inej pokladnice je zamietnutý', async () => {
  assert.equal((await verifyReceipt(rksv('CUDZIA', '2026-12-01T12:30:00'), at, now)).status, 'rejected');
});

test('RKSV: starý bloček je zamietnutý', async () => {
  assert.equal((await verifyReceipt(rksv('DEMO-KASSA-1', '2026-11-20T12:30:00'), at, now)).status, 'rejected');
});

test('e-Kasa online ID bez nakonfigurovaného overenia → čaká (nič sa nepripíše)', async () => {
  const r = await verifyReceipt('https://x/O-0123456789ABCDEF0123456789ABCDEF', sk, now);
  assert.equal(r.status, 'pending');
});

test('ľubovoľný text / iný QR kód je zamietnutý', async () => {
  assert.equal((await verifyReceipt('https://instagram.com/foo', sk, now)).status, 'rejected');
  assert.equal((await verifyReceipt('OKP-2026-88412-SK-EKASA', sk, now)).status, 'rejected');
});

test('čas na bločku je rakúsky miestny čas (zima +1 h, leto +2 h), nie UTC', () => {
  assert.equal(localReceiptTime('2026-12-01T12:30:00').toISOString(), '2026-12-01T11:30:00.000Z');
  assert.equal(localReceiptTime('2026-07-01T12:30:00').toISOString(), '2026-07-01T10:30:00.000Z');
  // prechod na zimný čas (25. 10. 2026)
  assert.equal(localReceiptTime('2026-10-25T04:00:00').toISOString(), '2026-10-25T03:00:00.000Z');
});

test('RKSV: bloček spred 5 minút (miestny čas) nie je „z budúcnosti“ ani na serveri v UTC', async () => {
  const issued = new Date('2026-12-01T11:55:00Z'); // 12:55 vo Viedni
  const r = await verifyReceipt(rksv('DEMO-KASSA-1', '2026-12-01T12:55:00'), at, new Date(issued.getTime() + 5 * 60_000));
  assert.equal(r.status, 'verified', r.reason);
});

test('RKSV: upravený podpis neurobí z bločku nový (rovnaký kľúč)', () => {
  const a = parseReceipt(rksv('DEMO-KASSA-1', '2026-12-01T12:30:00'));
  const b = parseReceipt(rksv('DEMO-KASSA-1', '2026-12-01T12:30:00').replace('sigXYZ', 'sigINE'));
  assert.equal(a?.uniqueKey, b?.uniqueKey);
});
