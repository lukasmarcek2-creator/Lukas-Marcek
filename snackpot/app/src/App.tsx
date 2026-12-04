import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Flame, Globe, MapPin, Search, ShieldCheck, ThumbsUp, X } from 'lucide-react';
import { VENUES, TRANSLATIONS, distanceMeters, type Language } from './data';
import { API_BASE, api, getPosition, type LiveVenue } from './api';
import { S, initialLang, rememberLang, fold, haptic, money, useCountUp, venueKind, type VenueKind } from './ui';
import { BottomNav, type NavTab } from './components/BottomNav';
import { StoryRail } from './components/StoryRail';
import { VenueCard } from './components/VenueCard';
import { VenueSheet } from './components/VenueSheet';
import { Celebration, type CelebrationData } from './components/Celebration';
import type { NearbyVenue } from './components/VenueMap';
import { Sheet } from './components/Sheet';
import { BetaBadge } from './components/BetaBadge';
import { useVenueToken } from './components/venue/useVenueToken';
import { OG, OV } from './orderStrings';
import { DEMO, DEMO_PIN, DEMO_VENUE_CODE } from './demo';
import { L as ML } from './meStrings';

// Ťažšie časti sa načítajú až pri použití (mapa, kamera, portál pre podniky, odmeny)
const VenueMap = lazy(() => import('./components/VenueMap').then((m) => ({ default: m.VenueMap })));
const ScanFlow = lazy(() => import('./components/ScanFlow').then((m) => ({ default: m.ScanFlow })));
const MeTab = lazy(() => import('./components/MeTab').then((m) => ({ default: m.MeTab })));
const VenueTab = lazy(() => import('./components/VenueTab').then((m) => ({ default: m.VenueTab })));
const WalletCard = lazy(() => import('./components/WalletCard').then((m) => ({ default: m.WalletCard })));
const GameCard = lazy(() => import('./components/GameCard').then((m) => ({ default: m.GameCard })));
const OrderFlow = lazy(() => import('./components/OrderFlow').then((m) => ({ default: m.OrderFlow })));
const OrdersPanel = lazy(() => import('./components/venue/OrdersPanel').then((m) => ({ default: m.OrdersPanel })));
const MenuPanel = lazy(() => import('./components/venue/MenuPanel').then((m) => ({ default: m.MenuPanel })));
const shareMonthCard = (lang: Language) => import('./components/MeTab').then((m) => m.shareMonthCard(lang));

/** Kostra počas načítania časti appky */
const Loading = () => <div className="mx-4 my-6 h-40 rounded-3xl bg-card border border-line animate-pulse" aria-busy="true" />;

/** Kým sa nenačíta server, zobrazíme statické dáta bez živých informácií. */
const STATIC_VENUES: LiveVenue[] = VENUES.map((v) => ({ ...v, happyHours: v.happyHours ?? [], happyHourNow: null, jackpot: false }));


/** Segmentový prepínač (Zoznam / Mapa, Prehľad / Dochádzka) */
function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex bg-card rounded-full p-1 border border-line">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => { haptic(6); onChange(v); }}
          className={`press flex-1 h-11 rounded-full text-sm font-bold ${value === v ? 'bg-white text-ink' : 'text-muted'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function App() {
  const [lang, setLangState] = useState<Language>(initialLang);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const s = S[lang];
  const t = TRANSLATIONS[lang];
  const setLang = (l: Language) => {
    setLangState(l);
    rememberLang(l);
  };

  const [tab, setTab] = useState<NavTab>('discover');
  const [venues, setVenues] = useState<LiveVenue[]>(STATIC_VENUES);
  const [me, setMe] = useState({ wallet: 0, pendingCount: 0, streakWeeks: 0, streakThisWeek: false });
  const [view, setView] = useState<'list' | 'map'>(DEMO ? 'list' : 'map');
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [scan, setScan] = useState<{ venueId: string | null } | null>(null);
  const [celebration, setCelebration] = useState<CelebrationData | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [nearby, setNearby] = useState<NearbyVenue[]>([]);
  const [filter, setFilter] = useState<'all' | 'happy' | VenueKind>('all');
  const [query, setQuery] = useState('');
  const [myPos, setMyPos] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbySheet, setNearbySheet] = useState<NearbyVenue | null>(null);
  const [wanted, setWanted] = useState<string[]>([]);
  const [businessView, setBusinessView] = useState<'dashboard' | 'orders' | 'menu' | 'clock'>('dashboard');
  const [ordering, setOrdering] = useState<{ venueId: string; table: string | null; code: string | null } | null>(null);
  const [businessVenueId, setBusinessVenueId] = useState(VENUES[0].id);

  const wallet = useCountUp(me.wallet);
  const sheetVenue = venues.find((v) => v.id === sheetId) ?? null;
  const partners = useMemo(() => venues.filter((v) => v.isPartner), [venues]);
  const matches = (v: { name: string; category: string }, live?: LiveVenue) => {
    if (query && !fold(`${v.name} ${v.category}`).includes(fold(query.trim()))) return false;
    if (filter === 'all') return true;
    if (filter === 'happy') return Boolean(live && (live.happyHourNow || live.jackpot));
    return venueKind(v.category) === filter;
  };
  const shownVenues = venues.filter((v) => matches(v, v));
  const shownPartners = shownVenues.filter((v) => v.isPartner);
  const shownNearby = filter === 'happy' ? [] : nearby.filter((v) => matches(v));
  const nearbySorted = useMemo(
    () => (myPos ? [...shownNearby].sort((a, b) => distanceMeters(myPos.lat, myPos.lng, a.lat, a.lng) - distanceMeters(myPos.lat, myPos.lng, b.lat, b.lng)) : shownNearby),
    [shownNearby, myPos]
  );
  const wantHere = async (v: NearbyVenue) => {
    try {
      await api('/api/venue-tip', { text: `${v.name} (${v.category})`, osmId: v.id });
      haptic([10, 30, 10]);
      setWanted((w) => [...w, v.id]);
      setToast({ type: 'ok', text: s.wanted });
    } catch (e) {
      setToast({ type: 'err', text: (e as Error).message });
    }
  };
  const dist = (v: { lat: number; lng: number }) => {
    if (!myPos) return '';
    const d = distanceMeters(myPos.lat, myPos.lng, v.lat, v.lng);
    return d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toLocaleString(lang, { maximumFractionDigits: 1 })} km`;
  };
  const businessVenue = partners.find((v) => v.id === businessVenueId) ?? partners[0];

  const locate = () =>
    getPosition()
      .then((p) => {
        setMyPos({ lat: p.userLat, lng: p.userLng });
        return api(`/api/nearby?lat=${p.userLat}&lng=${p.userLng}`);
      })
      .then((d) => setNearby(d.venues ?? []))
      .catch(() => setToast({ type: 'err', text: s.nearbyNoGps }));

  const refresh = () => {
    api('/api/me').then((d) => setMe({ wallet: d.wallet, pendingCount: d.pendingCount, streakWeeks: d.streakWeeks, streakThisWeek: Boolean(d.streakThisWeek) })).catch(() => {});
    api('/api/venues').then((d) => setVenues(d.venues)).catch(() => {});
  };

  useEffect(() => {
    refresh();
    // QR stojan na stole otvorí skenovanie rovno v danom podniku
    const q = new URLSearchParams(location.search);
    const fromStand = q.get('venue');
    // QR na stole s číslom stola → menu a objednávka; cashback stojan → skenovanie
    if (fromStand && q.get('table')) setOrdering({ venueId: fromStand, table: q.get('table'), code: q.get('t') });
    else if (fromStand) setScan({ venueId: fromStand });
    else if (new URLSearchParams(location.search).get('scan')) setScan({ venueId: null });
    // Poloha: automaticky len ak ju hosť už skôr povolil – inak na tlačidlo (žiadne vyskakovacie okno pri štarte)
    navigator.permissions?.query({ name: 'geolocation' as PermissionName })
      .then((st) => { if (st.state === 'granted') locate(); })
      .catch(() => {});
    const id = setInterval(refresh, 60_000); // happy hour / jackpot sa menia počas dňa
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  return (
    <div className="min-h-screen bg-ink text-white flex justify-center">
      <div className="w-full max-w-md pb-32">
        {/* Hlavička: peňaženka a séria – vždy na očiach */}
        <header className="sticky top-0 z-30 bg-ink/85 backdrop-blur-xl px-4 pt-4 pb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0"><div className="text-2xl font-black tracking-tight">Snack<span className="brand-text">pot</span></div><BetaBadge label={OG(lang).beta} info={OG(lang).betaInfo} /></div>
          <div className="flex items-center gap-2 shrink-0">
            {me.streakWeeks > 0 && (
              <button onClick={() => setTab('rewards')} title={me.streakThisWeek ? ML[lang].streakSafe : ML[lang].streakRisk(me.streakWeeks)}
                aria-label={`${ML[lang].streak} ${me.streakWeeks}. ${me.streakThisWeek ? ML[lang].streakSafe : ML[lang].streakRisk(me.streakWeeks)}`}
                className={`press relative flex items-center gap-1 rounded-full bg-card border px-3 h-11 text-sm font-bold ${me.streakThisWeek ? 'border-line text-coral' : 'border-gold text-gold'}`}>
                <Flame className="w-4 h-4" /> {me.streakWeeks}
                {!me.streakThisWeek && <span aria-hidden className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-gold border-2 border-ink" />}
              </button>
            )}
            <button onClick={() => setTab('rewards')} className="press rounded-full bg-card border border-line pl-3 pr-3.5 h-11 flex items-center gap-1.5">
              <span className="text-xs text-muted hidden min-[380px]:inline">{s.balance}</span>
              <span className="sr-only min-[380px]:hidden">{s.balance}</span>
              <span className="font-black text-money tabular-nums">{money(wallet, lang)}</span>
            </button>
          </div>
        </header>
        {DEMO && (
          <div className="mx-4 mt-1 rounded-2xl bg-card border border-line px-3 py-2 text-xs text-muted">
            {s.demoInfo} <b className="text-white">{DEMO_VENUE_CODE}</b>, {s.demoPin} <b className="text-white">{DEMO_PIN}</b>.
            <button onClick={() => setOrdering({ venueId: 'demo-4', table: '5', code: 'demo' })} className="press mt-2 w-full h-10 rounded-xl bg-card2 text-white font-bold">
              🍽️ {s.demoOrder('5')}
            </button>
          </div>
        )}
        {me.pendingCount > 0 && <div className="px-4 -mt-1 text-right text-xs text-muted">{s.pending(me.pendingCount)}</div>}

        {tab === 'discover' && (
          <>
            <h1 className="px-4 mt-3 text-[32px] leading-tight font-black">{s.hello}</h1>
            <StoryRail s={s} venues={venues} onOpen={(v) => setSheetId(v.id)} />
            <div className={`px-4 mt-5 ${DEMO ? 'hidden' : ''}`}>
              <Segmented value={view} onChange={setView} options={[['list', s.list], ['map', s.map]]} />
            </div>
            <div className="px-4 mt-3">
              <label className="flex items-center gap-2 h-12 rounded-2xl bg-card border border-line px-4">
                <Search className="w-5 h-5 text-muted shrink-0" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.searchPh} type="search"
                  className="flex-1 min-w-0 bg-transparent outline-none text-white placeholder:text-muted" />
              </label>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar px-4">
              {([['all', s.filterAll], ['happy', s.filterHappy], ['cafe', s.filterCafe], ['restaurant', s.filterRestaurant], ['bar', s.filterBar], ['bakery', s.filterBakery]] as [typeof filter, string][]).map(([f, label]) => (
                <button key={f} onClick={() => { haptic(6); setFilter(f); }} aria-pressed={filter === f}
                  className={`press shrink-0 h-11 px-4 rounded-full text-sm font-bold border ${filter === f ? 'bg-white text-ink border-white' : 'bg-card text-white border-line'}`}>
                  {label}
                </button>
              ))}
            </div>
            {view === 'map' ? (
              <div className="px-4 mt-4">
                <Suspense fallback={<Loading />}>
                  <VenueMap partners={shownPartners} nearby={shownNearby} me={myPos} onSelectPartner={setSheetId} onSelectNearby={setNearbySheet} />
                </Suspense>
                {myPos ? <p className="mt-2 text-xs text-muted">{s.osm}</p> : <NearMeButton label={s.nearMe} onClick={locate} />}
              </div>
            ) : (
              <div className="px-4 mt-4 space-y-4">
                {shownVenues.length === 0 && <p className="text-muted text-center py-8">{s.noResults}</p>}
                {[...shownVenues].sort((a, b) => Number(b.isPartner) - Number(a.isPartner) || Number(b.jackpot) - Number(a.jackpot)).map((v) => (
                  <VenueCard key={v.id} s={s} v={v} onOpen={() => setSheetId(v.id)} onScan={() => setScan({ venueId: v.id })} />
                ))}
                <section className="pt-4">
                  <h2 className="text-xl font-black flex items-center gap-2"><MapPin className="w-5 h-5 text-muted" /> {s.nearbyTitle}</h2>
                  {myPos ? <p className="text-sm text-muted">{s.nearbyHint}</p> : <NearMeButton label={s.nearMe} onClick={locate} />}
                  {nearbySorted.length > 0 && (
                    <ul className="mt-3 bg-card rounded-3xl border border-line divide-y divide-line">
                      {nearbySorted.slice(0, 12).map((v) => (
                        <li key={v.id} className="flex items-center gap-3 p-3">
                          <button onClick={() => setNearbySheet(v)} className="flex-1 min-w-0 text-left">
                            <span className="block font-semibold truncate">{v.name}</span>
                            <span className="block text-xs text-muted truncate">{v.category}{myPos && ` · ${dist(v)}`}</span>
                          </button>
                          <button onClick={() => wantHere(v)} disabled={wanted.includes(v.id)} aria-label={s.wantHere}
                            className="press shrink-0 h-10 px-3 rounded-full bg-card2 text-sm font-bold flex items-center gap-1.5 disabled:text-money">
                            <ThumbsUp className="w-4 h-4" /> {wanted.includes(v.id) ? '✓' : s.wantHere}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {nearbySorted.length > 0 && <p className="mt-2 text-xs text-muted">{s.osm}</p>}
                </section>
              </div>
            )}
          </>
        )}

        {tab === 'rewards' && (
          <div className="px-4 mt-3">
            <h1 className="text-[32px] font-black mb-4">{s.navRewards}</h1>
            <Suspense fallback={<Loading />}>
              <div className="mb-4"><WalletCard lang={lang} wallet={me.wallet} /></div>
              <div className="mb-4"><GameCard lang={lang} onStatus={setToast} /></div>
              <MeTab lang={lang} onStatus={setToast} />
            </Suspense>
          </div>
        )}

        {tab === 'venue' && businessVenue && (
          <div className="px-4 mt-3 space-y-4">
            <h1 className="text-[32px] font-black">{s.business}</h1>
            <select aria-label={s.business} value={businessVenue.id} onChange={(e) => setBusinessVenueId(e.target.value)}
              className="w-full h-12 rounded-2xl bg-card border border-line px-4 font-bold text-white">
              {partners.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
              {([['dashboard', s.dashboard], ['orders', OV(lang).orders], ['menu', OV(lang).menuTab], ['clock', s.timeclock]] as [typeof businessView, string][]).map(([id, label]) => (
                <button key={id} onClick={() => { haptic(6); setBusinessView(id); }} aria-pressed={businessView === id}
                  className={`press shrink-0 h-10 px-4 rounded-full text-sm font-bold border ${businessView === id ? 'bg-white text-ink border-white' : 'bg-card text-white border-line'}`}>
                  {label}
                </button>
              ))}
            </div>
            <Suspense fallback={<Loading />}>
            {businessView === 'dashboard' && <VenueTab lang={lang} venue={businessVenue} onStatus={setToast} />}
            {businessView === 'clock' && <StaffClock lang={lang} venueId={businessVenue.id} venueName={businessVenue.name} t={t} onStatus={setToast} />}
            {(businessView === 'orders' || businessView === 'menu') && (
              <VenueGate lang={lang} venueId={businessVenue.id}>
                {(token) => businessView === 'orders'
                  ? <OrdersPanel lang={lang} venueId={businessVenue.id} token={token} onStatus={setToast} />
                  : <MenuPanel lang={lang} venueId={businessVenue.id} venueName={businessVenue.name} token={token} onStatus={setToast} />}
              </VenueGate>
            )}
            </Suspense>
          </div>
        )}

        {tab === 'profile' && (
          <div className="px-4 mt-3 space-y-4">
            <h1 className="text-[32px] font-black">{s.profile}</h1>
            <div className="bg-card rounded-3xl border border-line p-5">
              <div className="flex items-center gap-2 font-bold"><Globe className="w-5 h-5 text-gold" /> {s.language}</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {([['sk', 'Slovenčina'], ['de', 'Deutsch'], ['en', 'English'], ['cs', 'Čeština'], ['hu', 'Magyar']] as [Language, string][]).map(([l, name]) => (
                  <button key={l} onClick={() => setLang(l)}
                    className={`press h-12 rounded-2xl font-bold ${lang === l ? 'brand-grad text-ink' : 'bg-card2 text-white'}`}>{name}</button>
                ))}
              </div>
            </div>
            <div className="bg-card rounded-3xl border border-line p-5 flex gap-3 text-sm text-muted">
              <ShieldCheck className="w-5 h-5 shrink-0 text-money" /> {s.privacy}
            </div>
            <p className="text-center text-sm text-muted space-x-4">
              <a className="underline" href={`${API_BASE}/impressum`}>Impressum</a>
              <a className="underline" href={`${API_BASE}/datenschutz#${lang === 'de' ? 'de' : lang === 'sk' || lang === 'cs' ? 'sk' : 'en'}`}>Datenschutz</a>
            </p>
          </div>
        )}
      </div>

      {toast && (
        <div className={`anim-rise fixed top-4 inset-x-4 z-[70] mx-auto max-w-md rounded-2xl p-4 font-semibold shadow-2xl ${toast.type === 'ok' ? 'bg-money text-ink' : 'bg-coral text-ink'}`}>
          {toast.text}
        </div>
      )}

      <BottomNav s={s} tab={tab} onTab={setTab} onScan={() => setScan({ venueId: null })} />

      {sheetVenue && (
        <VenueSheet s={s} lang={lang} v={sheetVenue} onClose={() => setSheetId(null)}
          onScan={() => { setSheetId(null); setScan({ venueId: sheetVenue.id }); }}
          onMenu={() => { setSheetId(null); setOrdering({ venueId: sheetVenue.id, table: null, code: null }); }}
          menuLabel={OG(lang).menu} />
      )}

      {nearbySheet && (
        <Sheet onClose={() => setNearbySheet(null)} labelledBy="nearby-title" closeLabel={s.closeBtn}>
          <div className="p-5 space-y-3 relative">
            <button onClick={() => setNearbySheet(null)} aria-label={s.closeBtn} className="press absolute top-3 right-3 w-11 h-11 rounded-full bg-card2 grid place-items-center"><X className="w-5 h-5" /></button>
            <h2 id="nearby-title" className="text-2xl font-black pr-12">{nearbySheet.name}</h2>
            <p className="text-muted">{nearbySheet.category}{myPos && ` · ${dist(nearbySheet)}`}</p>
            <p className="rounded-2xl bg-card2 p-3 text-sm text-muted">{s.notPartnerYet}</p>
            <button onClick={() => { wantHere(nearbySheet); setNearbySheet(null); }} disabled={wanted.includes(nearbySheet.id)}
              className="press w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg flex items-center justify-center gap-2 disabled:opacity-50">
              <ThumbsUp className="w-5 h-5" /> {s.wantHere}
            </button>
            <p className="text-xs text-muted text-center">{s.osm}</p>
          </div>
        </Sheet>
      )}

      <Suspense fallback={null}>
      {ordering && (
        <OrderFlow lang={lang} onLang={setLang} venueId={ordering.venueId} table={ordering.table} code={ordering.code}
          onClose={() => setOrdering(null)}
          onScan={(id) => { setOrdering(null); setScan({ venueId: id }); }} />
      )}

      {scan && (
        <ScanFlow s={s} venues={venues} initialVenueId={scan.venueId} onClose={() => setScan(null)}
          onDone={(d) => { setScan(null); setCelebration(d); refresh(); }} />
      )}

      </Suspense>

      {celebration && (
        <Celebration s={s} lang={lang} data={celebration} onClose={() => setCelebration(null)}
          onShare={() => shareMonthCard(lang).catch(() => {})} />
      )}
    </div>
  );
}

function NearMeButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="press mt-3 w-full h-12 rounded-2xl bg-card border border-line font-bold flex items-center justify-center gap-2">
      <MapPin className="w-5 h-5 text-gold" /> {label}
    </button>
  );
}

/** Zobrazí obsah až po prihlásení kódom podniku */
function VenueGate({ lang, venueId, children }: { lang: Language; venueId: string; children: (token: string) => JSX.Element }) {
  const v = OV(lang);
  const [token, setToken] = useVenueToken(venueId);
  const [input, setInput] = useState('');
  if (token) return children(token);
  return (
    <div className="bg-card rounded-3xl border border-line p-5 space-y-3">
      <p className="text-muted">{v.loginFirst}</p>
      <div className="flex gap-2">
        <input type="password" value={input} onChange={(e) => setInput(e.target.value)} placeholder={v.codePh}
          className="flex-1 min-w-0 h-12 rounded-2xl bg-card2 border border-line px-4 text-white" />
        <button onClick={() => setToken(input.trim())} disabled={!input.trim()} className="press h-12 px-4 rounded-2xl brand-grad text-ink font-black disabled:opacity-40">{v.loginBtn}</button>
      </div>
    </div>
  );
}

/** Dochádzka personálu – PIN + poloha priamo v podniku */
function StaffClock({ venueId, venueName, t, onStatus }: {
  lang: Language;
  venueId: string;
  venueName: string;
  t: (typeof TRANSLATIONS)['sk'];
  onStatus: (s: { type: 'ok' | 'err'; text: string }) => void;
}) {
  const [pin, setPin] = useState('');
  const [logs, setLogs] = useState<{ id: string; employeeName: string; timestamp: string; action: string }[]>([]);
  const clock = async (action: 'KOMMEN' | 'GEHT') => {
    if (pin.length !== 4) return onStatus({ type: 'err', text: t.pinLabel });
    try {
      const gps = await getPosition();
      const d = await api('/api/stempel', { venueId, pin, action, ...gps });
      setLogs(d.logs);
      haptic(20);
      onStatus({ type: 'ok', text: `${action} · ${new Date(d.entry.timestamp).toLocaleTimeString()}` });
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
    setPin('');
  };
  return (
    <div className="space-y-4">
      <div className="bg-card rounded-3xl border border-line p-5 text-center">
        <h2 className="font-black text-lg">{t.stempelTitle}</h2>
        <p className="text-sm text-muted mt-1">{t.stempelDesc}</p>
        <p className="text-sm font-bold mt-2">{venueName}</p>
        <input type="password" inputMode="numeric" maxLength={4} value={pin} aria-label={t.pinLabel}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••"
          className="mt-4 w-44 mx-auto block text-center text-3xl tracking-[0.5em] font-black bg-card2 border border-line rounded-2xl h-16 text-white" />
        <div className="grid grid-cols-2 gap-3 mt-4">
          <button onClick={() => clock('KOMMEN')} className="press h-14 rounded-2xl bg-money text-ink font-black">{t.btnKommen}</button>
          <button onClick={() => clock('GEHT')} className="press h-14 rounded-2xl bg-coral text-ink font-black">{t.btnGeht}</button>
        </div>
      </div>
      {logs.length > 0 && (
        <ul className="bg-card rounded-3xl border border-line divide-y divide-line">
          {logs.map((l) => (
            <li key={l.id} className="flex justify-between p-4 text-sm">
              <span className="font-semibold">{l.employeeName}</span>
              <span className="text-muted tabular-nums">{new Date(l.timestamp).toLocaleTimeString()}</span>
              <span className={`font-bold ${l.action === 'KOMMEN' ? 'text-money' : 'text-coral'}`}>{l.action}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default App;
