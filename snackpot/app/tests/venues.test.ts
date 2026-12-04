import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMenuDraft, rateLimiter, validateRegistration } from '../server/venues';

test('návrh menu z odpovede modelu prejde kontrolou položiek', () => {
  const text = 'tu je: {"items":[{"category":"Suppen","name":"Frittatensuppe","price":"4,90 €","allergens":["A","C","X"]},{"name":"Bez ceny"},{"category":"Getränke","name":"Bier 0,5 l","price":4.9,"description":""}]}';
  const items = parseMenuDraft(text, 'v1');
  assert.equal(items.length, 2);
  assert.equal(items[0].price, 4.9);
  assert.deepEqual(items[0].allergens, ['A', 'C']);
  assert.equal(items[1].sort, 1);
  assert.deepEqual(parseMenuDraft('nič', 'v1'), []);
  assert.deepEqual(parseMenuDraft('{"items": "x"}', 'v1'), []);
});

test('registrácia: povinný názov a e-mail, poloha voliteľná', () => {
  assert.ok('error' in validateRegistration({ name: 'A', email: 'a@b.at' }));
  assert.ok('error' in validateRegistration({ name: 'Café', email: 'nope' }));
  const v = validateRegistration({ name: 'Café Žltý Dom', email: 'a@b.at', lat: 0, lng: 0 });
  assert.ok(!('error' in v));
  if (!('error' in v)) {
    assert.match(v.id, /^cafe-zlty-dom-/);
    assert.equal(v.isPartner, false);
    assert.equal(v.cashbackPercent, 0);
    assert.equal(v.lang, 'de');
  }
});

test('limit pokusov', () => {
  const ok = rateLimiter(2, 1000);
  assert.equal(ok('ip', 0), true);
  assert.equal(ok('ip', 10), true);
  assert.equal(ok('ip', 20), false);
  assert.equal(ok('ip', 1500), true);
});
