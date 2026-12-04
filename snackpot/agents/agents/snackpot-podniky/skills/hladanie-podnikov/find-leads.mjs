#!/usr/bin/env node
// Snackpot Lead Finder
// Nájde reštaurácie, kaviarne, bary a bistrá v zadanom meste z verejných dát
// OpenStreetMap (Overpass API), ohodnotí ich ako potenciálnych B2B partnerov
// a uloží výsledok do leads/<mesto>.csv a leads/<mesto>.json.
//
// Použitie:
//   node find-leads.mjs "Bratislava"
//   node find-leads.mjs "Wien" --limit 300
//
// Dáta: © OpenStreetMap contributors (ODbL). Žiadne osobné údaje – len verejné
// údaje o prevádzkach (názov, adresa, web, telefón firmy).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const AMENITIES = ['restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'biergarten'];

// Prevádzky, ktoré už sú partneri (alebo s nimi už prebieha rozhovor) – nevracať ich.
const EXISTING_PARTNERS_FILE = path.join(here, 'existing-partners.txt');

function parseArgs(argv) {
  const args = { city: argv[2], limit: 200 };
  const i = argv.indexOf('--limit');
  if (i > -1) args.limit = Number(argv[i + 1]) || 200;
  return args;
}

function loadExistingPartners() {
  if (!fs.existsSync(EXISTING_PARTNERS_FILE)) return new Set();
  return new Set(
    fs.readFileSync(EXISTING_PARTNERS_FILE, 'utf8')
      .split('\n').map((l) => l.trim().toLowerCase()).filter(Boolean)
  );
}

async function fetchVenues(city) {
  const query = `
[out:json][timeout:90];
area["name"="${city.replace(/"/g, '')}"]["boundary"="administrative"]->.a;
(
  nwr["amenity"~"^(${AMENITIES.join('|')})$"](area.a);
);
out center tags;`;
  const res = await fetch(OVERPASS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'snackpot-lead-finder/1.0' },
    body: 'data=' + encodeURIComponent(query)
  });
  if (!res.ok) throw new Error(`Overpass API vrátilo ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return json.elements || [];
}

// Skóre 0–100: čím vyššie, tým lepší kandidát na partnerstvo.
function scoreVenue(tags) {
  let score = 20;
  const reasons = [];
  if (tags.website || tags['contact:website']) { score += 20; reasons.push('má web'); }
  if (tags.phone || tags['contact:phone']) { score += 15; reasons.push('má telefón'); }
  if (tags.email || tags['contact:email']) { score += 10; reasons.push('má firemný e-mail'); }
  if (tags.opening_hours) { score += 10; reasons.push('zverejnené otváracie hodiny'); }
  if (tags.cuisine) { score += 5; reasons.push(`kuchyňa: ${tags.cuisine}`); }
  if (['restaurant', 'pub', 'biergarten'].includes(tags.amenity)) { score += 10; reasons.push('vyššia útrata na návštevu'); }
  // Reťazce majú centrálne rozhodovanie – ťažší predaj pre malý startup.
  if (tags.brand || tags['brand:wikidata']) { score -= 25; reasons.push('reťazec (ťažší predaj)'); }
  return { score: Math.max(0, Math.min(100, score)), reasons };
}

function toLead(el) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  const address = [t['addr:street'], t['addr:housenumber'], t['addr:postcode'], t['addr:city']]
    .filter(Boolean).join(' ');
  const { score, reasons } = scoreVenue(t);
  return {
    osm_id: `${el.type}/${el.id}`,
    name: t.name,
    type: t.amenity,
    cuisine: t.cuisine || '',
    address,
    lat, lng,
    website: t.website || t['contact:website'] || '',
    phone: t.phone || t['contact:phone'] || '',
    email: t.email || t['contact:email'] || '',
    opening_hours: t.opening_hours || '',
    score,
    score_reasons: reasons.join('; '),
    status: 'new' // new → contacted → meeting → partner / rejected
  };
}

function toCsv(rows) {
  const cols = Object.keys(rows[0] || { name: '' });
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

async function main() {
  const { city, limit } = parseArgs(process.argv);
  if (!city) {
    console.error('Použitie: node find-leads.mjs "<Mesto>" [--limit N]');
    process.exit(1);
  }
  console.log(`🔎 Hľadám gastro prevádzky v meste ${city}…`);
  const existing = loadExistingPartners();
  const elements = await fetchVenues(city);

  const seen = new Set();
  const leads = elements
    .filter((el) => el.tags?.name)
    .map(toLead)
    .filter((l) => {
      const key = l.name.toLowerCase();
      if (existing.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const outDir = path.join(here, 'leads');
  fs.mkdirSync(outDir, { recursive: true });
  const slug = city.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  fs.writeFileSync(path.join(outDir, `${slug}.json`), JSON.stringify(leads, null, 2));
  fs.writeFileSync(path.join(outDir, `${slug}.csv`), toCsv(leads));

  console.log(`✅ ${elements.length} prevádzok nájdených, ${leads.length} leadov uložených do leads/${slug}.csv`);
  console.log('Top 10:');
  for (const l of leads.slice(0, 10)) console.log(`  ${String(l.score).padStart(3)}  ${l.name} (${l.type}) ${l.address}`);
}

main().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
