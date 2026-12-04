import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chestReward, chestStreak, leagueFor, nickFor, prevDay, socialGroup } from '../server/game';

test('séria truhlice počíta dni v rade a bonus má strop', () => {
  assert.equal(prevDay('2026-03-01'), '2026-02-28');
  assert.equal(chestStreak(['2026-12-01', '2026-12-02', '2026-12-03'], '2026-12-03'), 3);
  assert.equal(chestStreak(['2026-12-01', '2026-12-03'], '2026-12-03'), 1);
  assert.equal(chestStreak([], '2026-12-03'), 0);
  const fixed = (a: number) => a; // vždy minimum
  assert.equal(chestReward(1, fixed), 10);
  assert.equal(chestReward(3, fixed), 20);
  assert.equal(chestReward(30, fixed), 40);
});

test('ligy podľa týždenných XP', () => {
  assert.deepEqual(leagueFor(0), { id: 'bronze', next: 200 });
  assert.deepEqual(leagueFor(499), { id: 'silver', next: 500 });
  assert.deepEqual(leagueFor(5000), { id: 'diamond', next: null });
});

test('prezývka je stabilná a nevyzradí ID', () => {
  const n = nickFor('11111111-1111-4111-8111-111111111111');
  assert.deepEqual(n, nickFor('11111111-1111-4111-8111-111111111111'));
  assert.ok(n[0] < 16 && n[1] < 16 && n[2] >= 10 && n[2] < 100);
});

test('Stôl spolu: až 3 rôzni hostia do 30 min, každý raz', () => {
  const now = Date.parse('2026-12-02T18:30:00Z');
  const at = (min: number) => new Date(now - min * 60_000).toISOString();
  const o = (userId: string, min: number, extra = {}) => ({ userId, createdAt: at(min), status: 'new', ...extra });
  assert.equal(socialGroup([o('a', 5), o('a', 3), o('b', 2)], now), null);
  assert.equal(socialGroup([o('a', 40), o('b', 5), o('c', 1)], now), null); // a je mimo okna
  assert.equal(socialGroup([o('a', 5), o('b', 4), o('c', 1, { status: 'cancelled' })], now), null);
  assert.deepEqual(socialGroup([o('a', 5), o('b', 4), o('c', 1)], now), ['a', 'b', 'c']);
  assert.deepEqual(socialGroup([o('a', 5, { social: true }), o('b', 4, { social: true }), o('c', 3, { social: true }), o('d', 1)], now), ['d']);
});
