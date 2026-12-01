import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BarChart3, Printer, Zap } from 'lucide-react';
import { api, pct, type LiveVenue } from '../api';
import { money } from '../ui';
import type { Language } from '../data';

const L = {
  sk: {
    title: 'Pre podnik', login: 'Prístupový kód podniku', loginBtn: 'Prihlásiť', logout: 'Odhlásiť',
    days: 'Posledných 30 dní', visits: 'Overené návštevy', newGuests: 'Noví hostia', returning: 'Vracajúci sa',
    revenue: 'Tržby od hostí Snackpotu', cost: 'Cashback + poplatok', share: 'z tržieb', byHour: 'Návštevy podľa hodiny',
    hh: 'Happy hour dnes', hhDesc: 'Naplňte slabé hodiny – hostia v okolí uvidia vyšší cashback.', from: 'Od', to: 'Do', mult: 'Násobok',
    hhOn: 'Zapnúť na dnes', hhOff: 'Zrušiť', hhActive: (f: string, t: string, m: number) => `Aktívna ${f}–${t}, ×${m}`,
    rules: (a: string, b: string, m: number) => `Cashback ${a} (prvá návšteva ${b}), max ${m} € na návštevu`,
    stand: 'QR stojan na stôl', standDesc: 'Vytlačte a položte na stoly. Hostia si stiahnu appku priamo pri vás.', print: 'Tlačiť stojan',
    trial: (d: string, n: string, m: number) => `Skúšobná doba zadarmo do ${d}. Potom tarif ${n}: ${m} € mesačne + 0,50 € za overenú návštevu.`,
    paid: (n: string, m: number) => `Tarif ${n}: ${m} € mesačne + 0,50 € za overenú návštevu.`,
    standHeadline: 'Peniaze späť za tento obed', standSub: 'Naskenujte, odfoťte jedlo a bloček – cashback ide do appky.'
  },
  de: {
    title: 'Für Lokale', login: 'Zugangscode des Lokals', loginBtn: 'Anmelden', logout: 'Abmelden',
    days: 'Letzte 30 Tage', visits: 'Bestätigte Besuche', newGuests: 'Neue Gäste', returning: 'Stammgäste',
    revenue: 'Umsatz durch Snackpot-Gäste', cost: 'Cashback + Gebühr', share: 'vom Umsatz', byHour: 'Besuche nach Uhrzeit',
    hh: 'Happy Hour heute', hhDesc: 'Ruhige Stunden füllen – Gäste in der Nähe sehen mehr Cashback.', from: 'Von', to: 'Bis', mult: 'Faktor',
    hhOn: 'Für heute aktivieren', hhOff: 'Beenden', hhActive: (f: string, t: string, m: number) => `Aktiv ${f}–${t}, ×${m}`,
    rules: (a: string, b: string, m: number) => `Cashback ${a} (Erstbesuch ${b}), max. ${m} € pro Besuch`,
    stand: 'QR-Tischaufsteller', standDesc: 'Ausdrucken und auf die Tische stellen. Gäste laden die App direkt bei Ihnen.', print: 'Aufsteller drucken',
    trial: (d: string, n: string, m: number) => `Kostenlose Testphase bis ${d}. Danach Tarif ${n}: ${m} € pro Monat + 0,50 € pro bestätigtem Besuch.`,
    paid: (n: string, m: number) => `Tarif ${n}: ${m} € pro Monat + 0,50 € pro bestätigtem Besuch.`,
    standHeadline: 'Geld zurück für dieses Essen', standSub: 'Scannen, Essen und Beleg fotografieren – Cashback landet in der App.'
  },
  en: {
    title: 'For venues', login: 'Venue access code', loginBtn: 'Sign in', logout: 'Sign out',
    days: 'Last 30 days', visits: 'Verified visits', newGuests: 'New guests', returning: 'Returning',
    revenue: 'Revenue from Snackpot guests', cost: 'Cashback + fee', share: 'of revenue', byHour: 'Visits by hour',
    hh: 'Happy hour today', hhDesc: 'Fill quiet hours – nearby guests see higher cashback.', from: 'From', to: 'To', mult: 'Multiplier',
    hhOn: 'Turn on for today', hhOff: 'Cancel', hhActive: (f: string, t: string, m: number) => `Active ${f}–${t}, ×${m}`,
    rules: (a: string, b: string, m: number) => `Cashback ${a} (first visit ${b}), max €${m} per visit`,
    stand: 'QR table stand', standDesc: 'Print it and put it on tables. Guests get the app right at your place.', print: 'Print stand',
    trial: (d: string, n: string, m: number) => `Free trial until ${d}. Then plan ${n}: €${m} per month + €0.50 per verified visit.`,
    paid: (n: string, m: number) => `Plan ${n}: €${m} per month + €0.50 per verified visit.`,
    standHeadline: 'Money back for this meal', standSub: 'Scan, snap your food and receipt – cashback goes to the app.'
  },
  cs: {
    title: 'Pro podnik', login: 'Přístupový kód podniku', loginBtn: 'Přihlásit', logout: 'Odhlásit',
    days: 'Posledních 30 dní', visits: 'Ověřené návštěvy', newGuests: 'Noví hosté', returning: 'Vracející se',
    revenue: 'Tržby od hostů Snackpotu', cost: 'Cashback + poplatek', share: 'z tržeb', byHour: 'Návštěvy podle hodin',
    hh: 'Happy hour dnes', hhDesc: 'Naplňte slabé hodiny – hosté v okolí uvidí vyšší cashback.', from: 'Od', to: 'Do', mult: 'Násobek',
    hhOn: 'Zapnout na dnes', hhOff: 'Zrušit', hhActive: (f: string, t: string, m: number) => `Aktivní ${f}–${t}, ×${m}`,
    rules: (a: string, b: string, m: number) => `Cashback ${a} (první návštěva ${b}), max ${m} € za návštěvu`,
    stand: 'QR stojánek na stůl', standDesc: 'Vytiskněte a položte na stoly. Hosté si stáhnou appku přímo u vás.', print: 'Tisknout stojánek',
    trial: (d: string, n: string, m: number) => `Zkušební doba zdarma do ${d}. Poté tarif ${n}: ${m} € měsíčně + 0,50 € za ověřenou návštěvu.`,
    paid: (n: string, m: number) => `Tarif ${n}: ${m} € měsíčně + 0,50 € za ověřenou návštěvu.`,
    standHeadline: 'Peníze zpět za tento oběd', standSub: 'Naskenujte, vyfoťte jídlo a účtenku – cashback jde do appky.'
  },
  hu: {
    title: 'Vendéglátóhelyeknek', login: 'A hely hozzáférési kódja', loginBtn: 'Belépés', logout: 'Kilépés',
    days: 'Elmúlt 30 nap', visits: 'Igazolt látogatások', newGuests: 'Új vendégek', returning: 'Visszatérők',
    revenue: 'Bevétel Snackpot-vendégektől', cost: 'Cashback + díj', share: 'a bevételből', byHour: 'Látogatások óránként',
    hh: 'Happy hour ma', hhDesc: 'Töltse fel a csendes órákat – a közeli vendégek magasabb cashbacket látnak.', from: 'Ettől', to: 'Eddig', mult: 'Szorzó',
    hhOn: 'Bekapcsolás mára', hhOff: 'Leállítás', hhActive: (f: string, t: string, m: number) => `Aktív ${f}–${t}, ×${m}`,
    rules: (a: string, b: string, m: number) => `Cashback ${a} (első látogatás ${b}), max. ${m} € látogatásonként`,
    stand: 'QR asztali tábla', standDesc: 'Nyomtassa ki és tegye az asztalokra. A vendégek ott helyben letöltik az appot.', print: 'Tábla nyomtatása',
    trial: (d: string, n: string, m: number) => `Ingyenes próbaidő eddig: ${d}. Utána ${n} csomag: havi ${m} € + 0,50 € igazolt látogatásonként.`,
    paid: (n: string, m: number) => `${n} csomag: havi ${m} € + 0,50 € igazolt látogatásonként.`,
    standHeadline: 'Pénz vissza ezért az ebédért', standSub: 'Szkennelje be, fotózza le az ételt és a blokkot – a cashback az appba megy.'
  }
};

interface Stats {
  visits: number; newGuests: number; returningGuests: number; revenue: number;
  cashbackCost: number; fees: number; costShare: number; byHour: number[];
}

const STAND_URL = (venueId: string) => `https://www.snackpot.eu/app/?venue=${encodeURIComponent(venueId)}&src=stand`;

export function VenueTab({ lang, venue, onStatus }: {
  lang: Language;
  venue: LiveVenue;
  onStatus: (s: { type: 'ok' | 'err'; text: string }) => void;
}) {
  const t = L[lang];
  const storageKey = `snackpot-venue-token-${venue.id}`;
  const [token, setToken] = useState<string>(() => {
    try { return localStorage.getItem(storageKey) || ''; } catch { return ''; }
  });
  const [input, setInput] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [trial, setTrial] = useState<{ plan: string; trialEnd: string; inTrial: boolean } | null>(null);
  const [plans, setPlans] = useState<Record<string, { name: string; monthly: number }>>({});
  const [hhToday, setHhToday] = useState<{ from: string; to: string; multiplier: number } | null>(null);
  const [hh, setHh] = useState({ from: '14:00', to: '17:00', multiplier: 2 });
  const auth = { authorization: `Bearer ${token}` };

  const load = async () => {
    if (!token) return;
    try {
      const d = await api(`/api/venue/${venue.id}/stats`, undefined, auth);
      setStats(d.stats);
      setHhToday(d.happyHourToday);
      setTrial(d.trial);
      setPlans(d.plans ?? {});
    } catch (e) {
      setStats(null);
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };
  useEffect(() => { load(); }, [token, venue.id]);

  const login = () => {
    try { localStorage.setItem(storageKey, input.trim()); } catch {}
    setToken(input.trim());
    setInput('');
  };
  const logout = () => {
    try { localStorage.removeItem(storageKey); } catch {}
    setToken('');
    setStats(null);
  };

  const setHappyHour = async (cancel = false) => {
    try {
      const d = await api(`/api/venue/${venue.id}/happy-hour`, cancel ? { cancel: true } : hh, auth);
      setHhToday(d.happyHourToday);
      setTrial(d.trial);
      setPlans(d.plans ?? {});
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const printStand = async () => {
    const qr = await QRCode.toDataURL(STAND_URL(venue.id), { width: 600, margin: 1 });
    const w = window.open('', '_blank');
    if (!w) return;
    const doc = w.document;
    doc.title = `Snackpot – ${venue.name}`;
    doc.body.style.cssText = 'margin:0;font-family:system-ui,sans-serif;display:flex;justify-content:center';
    const box = doc.createElement('div');
    box.style.cssText = 'width:148mm;min-height:210mm;padding:14mm;box-sizing:border-box;text-align:center;background:#f5a300;color:#3a2700';
    const h = (tag: string, text: string, css: string) => {
      const el = doc.createElement(tag);
      el.textContent = text;
      el.style.cssText = css;
      box.appendChild(el);
    };
    h('div', 'SNACKPOT', 'font-weight:900;font-size:34px;letter-spacing:2px');
    h('h1', t.standHeadline, 'font-size:30px;margin:10mm 0 4mm');
    h('div', `${pct(venue.newGuestPercent)} · ${venue.name}`, 'font-size:22px;font-weight:700');
    const img = doc.createElement('img');
    img.src = qr;
    img.style.cssText = 'width:80mm;height:80mm;margin:8mm auto;display:block;background:#fff;padding:3mm';
    box.appendChild(img);
    h('p', t.standSub, 'font-size:16px');
    doc.body.appendChild(box);
    img.onload = () => w.print();
  };

  const card = 'bg-card p-5 rounded-3xl border border-line space-y-3';
  const maxHour = stats ? Math.max(1, ...stats.byHour) : 1;

  return (
    <div className="space-y-3">
      <div className={card}>
        <p className="text-xs text-muted">{t.rules(pct(venue.cashbackPercent), pct(venue.newGuestPercent), venue.maxCashback)}</p>
        {!token ? (
          <div className="flex gap-2">
            <input
              type="password"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.login}
              className="flex-1 bg-card2 border border-line rounded-2xl px-3 py-2 text-xs text-white"
            />
            <button onClick={login} disabled={!input.trim()} className="px-3 rounded-2xl bg-sky-400 text-ink font-bold text-xs disabled:opacity-40">{t.loginBtn}</button>
          </div>
        ) : (
          <button onClick={logout} className="text-xs text-muted underline">{t.logout}</button>
        )}
      </div>

      {stats && (
        <>
          {trial && plans[trial.plan] && (
            <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-xs text-emerald-200">
              {trial.inTrial
                ? t.trial(new Date(trial.trialEnd).toLocaleDateString(lang), plans[trial.plan].name, plans[trial.plan].monthly)
                : t.paid(plans[trial.plan].name, plans[trial.plan].monthly)}
            </div>
          )}
          <div className={card}>
            <h3 className="font-extrabold text-money flex items-center gap-2"><BarChart3 className="w-4 h-4" /> {t.days}</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[[t.visits, stats.visits], [t.newGuests, stats.newGuests], [t.returning, stats.returningGuests]].map(([label, n]) => (
                <div key={String(label)} className="bg-card2 rounded-2xl p-2">
                  <div className="text-xl font-black text-white">{n}</div>
                  <div className="text-xs text-muted">{label}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sm"><span className="text-muted">{t.revenue}</span><b className="text-money">{money(stats.revenue, lang)}</b></div>
            <div className="flex justify-between text-xs">
              <span className="text-muted">{t.cost}</span>
              <b className="text-gold">{money(stats.cashbackCost + stats.fees, lang)} ({pct(stats.costShare).replace('.', lang === 'en' ? '.' : ',')} {t.share})</b>
            </div>
            <div className="text-xs text-muted pt-1">{t.byHour}</div>
            <div className="flex items-end gap-[2px] h-16">
              {stats.byHour.map((n, h) => (
                <div key={h} title={`${h}:00 – ${n}`} className="flex-1 bg-teal-400/80 rounded-t" style={{ height: `${(n / maxHour) * 100}%`, minHeight: n ? 2 : 0 }} />
              ))}
            </div>
            <div className="flex justify-between text-[9px] text-muted"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>
          </div>

          <div className={card}>
            <h3 className="font-extrabold text-gold flex items-center gap-2"><Zap className="w-4 h-4" /> {t.hh}</h3>
            <p className="text-xs text-muted">{t.hhDesc}</p>
            {hhToday ? (
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-amber-300">{t.hhActive(hhToday.from, hhToday.to, hhToday.multiplier)}</span>
                <button onClick={() => setHappyHour(true)} className="px-3 py-1.5 rounded-2xl bg-card2 text-xs font-bold">{t.hhOff}</button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-xs text-muted">
                  <label>{t.from}<input type="time" value={hh.from} onChange={(e) => setHh({ ...hh, from: e.target.value })} className="w-full bg-card2 border border-line rounded px-2 py-1.5 text-xs text-white" /></label>
                  <label>{t.to}<input type="time" value={hh.to} onChange={(e) => setHh({ ...hh, to: e.target.value })} className="w-full bg-card2 border border-line rounded px-2 py-1.5 text-xs text-white" /></label>
                  <label>{t.mult}
                    <select value={hh.multiplier} onChange={(e) => setHh({ ...hh, multiplier: Number(e.target.value) })} className="w-full bg-card2 border border-line rounded px-2 py-1.5 text-xs text-white">
                      {[1.5, 2, 3].map((m) => <option key={m} value={m}>×{m}</option>)}
                    </select>
                  </label>
                </div>
                <button onClick={() => setHappyHour()} className="w-full h-12 press rounded-2xl brand-grad text-ink font-black text-base">{t.hhOn}</button>
              </>
            )}
          </div>
        </>
      )}

      <div className={card}>
        <h3 className="font-extrabold text-purple-300 flex items-center gap-2"><Printer className="w-4 h-4" /> {t.stand}</h3>
        <p className="text-xs text-muted">{t.standDesc}</p>
        <button onClick={printStand} className="w-full h-12 press rounded-2xl bg-purple-400 text-ink font-black text-base">{t.print}</button>
      </div>
    </div>
  );
}
