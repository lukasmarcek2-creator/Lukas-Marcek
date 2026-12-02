// Menu sa začne sťahovať hneď pri štarte (ešte pred Reactom), súbežne s načítaním appky.
import { API_BASE, api } from './api';

let pending: { venueId: string; promise: Promise<any> } | null = null;

export function preloadMenu(venueId: string) {
  // index.html už mohol dopyt spustiť skôr (pri webe); v natívnej appke s API_BASE sa spustí tu
  const early = (window as unknown as { __menuPreload?: { venueId: string; promise: Promise<any> } }).__menuPreload;
  if (early && early.venueId === venueId && !API_BASE) {
    pending = { venueId, promise: early.promise.then((d) => { if (d?.success === false) throw new Error(d.error); return d; }) };
    return;
  }
  pending = { venueId, promise: api(`/api/venues/${encodeURIComponent(venueId)}/menu`) };
  pending.promise.catch(() => { /* chybu spracuje OrderFlow pri ďalšom pokuse */ });
}

/** Vráti už rozbehnutý dopyt na menu (raz), inak null */
export function takePreloadedMenu(venueId: string): Promise<any> | null {
  if (!pending || pending.venueId !== venueId) return null;
  const p = pending.promise;
  pending = null;
  return p;
}

export { API_BASE };
