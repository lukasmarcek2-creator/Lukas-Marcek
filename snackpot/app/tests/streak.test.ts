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
  assert.deepEqual(store.streak(U, NOW), { weeks: 3, thisWeek: true });
});

test('séria: minulý týždeň áno, tento ešte nie → stále platí, ale je v ohrození', () => {
  const u = store.user(U);
  u.streakWeeks = 3; u.lastStreakWeek = '2026-W48';
  assert.deepEqual(store.streak(U, NOW), { weeks: 3, thisWeek: false });
});

test('séria: vynechaný celý týždeň → 0 (nezobrazuje sa stará séria)', () => {
  const u = store.user(U);
  u.streakWeeks = 7; u.lastStreakWeek = '2026-W47';
  assert.deepEqual(store.streak(U, NOW), { weeks: 0, thisWeek: false });
});

test('séria: prelom roka', () => {
  const u = store.user(U);
  u.streakWeeks = 2; u.lastStreakWeek = '2026-W53';
  assert.equal(store.streak(U, new Date('2027-01-06T12:00:00Z')).weeks, 2);
});
