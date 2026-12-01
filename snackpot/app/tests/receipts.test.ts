import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReceipt, verifyReceipt } from '../server/receipts';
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
