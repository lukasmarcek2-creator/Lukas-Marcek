// Ovládanie menu príkazom ("zdraž pivo o 20 centov", "Kaiserschmarrn dnes nie je").
// Model iba navrhne zmeny v pevnom tvare; server ich overí voči menu a nič nezapíše,
// kým podnik náhľad nepotvrdí. Otázky a nápady, ktoré nie sú zmenou menu, idú tímu Snackpot.
import { validateMenuItem, type MenuItem } from './orders';

export type Action =
  | { type: 'update'; id: string; name?: string; category?: string; price?: number; available?: boolean; description?: string }
  | { type: 'add'; name: string; category: string; price: number; description?: string }
  | { type: 'delete'; id: string };

export interface PlannedChange {
  action: Action;
  before?: { name: string; price: number; available: boolean; category: string };
  after?: { name: string; price: number; available: boolean; category: string };
}

export const MAX_ACTIONS = 50;

export function commandPrompt(text: string, menu: MenuItem[]) {
  const list = menu.map((m) => ({ id: m.id, category: m.category, name: m.name, price: m.price, available: m.available }));
  return `Si asistent pre správu menu reštaurácie v aplikácii Snackpot.
Aktuálne menu (JSON): ${JSON.stringify(list)}

Pokyn od podniku: """${text.replace(/"""/g, '"')}"""

Odpovedz výhradne JSON:
{"actions":[...], "reply":"krátka veta v jazyku pokynu", "notMenu": false}
Typy akcií:
- {"type":"update","id":"<id z menu>", a len meniace sa polia z: "name","category","price","available","description"}
- {"type":"add","name":"…","category":"…","price":12.5}
- {"type":"delete","id":"<id z menu>"}
Pravidlá:
- Používaj iba id, ktoré sú v menu. Ceny ako číslo v € s bodkou, nová cena (nie rozdiel).
- "nie je / vypredané / dnes nemáme" = available:false. "znova máme" = available:true.
- Ak pokyn nie je jasný, actions nechaj prázdne a v reply sa krátko opýtaj, čo presne myslí.
- Ak pokyn nie je zmena menu (otázka, nápad, chyba v aplikácii, žiadosť o novú funkciu), actions nechaj prázdne, notMenu nastav na true a v reply napíš, že otázku môže poslať tímu Snackpot.`;
}

const snap = (m: MenuItem) => ({ name: m.name, price: m.price, available: m.available, category: m.category });

/** Overí navrhnuté akcie voči menu. Neplatné akcie zahodí – nikdy nič nevymýšľa. */
export function planActions(raw: unknown, menu: MenuItem[], venueId: string): PlannedChange[] {
  if (!Array.isArray(raw)) return [];
  const out: PlannedChange[] = [];
  for (const r of raw.slice(0, MAX_ACTIONS)) {
    if (!r || typeof r !== 'object') continue;
    const a = r as Record<string, unknown>;
    if (typeof a.price === 'string') a.price = Number(a.price.replace(',', '.').replace(/[^\d.]/g, '')) || undefined;
    if (a.type === 'delete') {
      const m = menu.find((x) => x.id === a.id);
      if (m) out.push({ action: { type: 'delete', id: m.id }, before: snap(m) });
    } else if (a.type === 'update') {
      const m = menu.find((x) => x.id === a.id);
      if (!m) continue;
      const patch: Record<string, unknown> = {};
      for (const k of ['name', 'category', 'price', 'available', 'description'] as const) if (a[k] !== undefined) patch[k] = a[k];
      if (patch.available !== undefined && typeof patch.available !== 'boolean') continue;
      const next = validateMenuItem(patch, venueId, m);
      if ('error' in next) continue;
      if (JSON.stringify(snap(next)) === JSON.stringify(snap(m)) && next.description === m.description) continue;
      out.push({ action: { type: 'update', id: m.id, ...patch } as Action, before: snap(m), after: snap(next) });
    } else if (a.type === 'add') {
      const next = validateMenuItem({ name: a.name, category: a.category, price: a.price, description: a.description }, venueId);
      if ('error' in next || a.price === undefined) continue;
      out.push({ action: { type: 'add', name: next.name, category: next.category, price: next.price, description: next.description }, after: snap(next) });
    }
  }
  return out;
}

export function parseCommandReply(text: string): { actions: unknown; reply: string; notMenu: boolean } {
  const json = text.match(/\{[\s\S]*\}/);
  if (!json) return { actions: [], reply: '', notMenu: false };
  try {
    const p = JSON.parse(json[0]);
    return { actions: p.actions ?? [], reply: String(p.reply ?? '').slice(0, 300), notMenu: Boolean(p.notMenu) };
  } catch {
    return { actions: [], reply: '', notMenu: false };
  }
}
