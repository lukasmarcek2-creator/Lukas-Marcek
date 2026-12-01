import { useEffect } from 'react';
import { BookOpen, Clock, ScanLine, X, Zap } from 'lucide-react';
import { pct, type LiveVenue } from '../api';
import { fmtDuration, venueEmoji, venueGradient, type Strings } from '../ui';
import { useHappyCountdown } from './VenueCard';

const DAYS: Record<string, string[]> = {
  sk: ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'],
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  cs: ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'],
  hu: ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V']
};

/** Detail podniku ako spodný panel (bottom sheet). */
export function VenueSheet({ s, lang, v, onClose, onScan, onMenu, menuLabel }: {
  s: Strings;
  lang: string;
  v: LiveVenue;
  onClose: () => void;
  onScan: () => void;
  onMenu: () => void;
  menuLabel: string;
}) {
  const left = useHappyCountdown(v);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const days = DAYS[lang] ?? DAYS.sk;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <button aria-label="Zavrieť" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div className="anim-sheet relative w-full max-w-md bg-card rounded-t-[28px] border-t border-line overflow-hidden safe-bottom">
        <div className="h-40 grid place-items-center text-7xl" style={{ background: venueGradient(v.id) }}>{venueEmoji(v.category)}</div>
        <button onClick={onClose} aria-label="Zavrieť" className="press absolute top-3 right-3 w-9 h-9 rounded-full bg-ink/70 grid place-items-center text-white">
          <X className="w-5 h-5" />
        </button>
        <div className="p-5 space-y-4">
          <div>
            <h2 className="text-2xl font-black text-white">{v.name}</h2>
            <p className="text-muted">{v.category}</p>
          </div>
          {v.isPartner && (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-card2 rounded-2xl p-3"><div className="text-xl font-black brand-text">{pct(v.newGuestPercent)}</div><div className="text-[11px] text-muted">{s.firstVisit}</div></div>
              <div className="bg-card2 rounded-2xl p-3"><div className="text-xl font-black text-white">{pct(v.cashbackPercent)}</div><div className="text-[11px] text-muted">{s.back}</div></div>
              <div className="bg-card2 rounded-2xl p-3"><div className="text-xl font-black text-white">{v.maxCashback} €</div><div className="text-[11px] text-muted">max</div></div>
            </div>
          )}
          {v.happyHourNow && left !== null && (
            <div className="rounded-2xl p-3 bg-gold/15 text-gold font-bold flex items-center gap-2">
              <Zap className="w-5 h-5" /> Happy Hour ×{v.happyHourNow.multiplier} · {s.happyEnds(v.happyHourNow.until)} ({fmtDuration(left)})
            </div>
          )}
          {v.happyHours.length > 0 && (
            <ul className="space-y-1.5">
              {v.happyHours.map((h, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-white/90">
                  <Clock className="w-4 h-4 text-muted" />
                  {h.days.map((d) => days[d - 1]).join(', ')} · {h.from}–{h.to} · ×{h.multiplier}
                </li>
              ))}
            </ul>
          )}
          {v.isPartner && (
            <button onClick={onMenu} className="press w-full h-12 rounded-2xl bg-card2 font-bold flex items-center justify-center gap-2">
              <BookOpen className="w-5 h-5" /> {menuLabel}
            </button>
          )}
          {v.isPartner && (
            <button onClick={onScan} className="press w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg flex items-center justify-center gap-2">
              <ScanLine className="w-6 h-6" strokeWidth={2.4} /> {s.go}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
