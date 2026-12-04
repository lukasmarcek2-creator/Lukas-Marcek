import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, BellRing, Check, Clock } from 'lucide-react';
import { api } from '../../api';
import type { Language } from '../../data';
import { OG, OV } from '../../orderStrings';
import { haptic, money } from '../../ui';

interface Order {
  id: string; number: number; table: string; note: string; total: number; createdAt: string;
  status: 'new' | 'accepted' | 'preparing' | 'served' | 'cancelled';
  lines: { itemId: string; name: string; qty: number; price: number }[];
}

interface TableCall { id: string; table: string; kind: 'help' | 'bill'; createdAt: string; doneAt: string | null }

/** Krátky „ding“ cez Web Audio (bez súboru) */
export function ding() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.setValueAtTime(1320, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.25, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    o.start(); o.stop(ctx.currentTime + 0.5);
  } catch { /* bez zvuku */ }
}

/** Živý zoznam objednávok pre obsluhu (obnovuje sa každých 5 s) */
export function OrdersPanel({ lang, venueId, token, onStatus }: {
  lang: Language;
  venueId: string;
  token: string;
  onStatus: (s: { type: 'ok' | 'err'; text: string }) => void;
}) {
  const v = OV(lang);
  const g = OG(lang);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [calls, setCalls] = useState<TableCall[]>([]);
  const seenCalls = useRef<Set<string> | null>(null);
  const [sound, setSound] = useState(true);
  const seen = useRef<Set<string> | null>(null);
  const auth = { authorization: `Bearer ${token}` };

  const load = async () => {
    try {
      const d = await api(`/api/venue/${venueId}/orders`, undefined, auth);
      const list: Order[] = d.orders;
      const fresh = list.filter((o) => o.status === 'new' && seen.current && !seen.current.has(o.id));
      if (fresh.length) {
        haptic([60, 80, 60]);
        if (sound) ding();
        onStatus({ type: 'ok', text: `${v.newOrder} ${fresh.map((o) => g.table(o.table)).join(', ')}` });
      }
      seen.current = new Set(list.map((o) => o.id));
      setOrders(list);
      const cl: TableCall[] = d.calls ?? [];
      const newCalls = cl.filter((c) => seenCalls.current && !seenCalls.current.has(c.id));
      if (newCalls.length) {
        haptic([60, 80, 60]);
        if (sound) ding();
        onStatus({ type: 'ok', text: newCalls.map((c) => `${g.table(c.table)}: ${c.kind === 'bill' ? v.callBill : v.callHelp}`).join(' · ') });
      }
      seenCalls.current = new Set(cl.map((c) => c.id));
      setCalls(cl);
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  useEffect(() => {
    seen.current = null;
    seenCalls.current = null;
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [venueId, token, sound]);

  const move = async (o: Order, status: Order['status']) => {
    haptic(10);
    try {
      await api(`/api/venue/${venueId}/orders/${o.id}`, { status }, auth);
      load();
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const callDone = async (c: TableCall) => {
    haptic(10);
    try {
      const d = await api(`/api/venue/${venueId}/calls/${c.id}/done`, {}, auth);
      setCalls(d.calls);
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const mins = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 60000);
  const open = (orders ?? []).filter((o) => ['new', 'accepted', 'preparing'].includes(o.status));
  const done = (orders ?? []).filter((o) => !['new', 'accepted', 'preparing'].includes(o.status)).reverse();

  return (
    <div className="space-y-3">
      <button onClick={() => setSound((x) => !x)} className="press flex items-center gap-2 text-sm text-muted">
        {sound ? <Bell className="w-4 h-4 text-gold" /> : <BellOff className="w-4 h-4" />} {v.sound}
      </button>
      {calls.length > 0 && (
        <section aria-labelledby="calls-title" className="rounded-3xl border border-coral bg-coral/10 p-4">
          <h3 id="calls-title" className="font-black flex items-center gap-2"><BellRing className="w-5 h-5 text-coral" /> {v.callsTitle}</h3>
          <ul className="mt-2 space-y-2">
            {calls.map((c) => (
              <li key={c.id} className="anim-rise flex items-center gap-3 rounded-2xl bg-card p-3">
                <span className="flex-1 min-w-0">
                  <span className="block text-xl font-black">{g.table(c.table)}</span>
                  <span className="block text-sm"><b className={c.kind === 'bill' ? 'text-money' : 'text-gold'}>{c.kind === 'bill' ? v.callBill : v.callHelp}</b> · <span className="text-muted">{v.ago(mins(c.createdAt))}</span></span>
                </span>
                <button onClick={() => callDone(c)} className="press shrink-0 h-12 px-4 rounded-2xl bg-white text-ink font-black flex items-center gap-1.5"><Check className="w-4 h-4" /> {v.callDoneBtn}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {orders && open.length === 0 && <p className="bg-card rounded-3xl border border-line p-5 text-muted">{v.noOrders}</p>}
      {open.map((o) => (
        <article key={o.id} className={`anim-rise rounded-3xl border p-4 ${o.status === 'new' ? 'border-gold bg-gold/10' : 'border-line bg-card'}`}>
          <header className="flex items-baseline justify-between gap-2">
            <h3 className="text-2xl font-black">{g.table(o.table)}</h3>
            <span className="text-sm text-muted flex items-center gap-1"><Clock className="w-4 h-4" /> #{o.number} · {v.ago(mins(o.createdAt))}</span>
          </header>
          <p className="text-xs font-bold text-gold mt-0.5">{g.status[o.status]}</p>
          <ul className="mt-2 text-[15px]">
            {o.lines.map((l) => <li key={l.itemId}><b className="tabular-nums">{l.qty}×</b> {l.name}</li>)}
          </ul>
          {o.note && <p className="mt-2 rounded-xl bg-card2 p-2 text-sm">📝 {o.note}</p>}
          <div className="mt-2 text-sm text-muted tabular-nums">{money(o.total, lang)}</div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {o.status === 'new' && <button onClick={() => move(o, 'accepted')} className="press h-12 rounded-2xl brand-grad text-ink font-black">{v.accept}</button>}
            {o.status === 'accepted' && <button onClick={() => move(o, 'preparing')} className="press h-12 rounded-2xl bg-white text-ink font-black">{v.prepare}</button>}
            {(o.status === 'accepted' || o.status === 'preparing') && <button onClick={() => move(o, 'served')} className="press h-12 rounded-2xl bg-money text-ink font-black">{v.serve}</button>}
            <button onClick={() => move(o, 'cancelled')} className="press h-12 rounded-2xl bg-card2 font-bold">{v.cancel}</button>
          </div>
        </article>
      ))}
      {done.length > 0 && (
        <details className="bg-card rounded-3xl border border-line p-4">
          <summary className="font-bold cursor-pointer">{v.done} ({done.length})</summary>
          <ul className="mt-2 divide-y divide-line text-sm">
            {done.map((o) => (
              <li key={o.id} className="py-2 flex justify-between gap-2">
                <span>#{o.number} · {g.table(o.table)} · {g.status[o.status]}</span>
                <span className="tabular-nums">{money(o.total, lang)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
