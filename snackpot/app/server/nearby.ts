// Skutočné gastro podniky v okolí z OpenStreetMap (Overpass API).
// Zobrazujú sa ako „zatiaľ nie partner“ – nikdy nie ako partner bez zmluvy.
// Dáta © OpenStreetMap contributors (ODbL) – atribúcia je na mape.
import { VENUES } from '../src/data';

export interface NearbyVenue {
  id: string; // osm:node/123
  name: string;
  category: string;
  lat: number;
  lng: number;
  isPartner: false;
}

const OVERPASS = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter';
const CACHE_MS = 24 * 36e5;
const cache = new Map<string, { at: number; data: NearbyVenue[] }>();

const LABEL: Record<string, string> = {
  restaurant: 'Reštaurácia', cafe: 'Kaviareň', bar: 'Bar', pub: 'Pub', fast_food: 'Bistro', biergarten: 'Biergarten', ice_cream: 'Zmrzlina'
};

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Prevod odpovede Overpass na podniky; partnerov (podľa mena) vynechá, aby neboli dvakrát. */
export function parseOverpass(json: { elements?: any[] }): NearbyVenue[] {
  const partners = new Set(VENUES.filter((v) => v.isPartner).map((v) => norm(v.name)));
  const seen = new Set<string>();
  const out: NearbyVenue[] = [];
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!t.name || typeof lat !== 'number' || typeof lng !== 'number') continue;
    const key = norm(t.name);
    if (partners.has(key) || seen.has(key)) continue;
    seen.add(key);
    const cuisine = t.cuisine ? String(t.cuisine).split(';')[0].replace(/_/g, ' ') : '';
    out.push({
      id: `osm:${el.type}/${el.id}`,
      name: String(t.name).slice(0, 80),
      category: [LABEL[t.amenity] ?? 'Gastro', cuisine].filter(Boolean).join(' · '),
      lat, lng, isPartner: false
    });
  }
  return out;
}

export async function fetchNearby(lat: number, lng: number, radius = 1200, fetcher: typeof fetch = fetch): Promise<NearbyVenue[]> {
  // ~100 m mriežka – susedné dopyty zdieľajú cache a Overpass nezahltíme
  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${radius}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const q = `[out:json][timeout:20];nwr["amenity"~"^(restaurant|cafe|bar|pub|fast_food|biergarten|ice_cream)$"]["name"](around:${radius},${lat},${lng});out center tags 80;`;
  const res = await fetcher(OVERPASS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'snackpot.eu/1.0' },
    body: 'data=' + encodeURIComponent(q),
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const data = parseOverpass(await res.json());
  cache.set(key, { at: Date.now(), data });
  return data;
}
