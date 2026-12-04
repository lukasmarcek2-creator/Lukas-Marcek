import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeReward, isNextWeek, isoWeekKey, jackpotVenueId, localTime, referralCodeFor } from '../server/rewards';
import { VENUES } from '../src/data';

const venue = VENUES.find((v) => v.id === 'demo-4')!; // 5 %, nový 10 %, max 6 €, HH ut–št 14:30–17:00 ×2
const monday10 = new Date('2026-11-30T09:00:00Z'); // 10:00 vo Viedni, pondelok
const tuesday15 = new Date('2026-12-01T14:00:00Z'); // 15:00 vo Viedni, utorok

test('percento z účtu, vyššie pre nového hosťa', () => {
  assert.equal(computeReward({ amount: 40, venue, isNewGuest: false, now: monday10 }).reward, 2);
  assert.equal(computeReward({ amount: 40, venue, isNewGuest: true, now: monday10 }).reward, 4);
});

test('strop na návštevu – podnik nikdy nezaplatí viac', () => {
  const r = computeReward({ amount: 500, venue, isNewGuest: true, now: monday10 });
  assert.equal(r.reward, 6);
  assert.equal(r.venueCost, 6);
});

test('happy hour násobí percento', () => {
  const r = computeReward({ amount: 40, venue, isNewGuest: false, now: tuesday15 });
  assert.equal(r.happyHour, true);
  assert.equal(r.percent, 10);
  assert.equal(r.reward, 4);
});

test('jackpot doplatí Snackpot, nie podnik', () => {
  const r = computeReward({ amount: 40, venue, isNewGuest: false, now: monday10, jackpotVenueId: venue.id });
  assert.equal(r.venueCost, 2);
  assert.equal(r.snackpotCost, 2);
  assert.equal(r.reward, 4);
});

test('jackpot je pre daný deň vždy rovnaký podnik', () => {
  const partners = VENUES.filter((v) => v.isPartner);
  assert.equal(jackpotVenueId(partners, '2026-12-01'), jackpotVenueId(partners, '2026-12-01'));
});

test('časové pásmo Viedeň a týždne pre sériu', () => {
  assert.equal(localTime(tuesday15).hour, 15);
  assert.equal(localTime(tuesday15).weekday, 2);
  assert.equal(isoWeekKey('2026-12-01'), '2026-W49');
  assert.ok(isNextWeek('2026-W49', '2026-W50'));
  assert.ok(isNextWeek('2026-W53', '2027-W01'));
  assert.ok(!isNextWeek('2026-W48', '2026-W50'));
});

test('kód pre kamaráta je stabilný a čitateľný', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  assert.equal(referralCodeFor(id), referralCodeFor(id));
  assert.match(referralCodeFor(id), /^[A-HJ-NP-Z2-9]{6}$/);
});
