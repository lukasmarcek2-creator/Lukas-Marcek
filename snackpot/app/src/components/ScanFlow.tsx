import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Camera, Check, Keyboard, Lightbulb, MapPin, X } from 'lucide-react';
import { api, getPosition, pct, type LiveVenue } from '../api';
import { distanceMeters } from '../data';
import { haptic, venueEmoji, venueGradient, type Strings } from '../ui';
import { QrScanner } from './QrScanner';
import { CameraCapture } from './CameraCapture';
import type { CelebrationData } from './Celebration';
import { DEMO, DEMO_PHOTO, demoReceipt } from '../demo';

type Step = 'venue' | 'photo' | 'qr' | 'send';
const TIPS_KEY = 'snackpot-scan-tips';

/** Skenovanie na celú obrazovku v jasných krokoch: podnik → fotka → QR → odoslanie. */
export function ScanFlow({ s, venues, initialVenueId, onClose, onDone }: {
  s: Strings;
  venues: LiveVenue[];
  initialVenueId: string | null;
  onClose: () => void;
  onDone: (d: CelebrationData) => void;
}) {
  const partners = useMemo(() => venues.filter((v) => v.isPartner), [venues]);
  const [venueId, setVenueId] = useState<string | null>(initialVenueId);
  const [step, setStep] = useState<Step>(initialVenueId ? 'photo' : 'venue');
  const [gps, setGps] = useState<{ userLat: number; userLng: number; accuracy: number } | null>(null);
  const [gpsState, setGpsState] = useState<'loading' | 'ok' | 'none'>('loading');
  const [photo, setPhoto] = useState<string | null>(null);
  const [qr, setQr] = useState('');
  const [manual, setManual] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // tipy na sken bločku – automaticky pri prvom skenovaní, potom na ťuknutie
  const [tips, setTips] = useState(() => { try { return !localStorage.getItem(TIPS_KEY); } catch { return true; } });
  const closeTips = () => { setTips(false); try { localStorage.setItem(TIPS_KEY, '1'); } catch { /* nič */ } };
  const venue = partners.find((v) => v.id === venueId) ?? null;

  useEffect(() => {
    getPosition().then((p) => { setGps(p); setGpsState('ok'); }).catch(() => setGpsState('none'));
  }, []);

  const sorted = useMemo(() => {
    if (!gps) return partners.map((v) => ({ v, d: null as number | null }));
    return partners
      .map((v) => ({ v, d: distanceMeters(gps.userLat, gps.userLng, v.lat, v.lng) }))
      .sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  }, [partners, gps]);

  const steps: Step[] = ['venue', 'photo', 'qr', 'send'];
  const idx = steps.indexOf(step);

  const back = () => {
    setError(null);
    if (idx <= 0 || (step === 'photo' && initialVenueId)) onClose();
    else setStep(steps[idx - 1]);
  };

  const submit = async () => {
    if (!venue || !photo || !qr) return;
    setSending(true);
    setError(null);
    try {
      const position = gps ?? (DEMO ? {} : await getPosition());
      const d = await api('/api/verify-visit', { venueId: venue.id, imageBase64: photo, qrPayload: qr, ...position });
      onDone({
        status: d.status,
        amount: d.status === 'verified' ? d.credited : 0,
        percent: d.percent,
        bonuses: (d.bonuses ?? []).map((b: { note: string; amount: number }) => ({ note: b.note, amount: b.amount })),
        streak: d.streak ?? null
      });
    } catch (e) {
      haptic([40, 40, 40]);
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink flex justify-center">
      <div className="w-full max-w-md flex flex-col">
        <header className="flex items-center gap-3 p-4">
          <button onClick={back} aria-label={s.backBtn} className="press w-10 h-10 rounded-full bg-card grid place-items-center text-white"><ArrowLeft className="w-5 h-5" /></button>
          <div className="flex-1 flex gap-1.5">
            {steps.map((st, i) => (
              <div key={st} className={`h-1.5 flex-1 rounded-full ${i <= idx ? 'brand-grad' : 'bg-card2'}`} />
            ))}
          </div>
          <button onClick={onClose} aria-label={s.closeBtn} className="press w-10 h-10 rounded-full bg-card grid place-items-center text-white"><X className="w-5 h-5" /></button>
        </header>

        <main className="flex-1 overflow-y-auto px-5 pb-6">
          {venue && step !== 'venue' && (
            <button onClick={() => setStep('venue')} className="press mb-4 flex items-center gap-3 bg-card rounded-2xl p-2 pr-4 w-full text-left">
              <span className="w-10 h-10 rounded-xl grid place-items-center text-xl" style={{ background: venueGradient(venue.id) }}>{venueEmoji(venue.category)}</span>
              <span className="flex-1 min-w-0">
                <span className="block font-bold text-white truncate">{venue.name}</span>
                <span className="block text-xs text-muted">{pct(venue.newGuestPercent)} {s.firstVisit} · {pct(venue.cashbackPercent)} {s.back}</span>
              </span>
            </button>
          )}

          {step === 'venue' && (
            <section className="anim-rise">
              <h1 className="text-3xl font-black text-white">{s.whereAreYou}</h1>
              <p className="text-muted mt-1 flex items-center gap-1.5"><MapPin className="w-4 h-4" />{gpsState === 'loading' ? s.locating : gpsState === 'none' ? s.noGps : s.scanTitle}</p>
              <div className="mt-5 space-y-2">
                {sorted.map(({ v, d }, i) => (
                  <button
                    key={v.id}
                    onClick={() => { haptic(8); setVenueId(v.id); setStep('photo'); }}
                    className={`press w-full flex items-center gap-3 rounded-2xl p-3 text-left border ${i === 0 && d !== null ? 'border-gold bg-gold/10' : 'border-line bg-card'}`}
                  >
                    <span className="w-12 h-12 rounded-xl grid place-items-center text-2xl" style={{ background: venueGradient(v.id) }}>{venueEmoji(v.category)}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-white truncate">{v.name}</span>
                      <span className="block text-xs text-muted">
                        {d !== null && (d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} km`)}
                        {i === 0 && d !== null && ` · ${s.nearest}`}
                      </span>
                    </span>
                    <span className="font-black brand-text">{pct(v.newGuestPercent)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 'photo' && (
            <section className="anim-rise">
              <h1 className="text-3xl font-black text-white">{s.step1}</h1>
              <p className="text-muted mt-1">{s.step1Hint}</p>
              {photo ? (
                <>
                  <img src={photo} alt="" className="mt-6 w-full aspect-square object-cover rounded-3xl" />
                  <button onClick={() => setPhoto(null)} className="press mt-3 w-full h-12 rounded-2xl bg-card2 text-white font-semibold flex items-center justify-center gap-2">
                    <Camera className="w-5 h-5" /> {s.retake}
                  </button>
                </>
              ) : (
                <CameraCapture s={s} onPhoto={(d) => { setPhoto(d); haptic(10); setStep('qr'); }} />
              )}
              {DEMO && !photo && (
                <button onClick={() => { setPhoto(DEMO_PHOTO); setStep('qr'); }} className="press mt-4 w-full h-12 rounded-2xl bg-card2 text-white font-semibold">{s.demoPhoto}</button>
              )}
              {photo && <button onClick={() => setStep('qr')} className="press mt-4 w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg">{s.next}</button>}
            </section>
          )}

          {step === 'qr' && (
            <section className="anim-rise">
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-3xl font-black text-white">{s.step2}</h1>
                {!tips && !qr && (
                  <button onClick={() => setTips(true)} className="press shrink-0 h-11 px-3 rounded-full bg-card2 text-sm font-bold flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-gold" /> {s.tipsShow}
                  </button>
                )}
              </div>
              <p className="text-muted mt-1">{s.step2Hint}</p>
              {tips && !qr && (
                <section aria-labelledby="scan-tips" className="mt-4 rounded-3xl bg-card border border-gold/50 p-4">
                  <h2 id="scan-tips" className="font-black flex items-center gap-2"><Lightbulb className="w-5 h-5 text-gold" /> {s.tipsTitle}</h2>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {s.tips.map((x) => <li key={x} className="flex gap-2"><Check className="w-4 h-4 text-money shrink-0 mt-0.5" /> {x}</li>)}
                  </ul>
                  <button onClick={closeTips} className="press mt-3 w-full h-11 rounded-2xl bg-card2 font-bold">{s.tipsOk}</button>
                </section>
              )}
              <div className="mt-6">
                {qr ? (
                  <div className="rounded-3xl bg-money/15 text-money p-5 flex items-center gap-3 font-bold"><Check className="w-6 h-6" /> {s.qrOk}</div>
                ) : manual ? (
                  <textarea value={qr} onChange={(e) => setQr(e.target.value.trim())} placeholder={s.manualPh} rows={3}
                    className="w-full rounded-2xl bg-card border border-line p-4 font-mono text-sm text-white" />
                ) : (
                  <QrScanner
                    onResult={(t) => { haptic([15, 40, 15]); setQr(t); setStep('send'); }}
                    onError={() => { setError(s.camError); setManual(true); }}
                  />
                )}
              </div>
              {!qr && !manual && (
                <button onClick={() => setManual(true)} className="press mt-4 w-full h-12 rounded-2xl bg-card2 text-white font-semibold flex items-center justify-center gap-2">
                  <Keyboard className="w-5 h-5" /> {s.manual}
                </button>
              )}
              {DEMO && !qr && (
                <button onClick={() => { setQr(demoReceipt()); setStep('send'); }} className="press mt-3 w-full h-12 rounded-2xl bg-card2 text-white font-semibold">{s.demoReceipt}</button>
              )}
              {manual && qr && <button onClick={() => setStep('send')} className="press mt-4 w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg">{s.next}</button>}
            </section>
          )}

          {step === 'send' && (
            <section className="anim-rise">
              <h1 className="text-3xl font-black text-white">{s.step3}</h1>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {photo && <img src={photo} alt="" className="w-full aspect-square object-cover rounded-2xl" />}
                <div className="rounded-2xl bg-money/15 text-money grid place-items-center font-bold text-center p-3"><Check className="w-8 h-8" />{s.qrOk}</div>
              </div>
            </section>
          )}

          {error && <div role="alert" className="mt-4 rounded-2xl bg-coral/15 text-coral p-4 font-semibold">{error}</div>}
        </main>

        {step === 'send' && (
          <footer className="p-5 safe-bottom">
            <button onClick={submit} disabled={sending} className="press w-full h-16 rounded-2xl brand-grad text-ink font-black text-xl disabled:opacity-60">
              {sending ? s.sending : s.send}
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
