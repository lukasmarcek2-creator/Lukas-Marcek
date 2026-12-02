// Portál pre podniky: registrácia → menu (z PDF/fotky alebo ručne) → stoly → tlač QR → skúšobná objednávka.
// Po registrácii slúži ako pracovná obrazovka obsluhy (objednávky, menu a stoly).
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, FileUp, LogOut, MapPin, Plus, Printer, Trash2 } from 'lucide-react';
import { api, getPosition } from './api';
import type { Language } from './data';
import { PS } from './partnerStrings';
import { OG, OV, parseTableLabels } from './orderStrings';
import { printStands } from './print';
import { initialLang, rememberLang } from './ui';
import { BetaBadge } from './components/BetaBadge';
import { LangPicker } from './components/LangPicker';
import { OrdersPanel, ding } from './components/venue/OrdersPanel';
import { MenuPanel, tableUrl } from './components/venue/MenuPanel';
import { readVenueToken, writeVenueToken } from './components/venue/useVenueToken';
import { CommandBox, FeedbackBox } from './components/venue/CommandBox';

const SESSION = 'snackpot-partner';
interface Session { id: string; name: string }
interface Draft { key: string; category: string; name: string; price: string; description?: string; allergens?: string[] }
interface Table { label: string; code: string }
type Status = { type: 'ok' | 'err'; text: string } | null;

const readSession = (): Session | null => {
  try { const s = JSON.parse(localStorage.getItem(SESSION) || 'null'); return s && readVenueToken(s.id) ? s : null; } catch { return null; }
};
const saveSession = (s: Session | null) => {
  try { if (s) localStorage.setItem(SESSION, JSON.stringify(s)); else localStorage.removeItem(SESSION); } catch { /* bez úložiska */ }
};
/** Prihlasovací kód = ID podniku + tajný kľúč (jeden reťazec, ľahko sa kopíruje) */
const loginCode = (id: string, token: string) => `${id}.${token}`;
const parseLoginCode = (c: string) => {
  const t = c.trim(); const i = t.lastIndexOf('.');
  return i > 0 ? { id: t.slice(0, i), token: t.slice(i + 1) } : null;
};

const input = 'w-full h-12 rounded-2xl bg-card2 border border-line px-4 text-white placeholder:text-muted';
const primary = 'press w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg disabled:opacity-40 flex items-center justify-center gap-2';
const secondary = 'press w-full h-12 rounded-2xl bg-card2 font-bold flex items-center justify-center gap-2';

/** Fotky zmenšíme (max. 2000 px), PDF pošleme tak, ako je. */
async function fileToPayload(f: File): Promise<{ data: string; mimeType: string }> {
  if (f.type === 'application/pdf' || !f.type.startsWith('image/')) {
    const data = await new Promise<string>((ok, err) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = err; r.readAsDataURL(f); });
    return { data, mimeType: f.type || 'application/pdf' };
  }
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return { data: c.toDataURL('image/jpeg', 0.85), mimeType: 'image/jpeg' };
}

export function PartnerApp() {
  const [lang, setLang] = useState<Language>(initialLang);
  const [session, setSession] = useState<Session | null>(readSession);
  const [screen, setScreen] = useState<'start' | 'login' | 'wizard' | 'portal'>(session ? 'portal' : 'start');
  const [rate, setRate] = useState('5 %');
  useEffect(() => { api('/api/partner/config').then((d) => setRate(`${Math.round(d.commissionRate * 1000) / 10} %`)).catch(() => {}); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const p = PS[lang];
  const onLang = (l: Language) => { setLang(l); rememberLang(l); };
  const signIn = (s: Session, token: string) => { writeVenueToken(s.id, token); saveSession(s); setSession(s); };

  return (
    <div className="min-h-screen bg-ink text-white">
      <div className="max-w-xl mx-auto px-4 pb-16">
        <header className="flex items-center gap-3 py-4">
          {screen !== 'start' && screen !== 'portal' && (
            <button onClick={() => setScreen('start')} aria-label={p.back} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><ArrowLeft className="w-5 h-5" /></button>
          )}
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <span className="text-2xl font-black tracking-tight">Snack<span className="brand-text">pot</span></span>
            <BetaBadge label={OG(lang).beta} info={OG(lang).betaInfo} />
          </div>
          <LangPicker lang={lang} onLang={onLang} />
        </header>

        {screen === 'start' && (
          <main className="pt-4">
            <h1 className="text-3xl font-black leading-tight">{p.title}</h1>
            <ul className="mt-5 space-y-3">
              {p.points.map((t) => <li key={t} className="flex gap-3"><Check className="w-5 h-5 shrink-0 text-gold mt-0.5" /><span>{t.replace('{rate}', rate)}</span></li>)}
            </ul>
            <p className="mt-4 text-sm text-muted">{p.betaNote}</p>
            <div className="mt-8 grid gap-3">
              <button onClick={() => setScreen('wizard')} className={primary}>{p.register}</button>
              <button onClick={() => setScreen('login')} className={secondary}>{p.haveCode}</button>
            </div>
          </main>
        )}

        {screen === 'login' && <Login lang={lang} onDone={(s, t) => { signIn(s, t); setScreen('portal'); }} />}

        {screen === 'wizard' && (
          <Wizard lang={lang} onSignedIn={signIn} onFinish={() => setScreen('portal')} />
        )}

        {screen === 'portal' && session && (
          <Portal lang={lang} session={session} onLogout={() => { writeVenueToken(session.id, ''); saveSession(null); setSession(null); setScreen('start'); }} />
        )}
      </div>
    </div>
  );
}

function Login({ lang, onDone }: { lang: Language; onDone: (s: Session, token: string) => void }) {
  const p = PS[lang];
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    const c = parseLoginCode(code);
    if (!c) return setErr(p.badCode);
    try {
      const d = await api(`/api/venue/${encodeURIComponent(c.id)}/info`, undefined, { authorization: `Bearer ${c.token}` });
      onDone({ id: d.venue.id, name: d.venue.name }, c.token);
    } catch { setErr(p.badCode); }
  };
  return (
    <main className="pt-4 space-y-4">
      <h1 className="text-2xl font-black">{p.loginTitle}</h1>
      <label className="block">
        <span className="text-sm text-muted">{p.loginCode}</span>
        <input value={code} onChange={(e) => { setCode(e.target.value); setErr(''); }} autoComplete="off" spellCheck={false} className={`${input} mt-1 font-mono`} />
      </label>
      {err && <p role="alert" className="rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{err}</p>}
      <button onClick={submit} disabled={!code.trim()} className={primary}>{p.login}</button>
    </main>
  );
}

function Wizard({ lang, onSignedIn, onFinish }: { lang: Language; onSignedIn: (s: Session, token: string) => void; onFinish: () => void }) {
  const p = PS[lang];
  const [step, setStep] = useState(1);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // krok 1
  const [form, setForm] = useState({ name: '', category: p.types[0], email: '', address: '', lat: undefined as number | undefined, lng: undefined as number | undefined });
  const [consent, setConsent] = useState(false);
  const [nearby, setNearby] = useState<{ id: string; name: string; category: string; lat: number; lng: number }[] | null>(null);
  const [finding, setFinding] = useState(false);
  // krok 2+
  const [venue, setVenue] = useState<Session | null>(null);
  const [token, setToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [importOn, setImportOn] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [count, setCount] = useState('10');
  const [extra, setExtra] = useState('');
  const [tables, setTables] = useState<Table[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const auth = { authorization: `Bearer ${token}` };

  useEffect(() => { api('/api/partner/config').then((d) => setImportOn(Boolean(d.menuImport))).catch(() => {}); }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  const findMine = () => run(async () => {
    setFinding(true);
    try {
      const pos = await getPosition();
      setForm((f) => ({ ...f, lat: pos.userLat, lng: pos.userLng }));
      const d = await api(`/api/nearby?lat=${pos.userLat}&lng=${pos.userLng}`);
      setNearby(d.venues.slice(0, 8));
    } finally { setFinding(false); }
  });

  const create = () => run(async () => {
    const d = await api('/api/partner/register', { ...form, lang, country: lang === 'de' ? 'AT' : undefined });
    const s = { id: d.venue.id, name: d.venue.name };
    setVenue(s); setToken(d.token); onSignedIn(s, d.token); setStep(2);
  });

  const upload = (f: File) => run(async () => {
    const payload = await fileToPayload(f);
    const d = await api(`/api/venue/${venue!.id}/menu/import`, payload, auth);
    setDrafts(d.items.map((i: Draft & { price: number }, k: number) => ({ ...i, key: `${k}-${i.name}`, price: String(i.price).replace('.', lang === 'en' ? '.' : ',') })));
  });

  const saveMenu = () => run(async () => {
    await api(`/api/venue/${venue!.id}/menu/bulk`, {
      replace: true,
      items: drafts.map((d) => ({ category: d.category, name: d.name, description: d.description, allergens: d.allergens, price: Number(d.price.replace(',', '.')) }))
    }, auth);
    setStep(4);
  });

  const makeTables = () => run(async () => {
    const labels = [...parseTableLabels(count || '0'), ...(extra.trim() ? parseTableLabels(extra) : [])];
    const d = await api(`/api/venue/${venue!.id}/tables`, { labels: [...new Set(labels)] }, auth);
    setTables(d.tables); setStep(5);
  });

  const v = OV(lang);
  const print = () => printStands(`Snackpot – ${venue!.name}`, tables.map((t) => ({ title: v.standHeadline, badge: `${OG(lang).table(t.label)} · ${venue!.name}`, sub: v.standSubPlain, url: tableUrl(venue!.id, t) })));
  const setDraft = (key: string, patch: Partial<Draft>) => setDrafts((l) => l.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const validDrafts = drafts.filter((d) => d.name.trim() && Number(d.price.replace(',', '.')) >= 0 && d.price.trim() !== '');

  return (
    <main className="pt-2">
      <p className="text-sm text-muted">{p.step(step, 5)}</p>
      <div className="mt-1 h-1.5 rounded-full bg-card2 overflow-hidden" role="progressbar" aria-label={p.step(step, 5)} aria-valuemin={1} aria-valuemax={5} aria-valuenow={step}>
        <div className="h-full brand-grad transition-all" style={{ width: `${step * 20}%` }} />
      </div>

      {step === 1 && (
        <section className="mt-5 space-y-4">
          <h1 className="text-2xl font-black">{p.venueTitle}</h1>
          <button onClick={findMine} disabled={finding} className={secondary}><MapPin className="w-5 h-5" /> {finding ? p.finding : p.findMine}</button>
          {nearby && (nearby.length === 0 ? <p className="text-sm text-muted">{p.noneNearby}</p> : (
            <div className="flex flex-wrap gap-2">
              {nearby.map((n) => (
                <button key={n.id} onClick={() => setForm((f) => ({ ...f, name: n.name, lat: n.lat, lng: n.lng }))}
                  className={`press min-h-11 px-4 rounded-full text-sm font-bold ${form.name === n.name ? 'bg-gold text-ink' : 'bg-card2'}`}>{n.name}</button>
              ))}
            </div>
          ))}
          <label className="block"><span className="text-sm text-muted">{p.name}</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="organization" className={`${input} mt-1`} /></label>
          <fieldset><legend className="text-sm text-muted">{p.type}</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {p.types.map((t) => (
                <button key={t} type="button" aria-pressed={form.category === t} onClick={() => setForm({ ...form, category: t })}
                  className={`press h-11 px-4 rounded-full text-sm font-bold ${form.category === t ? 'bg-white text-ink' : 'bg-card2'}`}>{t}</button>
              ))}
            </div>
          </fieldset>
          <label className="block"><span className="text-sm text-muted">{p.email}</span>
            <input type="email" inputMode="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" className={`${input} mt-1`} />
            <span className="block mt-1 text-xs text-muted">{p.emailHint}</span></label>
          <label className="block"><span className="text-sm text-muted">{p.address}</span>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} autoComplete="street-address" className={`${input} mt-1`} /></label>
          <label className="flex gap-3 items-start min-h-11">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-5 h-5 accent-[var(--color-gold)]" />
            <span className="text-sm">{p.consent} <a href="/datenschutz" target="_blank" rel="noreferrer" className="underline">{OG(lang).privacy}</a></span>
          </label>
          {err && <p role="alert" className="rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{err}</p>}
          <button onClick={create} disabled={busy || !consent || form.name.trim().length < 2 || !form.email.includes('@')} className={primary}>{p.create}</button>
        </section>
      )}

      {step === 2 && venue && (
        <section className="mt-5 space-y-4">
          <h1 className="text-2xl font-black">{p.codeTitle}</h1>
          <p className="text-muted">{p.codeText}</p>
          <code className="block break-all rounded-2xl bg-card2 border border-line p-4 font-mono text-gold select-all">{loginCode(venue.id, token)}</code>
          <button onClick={() => { navigator.clipboard?.writeText(loginCode(venue.id, token)).then(() => setCopied(true)).catch(() => {}); }} className={secondary}>
            {copied ? <Check className="w-5 h-5 text-gold" /> : <Copy className="w-5 h-5" />} {copied ? p.copied : p.copy}
          </button>
          <button onClick={() => setStep(3)} className={primary}>{p.next}</button>
        </section>
      )}

      {step === 3 && venue && (
        <section className="mt-5 space-y-4">
          <h1 className="text-2xl font-black">{p.menuTitle}</h1>
          {importOn && drafts.length === 0 && (
            <>
              <input ref={fileRef} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
              <button onClick={() => fileRef.current?.click()} disabled={busy} className={primary}><FileUp className="w-5 h-5" /> {busy ? p.menuReading : p.menuUpload}</button>
              <p className="text-sm text-muted">{p.menuUploadHint}</p>
            </>
          )}
          {drafts.length > 0 && <p className="text-sm text-muted">{p.menuCheck(drafts.length)}</p>}
          <ul className="space-y-2">
            {drafts.map((d) => (
              <li key={d.key} className="bg-card rounded-2xl border border-line p-3 grid grid-cols-[minmax(0,1fr)_6rem_2.75rem] gap-2 items-center">
                <input aria-label={p.itemName} value={d.name} onChange={(e) => setDraft(d.key, { name: e.target.value })} className={`${input} col-span-1`} />
                <input aria-label={p.price} inputMode="decimal" value={d.price} onChange={(e) => setDraft(d.key, { price: e.target.value })} className={`${input} text-right tabular-nums`} />
                <button onClick={() => setDrafts((l) => l.filter((x) => x.key !== d.key))} aria-label={`${p.remove}: ${d.name}`} className="press w-11 h-11 rounded-xl bg-card2 grid place-items-center"><Trash2 className="w-4 h-4" /></button>
                <input aria-label={p.category} value={d.category} onChange={(e) => setDraft(d.key, { category: e.target.value })} className="col-span-3 h-11 rounded-xl bg-transparent border border-line px-3 text-sm text-muted" />
                {d.allergens && d.allergens.length > 0 && (
                  <p className="col-span-3 text-xs text-muted">{OG(lang).allergens}: {d.allergens.join(', ')}</p>
                )}
              </li>
            ))}
          </ul>
          <button onClick={() => setDrafts((l) => [...l, { key: String(Date.now()), category: l[l.length - 1]?.category ?? p.menuTitle, name: '', price: '' }])} className={secondary}>
            <Plus className="w-5 h-5" /> {p.menuManual}
          </button>
          {err && <p role="alert" className="rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{err}</p>}
          <button onClick={saveMenu} disabled={busy || validDrafts.length === 0 || validDrafts.length !== drafts.length} className={primary}>{p.saveMenu(validDrafts.length)}</button>
          <button onClick={() => setStep(4)} className="press w-full min-h-11 text-muted underline">{p.skipMenu}</button>
        </section>
      )}

      {step === 4 && venue && (
        <section className="mt-5 space-y-4">
          <h1 className="text-2xl font-black">{p.tablesTitle}</h1>
          <label className="block"><span className="text-sm text-muted">{p.tablesCount}</span>
            <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, '').slice(0, 3))} className={`${input} mt-1 text-2xl font-black`} /></label>
          <label className="block"><span className="text-sm text-muted">{p.tablesExtra}</span>
            <input value={extra} onChange={(e) => setExtra(e.target.value)} className={`${input} mt-1`} /></label>
          {err && <p role="alert" className="rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{err}</p>}
          <button onClick={makeTables} disabled={busy || (!Number(count) && !extra.trim())} className={primary}>{p.createTables}</button>
        </section>
      )}

      {step === 5 && venue && (
        <section className="mt-5 space-y-4">
          <h1 className="text-2xl font-black">{p.doneTitle}</h1>
          <p className="text-muted">{p.doneText}</p>
          <button onClick={print} className={primary}><Printer className="w-5 h-5" /> {p.print(tables.length)}</button>
          {tables[0] && <a href={tableUrl(venue.id, tables[0])} target="_blank" rel="noreferrer" className={secondary}>{p.tryOrder} {tables[0].label}</a>}
          <button onClick={onFinish} className={secondary}>{p.openOrders}</button>
          <p className="text-sm text-muted">{p.noCashback}</p>
        </section>
      )}
    </main>
  );
}

function Portal({ lang, session, onLogout }: { lang: Language; session: Session; onLogout: () => void }) {
  const p = PS[lang];
  const [tab, setTab] = useState<'orders' | 'menu'>('orders');
  const [status, setStatus] = useState<Status>(null);
  const [shift, setShift] = useState(false);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);
  const token = readVenueToken(session.id);
  const [commands, setCommands] = useState(false);
  const [menuKey, setMenuKey] = useState(0);
  const [fb, setFb] = useState({ key: 0, text: '' });
  const [pricing, setPricing] = useState('');
  useEffect(() => { api('/api/partner/config').then((d) => setCommands(Boolean(d.menuImport))).catch(() => {}); }, []);
  useEffect(() => {
    api(`/api/venue/${encodeURIComponent(session.id)}/info`, undefined, { authorization: `Bearer ${token}` })
      .then((d) => { if (d.trial) setPricing(p.pricing(new Date(d.trial.trialEnd).toLocaleDateString(lang), `${Math.round(d.commissionRate * 1000) / 10} %`)); })
      .catch(() => {});
  }, [session.id, token, lang]);

  useEffect(() => {
    if (!status) return;
    const id = setTimeout(() => setStatus(null), 4000);
    return () => clearTimeout(id);
  }, [status]);

  // Obrazovka nezhasne počas smeny (po návrate do appky sa zámok obnoví)
  useEffect(() => {
    if (!shift) return;
    const take = async () => {
      try { lock.current = await (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* nepodporované */ }
    };
    take();
    const onVis = () => { if (document.visibilityState === 'visible') take(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); lock.current?.release().catch(() => {}); lock.current = null; };
  }, [shift]);

  return (
    <main>
      <div className="flex items-center gap-2">
        <h1 className="flex-1 min-w-0 text-2xl font-black truncate">{session.name}</h1>
        <button onClick={onLogout} aria-label={p.logout} title={p.logout} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><LogOut className="w-5 h-5" /></button>
      </div>
      <button onClick={() => { if (!shift) ding(); setShift(!shift); }} aria-pressed={shift}
        className={`press mt-3 w-full min-h-12 rounded-2xl font-black px-4 ${shift ? 'bg-gold/15 text-gold border border-gold/40' : 'brand-grad text-ink'}`}>
        {shift ? p.shiftOn : p.shift}
      </button>
      {!shift && <p className="mt-1 text-xs text-muted">{p.shiftInfo}</p>}
      {pricing && <p className="mt-2 text-xs text-muted">{pricing}</p>}
      {commands && (
        <div className="mt-4">
          <CommandBox lang={lang} venueId={session.id} token={token}
            onApplied={() => { setMenuKey((k) => k + 1); setTab('menu'); }}
            onFeedback={(text) => { setFb((f) => ({ key: f.key + 1, text })); setTimeout(() => document.getElementById('feedback')?.scrollIntoView({ behavior: 'smooth' }), 50); }} />
        </div>
      )}
      <div className="mt-4 flex gap-2" role="tablist">
        {(['orders', 'menu'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`press h-11 px-4 rounded-full text-sm font-bold ${tab === k ? 'bg-white text-ink' : 'bg-card2'}`}>{k === 'orders' ? p.orders : p.menu}</button>
        ))}
      </div>
      {status && <p role="status" className={`mt-3 rounded-2xl p-3 font-semibold ${status.type === 'ok' ? 'bg-gold/15 text-gold' : 'bg-coral/15 text-coral'}`}>{status.text}</p>}
      <div className="mt-4">
        {tab === 'orders'
          ? <OrdersPanel lang={lang} venueId={session.id} token={token} onStatus={setStatus} />
          : <MenuPanel key={menuKey} lang={lang} venueId={session.id} venueName={session.name} token={token} onStatus={setStatus} />}
      </div>
      <div className="mt-8">
        <FeedbackBox key={fb.key} lang={lang} venueId={session.id} token={token} prefill={fb.text} />
      </div>
    </main>
  );
}

