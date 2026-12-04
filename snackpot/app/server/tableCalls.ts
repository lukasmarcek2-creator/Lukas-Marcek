// Privolanie obsluhy zo stola („Zavolať obsluhu“ / „Chcem platiť“).
// Výzvy sú krátkodobé (minúty), preto sa držia len v pamäti procesu – nič sa neukladá do databázy.
import crypto from 'node:crypto';

export type CallKind = 'help' | 'bill';
export const CALL_KINDS: CallKind[] = ['help', 'bill'];

export interface TableCall {
  id: string;
  venueId: string;
  table: string;
  kind: CallKind;
  userId: string;
  createdAt: string;
  doneAt: string | null;
}

/** Po tomto čase výzva zmizne (aj nevybavená) */
export const CALL_TTL_MS = 30 * 60_000;
/** Vybavená výzva ostane hosťovi viditeľná ešte chvíľu („Obsluha je na ceste“) */
export const DONE_VISIBLE_MS = 2 * 60_000;
export const MAX_OPEN_CALLS_PER_VENUE = 100;

export class TableCalls {
  private calls: TableCall[] = [];

  private prune(now: number) {
    this.calls = this.calls.filter((c) => {
      if (now - Date.parse(c.createdAt) > CALL_TTL_MS) return false;
      return !c.doneAt || now - Date.parse(c.doneAt) <= DONE_VISIBLE_MS;
    });
  }

  /**
   * Nová výzva. Ak pri stole už rovnaká výzva čaká, vráti tú (obsluha nedostane duplikát).
   * `null` = podnik má priveľa otvorených výziev (ochrana pred zneužitím).
   */
  add(venueId: string, table: string, kind: CallKind, userId: string, now = Date.now()): { call: TableCall; created: boolean } | null {
    this.prune(now);
    const same = this.calls.find((c) => c.venueId === venueId && c.table === table && c.kind === kind && !c.doneAt);
    if (same) return { call: same, created: false };
    if (this.calls.filter((c) => c.venueId === venueId && !c.doneAt).length >= MAX_OPEN_CALLS_PER_VENUE) return null;
    const call: TableCall = { id: crypto.randomUUID(), venueId, table, kind, userId, createdAt: new Date(now).toISOString(), doneAt: null };
    this.calls.push(call);
    return { call, created: true };
  }

  /** Otvorené výzvy podniku, najstaršie prvé */
  open(venueId: string, now = Date.now()) {
    this.prune(now);
    return this.calls.filter((c) => c.venueId === venueId && !c.doneAt);
  }

  /** Výzvy pri stole, kde sedí hosť (vrátane práve vybavených) */
  forTable(venueId: string, table: string, now = Date.now()) {
    this.prune(now);
    return this.calls.filter((c) => c.venueId === venueId && c.table === table);
  }

  done(venueId: string, id: string, now = Date.now()): TableCall | null {
    this.prune(now);
    const c = this.calls.find((x) => x.id === id && x.venueId === venueId);
    if (!c) return null;
    c.doneAt ??= new Date(now).toISOString();
    return c;
  }
}

/** Údaje pre hosťa – bez ID iných hostí */
export const publicCall = (c: TableCall) => ({ id: c.id, table: c.table, kind: c.kind, createdAt: c.createdAt, doneAt: c.doneAt });
