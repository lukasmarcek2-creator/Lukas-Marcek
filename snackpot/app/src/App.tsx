import React, { useEffect, useState } from 'react';
import { MapPin, Camera, QrCode, Clock, Award, Sparkles, CheckCircle2, AlertCircle, Gift } from 'lucide-react';
import { VENUES, TRANSLATIONS, Language, Venue } from './data';
import { VenueMap } from './components/VenueMap';

type Tab = 'radar' | 'verify' | 'stempel' | 'crowd';

/** Anonymné ID zariadenia – server podľa neho vedie peňaženku. */
function getDeviceId(): string {
  try {
    const saved = localStorage.getItem('snackpot-device-id');
    if (saved) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem('snackpot-device-id', id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
const DEVICE_ID = getDeviceId();

/** Skutočná poloha telefónu (nie súradnice podniku). */
function getPosition(): Promise<{ userLat: number; userLng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Zariadenie nepodporuje GPS.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ userLat: p.coords.latitude, userLng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => reject(new Error('Povoľte prístup k polohe, inak návštevu nevieme overiť.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

// V natívnej aplikácii beží frontend z capacitor://localhost, preto API potrebuje plnú adresu
// (nastaví sa pri builde: VITE_API_BASE=https://www.snackpot.eu npm run build).
const API_BASE = import.meta.env.VITE_API_BASE || '';

async function api(path: string, body?: unknown) {
  const res = await fetch(API_BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-user-id': DEVICE_ID },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.error || 'Server je nedostupný. Skúste to neskôr.');
  return data;
}

export function App() {
  const [lang, setLang] = useState<Language>('sk');
  const [activeTab, setActiveTab] = useState<Tab>('radar');
  const [wallet, setWallet] = useState<number>(0);
  const [pendingCash, setPendingCash] = useState<number>(0);
  const [xp, setXp] = useState<number>(0);
  const [selectedVenue, setSelectedVenue] = useState<Venue>(VENUES[0]);

  // Verify states
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [qrCodeText, setQrCodeText] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Stempel states
  const [pin, setPin] = useState<string>('');
  const [logs, setLogs] = useState<{ id: string; employeeName: string; timestamp: string; action: string }[]>([]);

  // Crowdsourcing state
  const [suggestedVenue, setSuggestedVenue] = useState<string>('');

  const t = TRANSLATIONS[lang];

  // Stav peňaženky vždy zo servera
  useEffect(() => {
    api('/api/me')
      .then((d) => { setWallet(d.wallet); setPendingCash(d.pending); setXp(d.xp); })
      .catch(() => {});
  }, []);

  // GDPR Face-Blurring / Canvas compression simulation before upload
  const handleCapturePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(reader.result as string);
      setStatusMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleVerifySubmit = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const gps = await getPosition();
      const data = await api('/api/verify-visit', {
        venueId: selectedVenue.id,
        imageBase64: photoPreview,
        qrPayload: qrCodeText,
        ...gps
      });
      setWallet(data.wallet);
      setPendingCash(data.pending);
      setXp(data.xp);
      setStatusMsg({
        type: 'ok',
        text:
          data.status === 'verified'
            ? `Schválené! +${data.credited.toFixed(2)} € & +${data.xpEarned} XP (${data.message})`
            : `Prijaté. ${data.pendingAmount.toFixed(2)} € čaká na overenie bločku (${data.message})`
      });
      setQrCodeText('');
      setPhotoPreview(null);
    } catch (err) {
      // Žiadne pripisovanie bez servera – peňaženku mení iba server.
      setStatusMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const handleStempel = async (action: 'KOMMEN' | 'GEHT') => {
    if (pin.length !== 4) {
      setStatusMsg({ type: 'err', text: 'Zadajte 4-miestny osobný PIN kód.' });
      return;
    }
    try {
      const gps = await getPosition();
      const data = await api('/api/stempel', { venueId: selectedVenue.id, pin, action, ...gps });
      setLogs(data.logs);
      setStatusMsg({
        type: 'ok',
        text: `${action} zaznamenané o ${new Date(data.entry.timestamp).toLocaleTimeString('sk-SK')} (GPS overené).`
      });
    } catch (err) {
      setStatusMsg({ type: 'err', text: (err as Error).message });
    }
    setPin('');
  };

  const handleSuggestVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestedVenue.trim()) return;
    try {
      await api('/api/venue-tip', { text: suggestedVenue });
      setStatusMsg({
        type: 'ok',
        text: `Ďakujeme! Podnik "${suggestedVenue}" sme prijali. Keď sa stane partnerom, získaš 10 € kredit.`
      });
      setSuggestedVenue('');
    } catch (err) {
      setStatusMsg({ type: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex justify-center">
      <div className="w-full max-w-md bg-slate-900 min-h-screen border-x border-slate-800 flex flex-col shadow-2xl">
        {/* Header */}
        <header className="bg-gradient-to-r from-teal-900 via-emerald-900 to-slate-900 p-4 border-b border-teal-500/30">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-xl font-black tracking-tight text-amber-400 flex items-center gap-1.5">
                👑 SNACKPOT
              </h1>
              <p className="text-[11px] text-teal-200 font-medium">{t.subtitle}</p>
            </div>
            <div className="flex gap-1">
              {(['sk', 'de', 'en'] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-2 py-1 rounded text-xs font-bold uppercase transition ${
                    lang === l ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          {/* Wallet & Gamification Bar */}
          <div className="mt-3 bg-slate-950/70 backdrop-blur rounded-xl p-3 border border-slate-800 flex justify-between items-center">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400 block">{t.wallet}</span>
              <span className="text-xl font-extrabold text-teal-400">{wallet.toFixed(2)} €</span>
              {pendingCash > 0 && (
                <span className="block text-[10px] text-slate-400">+{pendingCash.toFixed(2)} € čaká na overenie</span>
              )}
            </div>
            <div className="text-right">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
                <Award className="w-3.5 h-3.5 text-amber-400" /> Burger Liga
              </span>
              <span className="text-sm font-bold text-amber-400">{xp} XP</span>
            </div>
          </div>
        </header>

        {/* Navigation */}
        <nav className="grid grid-cols-4 bg-slate-950 border-b border-slate-800 text-xs font-bold">
          <button
            onClick={() => { setActiveTab('radar'); setStatusMsg(null); }}
            className={`py-3 flex flex-col items-center gap-1 border-b-2 transition ${
              activeTab === 'radar' ? 'border-amber-400 text-amber-400 bg-slate-900/60' : 'border-transparent text-slate-400'
            }`}
          >
            <MapPin className="w-4 h-4" />
            {t.tabRadar}
          </button>
          <button
            onClick={() => { setActiveTab('verify'); setStatusMsg(null); }}
            className={`py-3 flex flex-col items-center gap-1 border-b-2 transition ${
              activeTab === 'verify' ? 'border-teal-400 text-teal-400 bg-slate-900/60' : 'border-transparent text-slate-400'
            }`}
          >
            <Camera className="w-4 h-4" />
            {t.tabVerify}
          </button>
          <button
            onClick={() => { setActiveTab('stempel'); setStatusMsg(null); }}
            className={`py-3 flex flex-col items-center gap-1 border-b-2 transition ${
              activeTab === 'stempel' ? 'border-sky-400 text-sky-400 bg-slate-900/60' : 'border-transparent text-slate-400'
            }`}
          >
            <Clock className="w-4 h-4" />
            {t.tabStempel}
          </button>
          <button
            onClick={() => { setActiveTab('crowd'); setStatusMsg(null); }}
            className={`py-3 flex flex-col items-center gap-1 border-b-2 transition ${
              activeTab === 'crowd' ? 'border-purple-400 text-purple-400 bg-slate-900/60' : 'border-transparent text-slate-400'
            }`}
          >
            <Gift className="w-4 h-4" />
            {t.tabCrowd}
          </button>
        </nav>

        {/* Status Toast */}
        {statusMsg && (
          <div
            className={`mx-4 mt-3 p-3 rounded-lg text-xs font-medium flex items-start gap-2 border ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200'
                : 'bg-rose-950/80 border-rose-500/50 text-rose-200'
            }`}
          >
            {statusMsg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Main Content */}
        <main className="p-4 flex-1 overflow-y-auto">
          {activeTab === 'radar' && (
            <div>
              <h2 className="text-sm font-bold text-slate-200 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" /> {t.radarTitle}
              </h2>
              <VenueMap venues={VENUES} selectedVenue={selectedVenue} onSelectVenue={setSelectedVenue} />

              <div className="space-y-2.5">
                {VENUES.map((venue) => (
                  <div
                    key={venue.id}
                    onClick={() => {
                      setSelectedVenue(venue);
                      if (venue.isPartner) setActiveTab('verify');
                    }}
                    className={`p-3.5 rounded-xl border transition cursor-pointer ${
                      venue.isPartner
                        ? 'bg-gradient-to-r from-slate-800/90 to-emerald-950/40 border-amber-400/50 hover:border-amber-400 shadow-md'
                        : 'bg-slate-800/40 border-slate-800 opacity-65 hover:opacity-90'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white">
                            {venue.isPartner ? '👑' : '⚪'} {venue.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {venue.category}
                        </p>
                        {venue.happyHourBonus && (
                          <span className="inline-block mt-1.5 text-[10px] font-bold bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded">
                            ⚡ Happy Hour {venue.happyHourBonus}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        {venue.isPartner ? (
                          <span className="inline-block bg-amber-400 text-slate-950 font-black text-xs px-2.5 py-1 rounded-lg">
                            +{venue.reward.toFixed(2)} €
                          </span>
                        ) : (
                          <span className="text-[10px] uppercase font-semibold text-slate-500 border border-slate-700 px-2 py-0.5 rounded">
                            {t.nonPartnerBadge}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'verify' && (
            <div className="space-y-4">
              <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700">
                <div className="text-xs text-amber-400 font-bold uppercase">Vybraný podnik</div>
                <div className="text-base font-extrabold text-white mt-0.5">{selectedVenue.name}</div>
                <div className="text-xs text-teal-400 font-semibold">
                  Odmena za návštevu: +{(selectedVenue.reward || 2.0).toFixed(2)} € + 150 XP
                </div>
              </div>

              <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                <label className="block text-xs font-bold text-slate-200 mb-2">{t.step1Food}</label>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleCapturePhoto}
                  className="block w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-teal-500 file:text-slate-950 hover:file:bg-teal-400 cursor-pointer"
                />
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="Náhľad jedla"
                    className="mt-3 w-full h-36 object-cover rounded-lg border border-slate-600"
                  />
                )}
                <p className="text-[10px] text-slate-400 mt-2">
                  📷 Fotka slúži iba na overenie návštevy a nezverejňuje sa.
                </p>
              </div>

              <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                <label className="block text-xs font-bold text-slate-200 mb-2 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-amber-400" /> {t.step2Receipt}
                </label>
                <input
                  type="text"
                  value={qrCodeText}
                  onChange={(e) => setQrCodeText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-teal-300"
                  placeholder="Naskenovaný QR kód z bločku (e-Kasa / RKSV)..."
                />
              </div>

              <button
                onClick={handleVerifySubmit}
                disabled={loading || !photoPreview || !qrCodeText.trim()}
                className="w-full py-3.5 rounded-xl font-black text-sm uppercase tracking-wide bg-gradient-to-r from-amber-400 to-teal-400 text-slate-950 shadow-lg hover:opacity-95 transition disabled:opacity-50"
              >
                {loading ? 'Overujem cez Gemini AI...' : t.btnVerify}
              </button>
            </div>
          )}

          {activeTab === 'stempel' && (
            <div className="space-y-4">
              <div className="bg-slate-800/70 p-4 rounded-xl border border-sky-500/30 text-center">
                <h2 className="text-sm font-extrabold text-sky-400 uppercase">{t.stempelTitle}</h2>
                <p className="text-xs text-slate-400 mt-1">{t.stempelDesc}</p>

                <div className="my-4 mx-auto w-28 h-28 bg-white rounded-xl border-4 border-sky-400 flex flex-col items-center justify-center text-slate-950">
                  <QrCode className="w-12 h-12" />
                  <span className="text-[9px] font-black mt-1">QR-CODE GASTRO</span>
                </div>

                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t.pinLabel}</label>
                <input
                  type="password"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-40 mx-auto block text-center text-xl tracking-[0.5em] font-bold bg-slate-950 border border-slate-700 rounded-lg py-2 text-white"
                />

                <div className="grid grid-cols-2 gap-2.5 mt-4">
                  <button
                    onClick={() => handleStempel('KOMMEN')}
                    className="py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs uppercase hover:bg-emerald-400 transition"
                  >
                    {t.btnKommen}
                  </button>
                  <button
                    onClick={() => handleStempel('GEHT')}
                    className="py-2.5 rounded-lg bg-rose-600 text-white font-black text-xs uppercase hover:bg-rose-500 transition"
                  >
                    {t.btnGeht}
                  </button>
                </div>
              </div>

              <div className="bg-slate-800/40 rounded-xl border border-slate-800 overflow-hidden">
                <div className="px-3 py-2 bg-slate-950 text-[11px] font-bold text-sky-400 uppercase">
                  Posledné záznamy dochádzky ({selectedVenue.name})
                </div>
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-800">
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td className="p-2.5 font-medium text-slate-200">{l.employeeName}</td>
                        <td className="p-2.5 font-mono text-slate-400">{new Date(l.timestamp).toLocaleTimeString('sk-SK')}</td>
                        <td
                          className={`p-2.5 font-bold ${
                            l.action === 'KOMMEN' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {l.action}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'crowd' && (
            <form onSubmit={handleSuggestVenue} className="bg-slate-800/60 p-4 rounded-xl border border-purple-500/30 space-y-3">
              <h2 className="text-base font-extrabold text-amber-400">{t.crowdTitle}</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{t.crowdDesc}</p>
              <input
                type="text"
                value={suggestedVenue}
                onChange={(e) => setSuggestedVenue(e.target.value)}
                placeholder="Názov podniku a mesto (napr. Bistro St. Germain, BA)..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wide hover:bg-amber-300 transition"
              >
                {t.crowdBtn}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
