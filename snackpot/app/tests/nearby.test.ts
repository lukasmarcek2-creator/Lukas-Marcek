import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchNearby, parseOverpass } from '../server/nearby';

const fixture = {
  elements: [
    { type: 'node', id: 1, lat: 47.711, lon: 13.62, tags: { amenity: 'restaurant', name: 'Gasthaus Zum Test', cuisine: 'austrian;regional' } },
    { type: 'way', id: 2, center: { lat: 47.712, lon: 13.621 }, tags: { amenity: 'cafe', name: 'Café Beispiel' } },
    { type: 'node', id: 3, lat: 47.713, lon: 13.622, tags: { amenity: 'bar' } }, // bez mena → vynechať
    { type: 'node', id: 4, lat: 47.714, lon: 13.623, tags: { amenity: 'restaurant', name: 'Demo Wirtshaus Bad Ischl' } }, // partner → vynechať
    { type: 'node', id: 5, lat: 47.715, lon: 13.624, tags: { amenity: 'cafe', name: 'Café  Beispiel' } } // duplicita
  ]
};

test('OSM podniky: bez mena, partneri a duplicity sa vynechajú; nikdy nie sú partner', () => {
  const v = parseOverpass(fixture);
  assert.deepEqual(v.map((x) => x.name), ['Gasthaus Zum Test', 'Café Beispiel']);
  assert.equal(v[0].category, 'Reštaurácia · austrian');
  assert.equal(v[1].lat, 47.712);
  assert.ok(v.every((x) => x.isPartner === false));
});

test('výsledky z Overpass sa cachujú (ten istý okruh = 1 dopyt)', async () => {
  let calls = 0;
  const fake = (async () => { calls++; return new Response(JSON.stringify(fixture)); }) as unknown as typeof fetch;
  await fetchNearby(48.1001, 17.1001, 1200, fake);
  await fetchNearby(48.1002, 17.1004, 1200, fake);
  assert.equal(calls, 1);
});
