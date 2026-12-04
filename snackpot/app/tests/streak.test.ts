import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../server/store';

const store = new Store(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-streak-')), 'db.json'));
const U = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
// štvrtok 3. 12. 2026 = týždeň 2026-W49
const NOW = new Date('2026-12-03T12:00:00Z');

test('séria: tento týždeň splnená', () => {
  const u = store.user(U);
  u.streakWeeks = 3; u.lastStreakWeek = '2026-W49';
  assert.equal(store.streak(U, NOW).weeks, 3); assert.equal(store.streak(U, NOW).thisWeek, true);
});

test('séria: minulý týždeň áno, tento ešte nie → stále platí, ale je v ohrození', () => {
  const u = store.user(U);
  u.streakWeeks = 3; u.lastStreakWeek = '2026-W48';
  assert.equal(store.streak(U, NOW).weeks, 3); assert.equal(store.streak(U, NOW).thisWeek, false);
});

test('séria: vynechané 2 týždne → 0 (nezobrazuje sa stará séria, ochrana kryje len 1)', () => {
  const u = store.user(U);
  u.streakWeeks = 7; u.lastStreakWeek = '2026-W46';
  assert.equal(store.streak(U, NOW).weeks, 0);
});

test('séria: prelom roka', () => {
  const u = store.user(U);
  u.streakWeeks = 2; u.lastStreakWeek = '2026-W53';
  assert.equal(store.streak(U, new Date('2027-01-06T12:00:00Z')).weeks, 2);
});

test('ochrana série: jeden vynechaný týždeň sa odpustí, druhý do 4 týždňov už nie', async () => {
  const { BONUS, weeksBetween } = await import('../server/rewards');
  assert.equal(weeksBetween('2026-W52', '2027-W01'), 2, 'rok 2026 má 53 týždňov');
  assert.equal(weeksBetween('2026-W48', '2026-W49'), 1);
  const V = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const u = store.user(V);
  u.streakWeeks = 5; u.lastStreakWeek = '2026-W47'; u.freezeWeeks = [];
  // W48 vynechaný, teraz W49: séria platí vďaka ochrane
  assert.deepEqual(store.streak(V, NOW), { weeks: 5, thisWeek: false, freezeAvailable: true, covered: true });
  // ochrana už použitá pred 2 týždňami → tentoraz nie
  u.freezeWeeks = ['2026-W46'];
  assert.equal(store.streak(V, NOW).weeks, 0);
  assert.equal(store.streak(V, NOW).freezeAvailable, false);
  // po 4 týždňoch je znova k dispozícii
  u.freezeWeeks = ['2026-W44'];
  assert.equal(store.streak(V, NOW).weeks, 5);
  assert.ok(BONUS.freezeEveryWeeks === 4);
});

test('návštevy: ochrana sa použije pri pripísaní, míľnik 4 týždňov dá bonus', () => {
  const W = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  let n = 0;
  const visit = (iso: string) => {
    const v = {
      id: `v${++n}`, userId: W, venueId: 'demo-1', receiptHash: `h${n}`, amount: 20, reward: 1, venueCost: 1, snackpotCost: 0,
      isNewGuest: false, happyHour: false, jackpot: false, status: 'verified' as const, reason: '', createdAt: iso
    };
    const bonuses = store.recordVisit(v, new Date(iso));
    return { v, bonuses };
  };
  visit('2026-11-11T12:00:00Z'); // W46
  visit('2026-11-18T12:00:00Z'); // W47
  // W48 vynechaný
  const third = visit('2026-12-02T12:00:00Z'); // W49
  assert.equal(third.v.streakFreeze, true);
  assert.equal(store.user(W).streakWeeks, 3);
  const fourth = visit('2026-12-09T12:00:00Z'); // W50 → 4 týždne
  assert.equal(store.user(W).streakWeeks, 4);
  assert.ok(fourth.bonuses.some((b) => b.type === 'streak'), 'míľnik 4 týždňov = bonus série');
  // znova vynechaný týždeň do 4 týždňov → séria sa začne odznova
  const sixth = visit('2026-12-23T12:00:00Z'); // W52 (W51 vynechaný)
  assert.equal(sixth.v.streakFreeze, undefined);
  assert.equal(store.user(W).streakWeeks, 1);
});
