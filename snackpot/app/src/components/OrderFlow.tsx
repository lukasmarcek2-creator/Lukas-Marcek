import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BellRing, Check, ChefHat, ChevronRight, HandHelping, Minus, Plus, ReceiptEuro, ScanLine, ShoppingBag, X } from 'lucide-react';
import { API_BASE, api } from '../api';
import { allergenList, allergenName } from '../allergens';
import { BetaBadge } from './BetaBadge';
import { SaveAccount } from './SaveAccount';
import { GS } from '../gameStrings';
import type { Language } from '../data';
import { OG } from '../orderStrings';
import { haptic, money } from '../ui';
import { LangPicker } from './LangPicker';
import { Sheet } from './Sheet';
import { takePreloadedMenu } from '../preload';

interface MenuItem { id: string; category: string; name: string; description?: string; price: number; emoji?: string; allergens?: string[]; available?: boolean }
interface Order {
  id: string; number: number; table: string; total: number; note: string;
  status: 'new' | 'accepted' | 'preparing' | 'served' | 'cancelled';
  lines: { itemId: string; name: string; price: number; qty: number }[];
}

interface TableCall { id: string; table: string; kind: 'help' | 'bill'; createdAt: string; doneAt: string | null }

const STEPS: Order['status'][] = ['new', 'accepted', 'preparing', 'served'];
const ORDER_KEY = 'snackpot-active-order';

/**
 * Objednávanie zo stola. Bez `table` sa menu len prezerá (napr. z detailu podniku);
 * s platným QR kódom stola sa dá objednať. Platba prebieha ako vždy pri stole.
 */
export function OrderFlow({ lang, onLang, venueId, table, code, onClose, onScan, closeLabel }: {
  lang: Language;
  onLang: (l: Language) => void;
  closeLabel?: string;
  venueId: string;
  table: string | null;
  code: string | null;
  onClose: () => void;
  onScan: (venueId: string) => void;
}) {
  const t = OG(lang);
  const [venueName, setVenueName] = useState('');
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [cat, setCat] = useState<string>('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tableOk, setTableOk] = useState<boolean | null>(table ? null : false);
  const [order, setOrder] = useState<Order | null>(null); // posledná objednávka pri tomto podniku
  const [showStatus, setShowStatus] = useState(false);
  const [socialXp, setSocialXp] = useState(0);
  const [cashback, setCashback] = useState(true);
  const [prepMinutes, setPrepMinutes] = useState<number | null>(null); // zadáva podnik, inak sa nič neukazuje // samoobslužne registrované podniky zatiaľ bez cashbacku
  const sections = useRef<Record<string, HTMLElement | null>>({});
  const mainRef = useRef<HTMLElement | null>(null);
  const [calls, setCalls] = useState<TableCall[]>([]);
  const [callOpen, setCallOpen] = useState(false);
  const [calling, setCalling] = useState(false);

  useEffect(() => {
    (takePreloadedMenu(venueId) ?? api(`/api/venues/${encodeURIComponent(venueId)}/menu`))
      .then((d) => { setVenueName(d.venue.name); setCashback(d.cashback !== false); setPrepMinutes(d.prepMinutes ?? null); setItems(d.items); setCat(d.items[0]?.category ?? ''); })
      .catch((e) => { setItems([]); setError((e as Error).message); });
    if (table && code) {
      api(`/api/venues/${encodeURIComponent(venueId)}/table?table=${encodeURIComponent(table)}&t=${encodeURIComponent(code)}`)
        .then(() => setTableOk(true))
        .catch(() => { setTableOk(false); setError(t.invalidTable); });
    }
    // rozpracovaná objednávka (napr. po obnovení stránky)
    try {
      const saved = JSON.parse(localStorage.getItem(ORDER_KEY) || 'null');
      // len ako pruh nad menu – hosť vždy začína v menu
      if (saved?.venueId === venueId && Date.now() - (saved.at ?? 0) < 4 * 36e5) refreshOrder(saved.id);
    } catch { /* nič */ }
  }, [venueId, table, code]);

  const refreshOrder = (id: string) =>
    api('/api/orders/mine').then((d) => {
      const o = (d.orders as Order[]).find((x) => x.id === id);
      if (o) setOrder(o);
    }).catch(() => {});

  // stav objednávky sa obnovuje každých 5 s, kým nie je podaná / zrušená
  useEffect(() => {
    if (!order || order.status === 'served' || order.status === 'cancelled') return;
    const id = setInterval(() => refreshOrder(order.id), 5000);
    return () => clearInterval(id);
  }, [order?.id, order?.status]);

  useEffect(() => {
    if (order?.status === 'served') haptic([30, 60, 30]);
  }, [order?.status]);

  const categories = useMemo(() => [...new Set((items ?? []).map((i) => i.category))], [items]);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = (items ?? []).reduce((s, i) => s + (cart[i.id] ?? 0) * i.price, 0);
  const isOff = (i: MenuItem) => i.available === false;
  const canOrder = Boolean(table && tableOk);
  useEffect(() => {
    if (cat) document.querySelector(`[data-chip="${CSS.escape(cat)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [cat]);
  const callQuery = `table=${encodeURIComponent(table ?? '')}&t=${encodeURIComponent(code ?? '')}`;

  // privolanie obsluhy: stav sa sleduje, kým ho obsluha nevybaví (server výzvu potom sám zmaže)
  useEffect(() => {
    if (!canOrder) return;
    const load = () => api(`/api/venues/${encodeURIComponent(venueId)}/calls?${callQuery}`).then((d) => setCalls(d.calls)).catch(() => {});
    load();
    if (!calls.length) return;
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [canOrder, venueId, callQuery, calls.length]);

  const callStaff = async (kind: TableCall['kind']) => {
    setCalling(true);
    setError(null);
    try {
      const d = await api(`/api/venues/${encodeURIComponent(venueId)}/calls`, { table, t: code, kind });
      setCalls(d.calls);
      haptic([20, 40, 20]);
      setCallOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCalling(false);
    }
  };

  // aktívna kategória sleduje, kam hosť práve scrolluje
  useEffect(() => {
    const root = mainRef.current;
    if (!root || !items?.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      const c = top && (top.target as HTMLElement).dataset.cat;
      if (c) setCat(c);
    }, { root, rootMargin: '0px 0px -70% 0px' });
    Object.values(sections.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [items]);

  const callBanner = calls.length > 0 && (
    <div role="status" className="mx-4 mb-2 space-y-1">
      {calls.map((c) => (
        <p key={c.id} className={`rounded-2xl px-4 py-2.5 text-sm font-bold flex items-center gap-2 ${c.doneAt ? 'bg-money/15 text-money' : 'bg-gold/15 text-gold'}`}>
          {c.doneAt ? <Check className="w-4 h-4 shrink-0" /> : <BellRing className="w-4 h-4 shrink-0" />}
          {c.doneAt ? t.callDone : t.callWaiting[c.kind]}
        </p>
      ))}
    </div>
  );

  const callSheet = callOpen && (
    <Sheet onClose={() => setCallOpen(false)} labelledBy="call-title" closeLabel={t.close} z="z-[57]">
      <div className="p-5">
        <h2 id="call-title" className="text-2xl font-black">{t.callTitle}</h2>
        <p className="text-sm text-muted">{t.callInfo(table ?? '')}</p>
        <div className="mt-4 grid gap-3">
          {([['help', HandHelping, t.callHelp, t.callHelpSub], ['bill', ReceiptEuro, t.callBill, t.callBillSub]] as const).map(([kind, Icon, label, sub]) => (
            <button key={kind} onClick={() => callStaff(kind)} disabled={calling}
              className="press w-full rounded-2xl bg-card2 border border-line p-4 flex items-center gap-3 text-left disabled:opacity-60">
              <span className="w-12 h-12 rounded-full brand-grad text-ink grid place-items-center shrink-0"><Icon className="w-6 h-6" /></span>
              <span className="min-w-0"><span className="block font-black text-lg">{label}</span><span className="block text-sm text-muted">{sub}</span></span>
            </button>
          ))}
        </div>
        {error && <p className="mt-3 rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{error}</p>}
      </div>
    </Sheet>
  );

  const change = (id: string, d: number) => {
    haptic(6);
    setCart((c) => {
      const n = Math.max(0, Math.min(20, (c[id] ?? 0) + d));
      const next = { ...c, [id]: n };
      if (!n) delete next[id];
      return next;
    });
  };

  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      const d = await api('/api/orders', {
        venueId, table, t: code, note,
        items: Object.entries(cart).map(([id, qty]) => ({ id, qty }))
      });
      setOrder(d.order);
      setSocialXp(d.socialXp || 0);
      setCart({});
      setNote('');
      setCartOpen(false);
      haptic([20, 40, 20]);
      setShowStatus(true);
      try { localStorage.setItem(ORDER_KEY, JSON.stringify({ id: d.order.id, venueId, at: Date.now() })); } catch { /* nič */ }
    } catch (e) {
      setError((e as Error).message);
      // medzitým mohlo niečo dôjsť – načítať menu znova a vypredané vyhodiť z košíka
      api(`/api/venues/${encodeURIComponent(venueId)}/menu`).then((d) => {
        setItems(d.items);
        const off = new Set((d.items as MenuItem[]).filter(isOff).map((i) => i.id));
        setCart((c) => Object.fromEntries(Object.entries(c).filter(([id]) => !off.has(id))));
      }).catch(() => { /* chyba už je zobrazená */ });
    } finally {
      setSending(false);
    }
  };

  const cancelOrder = async () => {
    if (!order) return;
    try {
      const d = await api(`/api/orders/${order.id}/cancel`, {});
      setOrder(d.order);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const jump = (c: string) => {
    setCat(c);
    sections.current[c]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // --- obrazovka so stavom objednávky ---
  if (order && showStatus) {
    const step = STEPS.indexOf(order.status);
    const doneStep = (i: number) => i < step || order.status === 'served';
    return (
      <div className="fixed inset-0 z-50 bg-ink flex justify-center">
        <div className="w-full max-w-md flex flex-col p-5 safe-bottom">
          <div className="flex justify-end"><button onClick={() => setShowStatus(false)} aria-label={t.close} className="press w-10 h-10 rounded-full bg-card grid place-items-center"><X className="w-5 h-5" /></button></div>
          <div className="flex-1 overflow-y-auto">
            <div className="anim-pop mx-auto mt-4 w-20 h-20 rounded-full brand-grad grid place-items-center text-ink">
              {order.status === 'served' ? <Check className="w-10 h-10" /> : <ChefHat className="w-10 h-10" />}
            </div>
            <h1 className="mt-4 text-center text-3xl font-black">{t.orderNo(order.number)}</h1>
            <p className="text-center text-muted">{venueName} · {t.table(order.table)}</p>
            {order.status === 'cancelled' ? (
              <p className="mt-6 text-center text-coral font-bold">{t.status.cancelled}</p>
            ) : (
              <ol className="mt-6 space-y-3">
                {STEPS.map((st, i) => (
                  <li key={st} className="flex items-center gap-3">
                    <span className={`w-8 h-8 rounded-full grid place-items-center text-sm font-black ${i <= step ? 'brand-grad text-ink' : 'bg-card2 text-muted'}`}>
                      {doneStep(i) ? <Check className="w-4 h-4" /> : i + 1}
                    </span>
                    <span className={i <= step ? 'font-bold' : 'text-muted'}>{t.status[st]}</span>
                  </li>
                ))}
              </ol>
            )}
            {prepMinutes && ['new', 'accepted', 'preparing'].includes(order.status) && (
              <p className="mt-4 text-center text-sm text-muted">⏱️ {t.prepInfo(prepMinutes)}</p>
            )}
            <ul className="mt-6 bg-card rounded-3xl border border-line divide-y divide-line">
              {order.lines.map((l) => (
                <li key={l.itemId} className="flex justify-between p-3 text-sm"><span>{l.qty}× {l.name}</span><span className="tabular-nums">{money(l.qty * l.price, lang)}</span></li>
              ))}
              <li className="flex justify-between p-3 font-black"><span>{t.total}</span><span className="tabular-nums">{money(order.total, lang)}</span></li>
            </ul>
            {canOrder && <div className="-mx-4 mt-4">{callBanner}</div>}
            {socialXp > 0 && <p role="status" className="mt-3 rounded-2xl bg-gold/15 text-gold p-3 font-bold">🎉 {GS[lang].social(socialXp)}</p>}
            <p className="mt-3 text-sm text-muted">{cashback ? t.payInfo : t.payPlain}</p>
            <div className="mt-4"><SaveAccount lang={lang} dismissible /></div>
            {error && <p className="mt-3 rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{error}</p>}
          </div>
          <div className="grid gap-3 pt-4">
            {cashback && <button onClick={() => onScan(venueId)} className="press h-14 rounded-2xl brand-grad text-ink font-black text-lg flex items-center justify-center gap-2">
              <ScanLine className="w-6 h-6" /> {t.scanAfter}
            </button>}
            {order.status === 'new' && <button onClick={cancelOrder} className="press h-12 rounded-2xl bg-card2 font-bold">{t.cancel}</button>}
            {order.status !== 'new' && canOrder && (
              <button onClick={() => setShowStatus(false)} className="press h-12 rounded-2xl bg-card2 font-bold">{t.orderMore}</button>
            )}
            {canOrder && order.status !== 'cancelled' && (
              <button onClick={() => setCallOpen(true)} className="press h-12 rounded-2xl bg-card2 font-bold flex items-center justify-center gap-2">
                <BellRing className="w-5 h-5" /> {t.callTitle}
              </button>
            )}
          </div>
        </div>
        {callSheet}
      </div>
    );
  }

  // --- menu ---
  return (
    <div className="fixed inset-0 z-50 bg-ink flex justify-center">
      <div className="w-full max-w-md flex flex-col">
        <header className="p-4 pb-2 flex items-center gap-3">
          <button onClick={onClose} aria-label={closeLabel ?? t.close} className="press w-11 h-11 shrink-0 rounded-full bg-card grid place-items-center"><ArrowLeft className="w-5 h-5" /></button>
          <div className="min-w-0 flex-1">
            <h1 className="font-black text-xl leading-tight line-clamp-2">{venueName || t.menu}</h1>
            <div className="text-sm text-muted flex items-center gap-2">{table && tableOk ? t.table(table) : t.menu} <BetaBadge label={t.beta} info={t.betaInfo} /></div>
          </div>
          {canOrder && (
            <button onClick={() => setCallOpen(true)} aria-label={t.callTitle}
              className="press h-11 shrink-0 rounded-full bg-card border border-line px-3 flex items-center gap-1.5 text-sm font-bold">
              <BellRing className="w-4 h-4 text-gold" /> <span className="hidden min-[380px]:inline">{t.callBtn}</span>
            </button>
          )}
          <LangPicker lang={lang} onLang={onLang} />
        </header>
        {callBanner}
        {order && !showStatus && (
          <button onClick={() => setShowStatus(true)} className="press mx-4 mb-2 h-12 rounded-2xl bg-card border border-gold/60 px-4 flex items-center justify-between text-left">
            <span className="flex items-center gap-2 min-w-0"><ChefHat className="w-5 h-5 text-gold shrink-0" /><span className="truncate font-semibold">{t.orderNo(order.number)} · {t.status[order.status]}</span></span>
            <ChevronRight className="w-5 h-5 text-muted shrink-0" />
          </button>
        )}
        {!canOrder && tableOk !== null && <p className="mx-4 mb-2 rounded-2xl bg-card2 p-3 text-sm text-muted">{error ?? t.browseOnly}</p>}
        {categories.length > 1 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar px-4 py-2">
            {categories.map((c) => (
              <button key={c} onClick={() => jump(c)}
                aria-current={cat === c ? 'true' : undefined}
                data-chip={c}
                className={`press shrink-0 h-11 px-4 rounded-full text-sm font-bold border ${cat === c ? 'bg-white text-ink border-white' : 'bg-card border-line'}`}>{c}</button>
            ))}
          </div>
        )}
        <main ref={mainRef} className="flex-1 overflow-y-auto px-4 pb-32">
          {items && items.length === 0 && <p className="text-muted text-center py-10">{t.empty}</p>}
          {categories.map((c) => (
            <section key={c} ref={(el) => { sections.current[c] = el; }} data-cat={c} className="pt-4">
              <h2 className="text-lg font-black mb-2">{c}</h2>
              <ul className="space-y-2">
                {(items ?? []).filter((i) => i.category === c).map((i) => (
                  <li key={i.id} className={`flex items-center gap-3 bg-card rounded-2xl border border-line p-3 ${isOff(i) ? 'opacity-50 grayscale' : ''}`}>
                    <span className="w-12 h-12 rounded-xl bg-card2 grid place-items-center text-2xl shrink-0">{i.emoji || '🍽️'}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold">{i.name}</span>
                      {i.description && <span className="block text-xs text-muted">{i.description}</span>}
                      {i.allergens && i.allergens.length > 0 && (
                        <button onClick={() => setLegendOpen(true)} className="text-xs text-muted underline decoration-dotted"
                          aria-label={`${t.allergens}: ${i.allergens.map((a) => allergenName(lang, a)).join(', ')}`}>
                          {t.allergens}: {i.allergens.join(', ')}
                        </button>
                      )}
                      <span className="block text-sm font-bold text-gold tabular-nums mt-0.5">{money(i.price, lang)}</span>
                      {isOff(i) && <span className="inline-block mt-1 text-xs font-bold uppercase tracking-wide bg-card2 text-white rounded-full px-2 py-0.5">{t.unavailable}</span>}
                    </span>
                    {canOrder && !isOff(i) && (cart[i.id] ? (
                      <span className="flex items-center gap-2 shrink-0">
                        <button onClick={() => change(i.id, -1)} aria-label={`− ${i.name}`} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><Minus className="w-4 h-4" /></button>
                        <span className="w-5 text-center font-black tabular-nums">{cart[i.id]}</span>
                        <button onClick={() => change(i.id, 1)} aria-label={`+ ${i.name}`} className="press w-11 h-11 rounded-full brand-grad text-ink grid place-items-center"><Plus className="w-4 h-4" /></button>
                      </span>
                    ) : (
                      <button onClick={() => change(i.id, 1)} aria-label={`${t.add}: ${i.name}`} className="press shrink-0 w-10 h-10 rounded-full brand-grad text-ink grid place-items-center"><Plus className="w-5 h-5" /></button>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {items && items.length > 0 && (
            <footer className="pt-6 pb-2 text-sm text-muted space-y-2">
              <p>{t.prices}</p>
              <p className="flex flex-wrap gap-x-4 gap-y-2">
                <button onClick={() => setLegendOpen(true)} className="underline min-h-11">{t.allergens}</button>
                <a className="underline min-h-11 inline-flex items-center" href={`${API_BASE}/impressum`}>{t.imprint}</a>
                <a className="underline min-h-11 inline-flex items-center" href={`${API_BASE}/datenschutz#${lang === 'de' ? 'de' : lang === 'sk' || lang === 'cs' ? 'sk' : 'en'}`}>{t.privacy}</a>
              </p>
            </footer>
          )}
        </main>

        {canOrder && count > 0 && (
          <div className="fixed bottom-0 inset-x-0 z-50 flex justify-center pointer-events-none">
            <div className="pointer-events-auto w-full max-w-md p-4 safe-bottom">
              <button onClick={() => setCartOpen(true)} className="press anim-rise w-full h-16 rounded-2xl brand-grad text-ink font-black text-lg flex items-center justify-between px-5 shadow-[0_8px_30px_rgba(255,107,74,.45)]">
                <span className="flex items-center gap-2"><ShoppingBag className="w-6 h-6" /> {t.items(count)}</span>
                <span className="tabular-nums">{money(total, lang)}</span>
              </button>
            </div>
          </div>
        )}

        {callSheet}
        {legendOpen && (
          <Sheet onClose={() => setLegendOpen(false)} labelledBy="allergen-title" closeLabel={t.close} z="z-[56]">
            <div className="p-5">
              <h2 id="allergen-title" className="text-2xl font-black">{t.allergens}</h2>
              <dl className="mt-3 grid grid-cols-[2rem_minmax(0,1fr)] gap-y-2">
                {allergenList(lang).map(([c, name]) => (
                  <div key={c} className="contents"><dt className="font-black text-gold">{c}</dt><dd>{name}</dd></div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-muted">{t.allergensInfo}</p>
              <button data-autofocus onClick={() => setLegendOpen(false)} className="press mt-4 w-full h-12 rounded-2xl bg-card2 font-bold">{t.close}</button>
            </div>
          </Sheet>
        )}
        {cartOpen && (
          <Sheet onClose={() => setCartOpen(false)} labelledBy="cart-title" closeLabel={t.close} z="z-[55]">
            <div className="p-5">
              <h2 id="cart-title" className="text-2xl font-black">{t.cart}</h2>
              <p className="text-sm text-muted">{venueName} · {t.table(table!)}</p>
              <ul className="mt-4 divide-y divide-line">
                {(items ?? []).filter((i) => cart[i.id]).map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-3">
                    <span className="flex-1 min-w-0 font-semibold">{i.name}</span>
                    <button onClick={() => change(i.id, -1)} aria-label={`− ${i.name}`} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><Minus className="w-4 h-4" /></button>
                    <span className="w-5 text-center font-black">{cart[i.id]}</span>
                    <button onClick={() => change(i.id, 1)} aria-label={`+ ${i.name}`} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><Plus className="w-4 h-4" /></button>
                    <span className="w-20 text-right tabular-nums">{money(cart[i.id] * i.price, lang)}</span>
                  </li>
                ))}
              </ul>
              <label className="block mt-3 text-sm text-muted">{t.note}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder={t.notePh}
                  className="mt-1 w-full rounded-2xl bg-card2 border border-line p-3 text-white" />
              </label>
              <div className="mt-3 flex justify-between text-lg font-black"><span>{t.total}</span><span className="tabular-nums">{money(total, lang)}</span></div>
              <p className="mt-1 text-xs text-muted">{t.prices} {cashback ? t.payInfo : t.payPlain}</p>
              {error && <p className="mt-3 rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{error}</p>}
              <button onClick={submit} disabled={sending || count === 0} className="press mt-4 w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg disabled:opacity-60">
                {sending ? t.sending : `${t.order} · ${money(total, lang)}`}
              </button>
            </div>
          </Sheet>
        )}
      </div>
    </div>
  );
}
