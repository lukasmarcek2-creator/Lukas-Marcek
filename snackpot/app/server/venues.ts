// Samoobslužná registrácia prevádzky a import menu z PDF/fotky.
// Zaregistrovaný podnik môže hneď prijímať objednávky zo stola. Cashback (overovanie
// bločkov) sa zapne až po kontrole človekom – vtedy sa doplnia kódy pokladníc.
import crypto from 'node:crypto';
import type { Venue } from '../src/data';
import { validateMenuItem, type MenuItem } from './orders';

export interface RegisteredVenue extends Venue {
  /** ordering = len objednávanie zo stola; partner = schválený aj na cashback */
  status: 'ordering' | 'partner';
  email: string;
  address?: string;
  country?: string;
  lang: 'sk' | 'de' | 'en' | 'cs' | 'hu';
  createdAt: string;
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
const LANGS = ['sk', 'de', 'en', 'cs', 'hu'] as const;

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'podnik';

export function validateRegistration(raw: Record<string, unknown>): RegisteredVenue | { error: string } {
  const name = String(raw.name ?? '').trim().slice(0, 80);
  const email = String(raw.email ?? '').trim().toLowerCase().slice(0, 254);
  if (name.length < 2) return { error: 'Chýba názov.' };
  if (!EMAIL.test(email)) return { error: 'Neplatný e-mail.' };
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  const hasPos = raw.lat !== undefined && raw.lng !== undefined && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  const lang = LANGS.includes(raw.lang as never) ? (raw.lang as RegisteredVenue['lang']) : 'de';
  return {
    id: `${slug(name)}-${crypto.randomBytes(3).toString('hex')}`,
    name,
    category: String(raw.category ?? '').trim().slice(0, 40) || 'Restaurant',
    isPartner: false,
    lat: hasPos ? lat : 0,
    lng: hasPos ? lng : 0,
    cashbackPercent: 0,
    newGuestPercent: 0,
    maxCashback: 0,
    status: 'ordering',
    email,
    address: String(raw.address ?? '').trim().slice(0, 160) || undefined,
    country: String(raw.country ?? '').trim().toUpperCase().slice(0, 2) || undefined,
    lang,
    createdAt: new Date().toISOString()
  };
}

/** Jednoduchý limit pokusov podľa kľúča (napr. IP) – v pamäti, stačí pre 1 inštanciu. */
export function rateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()) => {
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= max) { hits.set(key, list); return false; }
    list.push(now);
    hits.set(key, list);
    return true;
  };
}

export const MENU_IMPORT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MENU_IMPORT_MAX_BYTES = 7 * 1024 * 1024;

export const MENU_IMPORT_PROMPT = `Prepíš tento jedálny lístok reštaurácie do JSON. Nevymýšľaj nič, čo v dokumente nie je.
Odpovedz výhradne JSON v tvare:
{"items":[{"category":"…","name":"…","description":"…","price":12.5,"allergens":["A","G"]}]}
Pravidlá:
- category = nadpis sekcie z lístka (Polievky, Hauptspeisen, Getränke…), v jazyku lístka.
- name a description presne podľa lístka, v jazyku lístka. description len ak je na lístku, inak "".
- price = cena v € ako číslo s bodkou. Ak má položka viac veľkostí (0,3 l / 0,5 l), urob z každej samostatnú položku a veľkosť daj do názvu.
- Položky bez ceny vynechaj.
- allergens = len písmenové kódy alergénov A–R, ak sú pri položke na lístku uvedené. Ak nie sú uvedené, daj [].`;

/** Prevedie odpoveď modelu na návrh menu – každá položka prejde rovnakou kontrolou ako ručne zadaná. */
export function parseMenuDraft(text: string, venueId: string): Omit<MenuItem, 'venueId'>[] {
  const json = text.match(/\{[\s\S]*\}/);
  if (!json) return [];
  let parsed: { items?: unknown };
  try { parsed = JSON.parse(json[0]); } catch { return []; }
  if (!Array.isArray(parsed.items)) return [];
  const out: Omit<MenuItem, 'venueId'>[] = [];
  for (const raw of parsed.items.slice(0, 300)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const price = typeof r.price === 'string' ? Number(r.price.replace(',', '.').replace(/[^\d.]/g, '')) : r.price;
    const item = validateMenuItem({ ...r, price, emoji: '' }, venueId);
    if ('error' in item) continue;
    const { venueId: _v, ...rest } = item;
    out.push({ ...rest, sort: out.length });
  }
  return out;
}
