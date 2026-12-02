import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Store, type Visit } from '../server/store';
import { buildTrialReport, inTrial, renderTrialReportEmail, trialEnd, type VenueAccount } from '../server/billing';
import { runTrialJobs, type Mailer } from '../server/trial-jobs';

const tmpStore = () => new Store(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sp-bill-')), 'db.json'));

const account = (venueId: string, over: Partial<VenueAccount> = {}): VenueAccount => ({
  venueId, trialStart: '2026-09-01T00:00:00.000Z',
  contactName: 'Frau Huber', contactEmail: 'wirt@example.com', lang: 'de', ...over
});

function visit(venueId: string, userN: number, amount: number, isNewGuest: boolean, createdAt: string): Visit {
  const reward = Math.round(amount * (isNewGuest ? 10 : 5)) / 100;
  return {
    id: crypto.randomUUID(), userId: `u-${userN}`, venueId, receiptHash: crypto.randomUUID(), amount,
    reward, venueCost: reward, snackpotCost: 0, isNewGuest, happyHour: false, jackpot: false,
    status: 'verified', reason: 'ok', createdAt
  };
}

/** 30 hostí, každý 2 návštevy po 30 € počas skúšobnej doby */
function goodTrial(store: Store, venueId: string) {
  for (let u = 0; u < 30; u++) {
    store.recordVisit(visit(venueId, u, 30, true, '2026-09-15T12:00:00.000Z'), new Date('2026-09-15T12:00:00Z'));
    store.recordVisit(visit(venueId, u, 30, false, '2026-10-20T12:00:00.000Z'), new Date('2026-10-20T12:00:00Z'));
  }
}

const fakeMailer = () => {
  const sent: { to: string; subject: string }[] = [];
  const mailer: Mailer = { async send(m) { sent.push({ to: m.to, subject: m.subject }); } };
  return { sent, mailer };
};

test('skúšobná doba trvá 3 mesiace', () => {
  const a = account('demo-4');
  assert.equal(trialEnd(a).toISOString(), '2026-12-01T00:00:00.000Z');
  assert.ok(inTrial(a, new Date('2026-11-30T23:00:00Z')));
  assert.ok(!inTrial(a, new Date('2026-12-01T00:00:00Z')));
});

test('počas skúšobnej doby sa neúčtuje provízia', () => {
  const store = tmpStore();
  store.setVenueAccount(account('demo-4', { trialStart: new Date().toISOString() }));
  store.recordVisit(visit('demo-4', 1, 20, true, new Date().toISOString()));
  assert.equal(store.venueStats('demo-4').fees, 0);
});

test('report: tržby, budúci poplatok a porovnanie', () => {
  const store = tmpStore();
  goodTrial(store, 'demo-4');
  const a = account('demo-4');
  const stats = store.periodStats('demo-4', new Date(a.trialStart), new Date('2026-11-24T00:00:00Z'));
  assert.equal(stats.visits, 60);
  assert.equal(stats.newGuests, 30);
  assert.equal(stats.revenue, 1800);
  assert.equal(stats.revenueNewGuests, 900);
  const r = buildTrialReport('Demo Wirtshaus', a, stats, new Date('2026-11-24T00:00:00Z'));
  assert.equal(r.needsReview, false);
  // 5 % z tržieb, žiadny paušál
  assert.equal(r.monthlyFee, Math.round(r.monthlyRevenue * 0.05 * 100) / 100);
  assert.equal(r.revenuePerFeeEuro, 20);
  assert.equal(r.monthlyNet, Math.round((r.monthlyRevenue - r.monthlyCashback - r.monthlyFee) * 100) / 100);
  const mail = renderTrialReportEmail(r, a);
  assert.match(mail.subject, /Testphase/);
  assert.match(mail.text, /Frau Huber/);
  assert.match(mail.text, /1\.800,00/);
  assert.match(mail.html, /<table/);
  assert.match(mail.text, /Keine Monatsgebühr/);
  assert.match(mail.text, /5 %/);
  assert.doesNotMatch(mail.text, /0,50|Pauschale/);
});

test('provízia: objednávka cez appku + bloček toho istého účtu sa ráta raz', () => {
  const store = tmpStore();
  const at = (h: number) => new Date(Date.UTC(2026, 9, 10, h)).toISOString();
  const order = (userId: string, total: number, createdAt: string, status: 'served' | 'cancelled' = 'served') =>
    store.addOrder({ id: crypto.randomUUID(), number: 1, venueId: 'demo-4', table: '1', userId, lines: [], note: '', total, status, createdAt, updatedAt: createdAt });
  order('u-1', 40, at(12));
  order('u-2', 99, at(12), 'cancelled');
  store.recordVisit(visit('demo-4', 1, 40, true, at(13)), new Date(at(13))); // ten istý účet → nerátať
  store.recordVisit(visit('demo-4', 3, 25, true, at(13)), new Date(at(13))); // bez objednávky → rátať
  store.recordVisit(visit('demo-4', 1, 10, false, at(20)), new Date(at(20))); // o 8 h neskôr → nová návšteva
  const b = store.commissionBase('demo-4', new Date(at(0)), new Date(at(23)));
  assert.equal(b.orderRevenue, 40);
  assert.equal(b.base, 75);
});

test('report sa pripraví 7 dní pred koncom, iba raz, a pri zapnutom auto-sende sa odošle', async () => {
  const store = tmpStore();
  goodTrial(store, 'demo-4');
  store.setVenueAccount(account('demo-4'));
  const { sent, mailer } = fakeMailer();
  process.env.AUTO_SEND_TRIAL_REPORTS = 'true';
  try {
    assert.equal((await runTrialJobs(store, new Date('2026-11-20T00:00:00Z'), mailer)).length, 0); // ešte skoro
    assert.equal((await runTrialJobs(store, new Date('2026-11-25T00:00:00Z'), mailer)).length, 1);
    assert.equal((await runTrialJobs(store, new Date('2026-11-26T00:00:00Z'), mailer)).length, 0); // nie dvakrát
  } finally {
    delete process.env.AUTO_SEND_TRIAL_REPORTS;
  }
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'wirt@example.com');
  assert.equal(store.outbox('sent').length, 1);
});

test('bez zapnutého auto-sendu ostane report ako koncept', async () => {
  const store = tmpStore();
  goodTrial(store, 'demo-4');
  store.setVenueAccount(account('demo-4'));
  const { sent, mailer } = fakeMailer();
  await runTrialJobs(store, new Date('2026-11-25T00:00:00Z'), mailer);
  assert.equal(sent.length, 0);
  assert.equal(store.outbox('draft').length, 1);
});

test('slabé výsledky sa automaticky neposielajú – najprv posúdi človek', async () => {
  const store = tmpStore();
  store.recordVisit(visit('demo-1', 1, 15, true, '2026-09-10T12:00:00.000Z'));
  store.setVenueAccount(account('demo-1', { lang: 'sk' }));
  const { sent, mailer } = fakeMailer();
  process.env.AUTO_SEND_TRIAL_REPORTS = 'true';
  try {
    await runTrialJobs(store, new Date('2026-11-25T00:00:00Z'), mailer);
  } finally {
    delete process.env.AUTO_SEND_TRIAL_REPORTS;
  }
  assert.equal(sent.length, 0);
  const [m] = store.outbox('review');
  assert.match(m.subject, /skúšobnú dobu/);
  assert.match(m.note!, /nových hostí/);
});
