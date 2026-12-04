// Objednávanie zo stola: menu, stoly s tajným kódom v QR, objednávky a ich stavy.
// Platba prebieha ako vždy pri stole (hotovosť/karta) – z bločku potom hosť získa cashback.
import crypto from 'node:crypto';

export interface MenuItem {
  id: string;
  venueId: string;
  category: string;
  name: string;
  description?: string;
  price: number; // € s DPH
  emoji?: string;
  available: boolean;
  sort: number;
  /** kódy alergénov A–R (EÚ 1169/2011) */
  allergens?: string[];
}

export interface Table {
  label: string; // "5", "Terasa 2", "Izba 12"
  code: string; // tajný kód v QR – bez neho sa objednať nedá
}

export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'served' | 'cancelled';

export interface OrderLine {
  itemId: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  number: number; // krátke číslo pre kuchyňu (1–999, denne)
  venueId: string;
  table: string;
  userId: string;
  lines: OrderLine[];
  note: string;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  /** dostal hosť bonus „Stôl spolu“ */
  social?: boolean;
  /** XP za podanú objednávku už pripísané */
  xpAwarded?: boolean;
}

export const OPEN_STATUSES: OrderStatus[] = ['new', 'accepted', 'preparing'];
export const MAX_OPEN_ORDERS_PER_USER = 3;
export const ORDER_RETENTION_DAYS = 90;

/** Povolené zmeny stavu (kuchyňa/obsluha) */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  new: ['accepted', 'cancelled'],
  accepted: ['preparing', 'served', 'cancelled'],
  preparing: ['served', 'cancelled'],
  served: [],
  cancelled: []
};

export const canTransition = (from: OrderStatus, to: OrderStatus) => NEXT[from].includes(to);

export const newTableCode = () => crypto.randomBytes(9).toString('base64url');

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const ALLERGENS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'L', 'M', 'N', 'O', 'P', 'R'];

export interface OrderInput {
  items?: unknown;
  note?: unknown;
}

/** Overí položky objednávky voči menu a spočíta sumu na serveri. */
export function buildLines(input: OrderInput, menu: MenuItem[]): { lines: OrderLine[]; total: number; note: string } | { error: string } {
  if (!Array.isArray(input.items) || input.items.length === 0) return { error: 'Košík je prázdny.' };
  if (input.items.length > 30) return { error: 'Príliš veľa položiek.' };
  const merged = new Map<string, number>();
  for (const raw of input.items as { id?: unknown; qty?: unknown }[]) {
    const id = String(raw?.id ?? '');
    const qty = Number(raw?.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) return { error: 'Neplatné množstvo.' };
    merged.set(id, (merged.get(id) ?? 0) + qty);
  }
  const lines: OrderLine[] = [];
  for (const [id, qty] of merged) {
    const item = menu.find((m) => m.id === id);
    if (!item) return { error: 'Položka už nie je v menu.' };
    if (!item.available) return { error: `„${item.name}“ je momentálne nedostupné.` };
    if (qty > 20) return { error: 'Neplatné množstvo.' };
    lines.push({ itemId: item.id, name: item.name, price: item.price, qty });
  }
  const note = String(input.note ?? '').trim().slice(0, 200);
  return { lines, total: r2(lines.reduce((s, l) => s + l.price * l.qty, 0)), note };
}

/** Kontrola položky menu, ktorú posiela podnik */
export function validateMenuItem(raw: Record<string, unknown>, venueId: string, existing?: MenuItem): MenuItem | { error: string } {
  const name = String(raw.name ?? existing?.name ?? '').trim().slice(0, 80);
  const category = String(raw.category ?? existing?.category ?? '').trim().slice(0, 40) || 'Menu';
  const price = Number(raw.price ?? existing?.price);
  if (!name) return { error: 'Chýba názov.' };
  if (!(price >= 0 && price <= 1000)) return { error: 'Neplatná cena.' };
  return {
    id: existing?.id ?? crypto.randomUUID(),
    venueId,
    category,
    name,
    description: String(raw.description ?? existing?.description ?? '').trim().slice(0, 160) || undefined,
    price: r2(price),
    emoji: String(raw.emoji ?? existing?.emoji ?? '').trim().slice(0, 4) || undefined,
    available: raw.available === undefined ? existing?.available ?? true : Boolean(raw.available),
    allergens: Array.isArray(raw.allergens)
      ? [...new Set((raw.allergens as unknown[]).map((a) => String(a).toUpperCase()).filter((a) => ALLERGENS.includes(a)))].sort()
      : existing?.allergens,
    sort: Number.isFinite(Number(raw.sort)) ? Number(raw.sort) : existing?.sort ?? 0
  };
}
