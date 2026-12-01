import { useEffect, useState } from 'react';
import { ScanLine, Zap } from 'lucide-react';
import { pct, type LiveVenue } from '../api';
import { fmtDuration, minutesUntil, venueEmoji, venueGradient, type Strings } from '../ui';

/** Skutočný odpočet do konca happy hour (aktualizuje sa každú minútu). */
export function useHappyCountdown(v: LiveVenue): number | null {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  return v.happyHourNow ? minutesUntil(v.happyHourNow.until) : null;
}

export function VenueCard({ s, v, onOpen, onScan }: {
  s: Strings;
  v: LiveVenue;
  onOpen: () => void;
  onScan: () => void;
}) {
  const left = useHappyCountdown(v);
  const percentNow = v.cashbackPercent * (v.happyHourNow?.multiplier ?? 1);
  return (
    <article className={`anim-rise rounded-3xl overflow-hidden bg-card border border-line ${v.isPartner ? '' : 'opacity-60'}`}>
      <button onClick={onOpen} className="press block w-full text-left">
        <div className="relative h-32 grid place-items-center text-6xl" style={{ background: venueGradient(v.id) }}>
          <span className="drop-shadow-lg">{venueEmoji(v.category)}</span>
          {v.isPartner && (
            <div className="absolute top-3 right-3 bg-ink/80 backdrop-blur rounded-2xl px-3 py-1.5 text-right">
              <div className="text-xl font-black brand-text leading-none">{pct(v.newGuestPercent)}</div>
              <div className="text-[10px] text-white/80 font-semibold">{s.firstVisit}</div>
            </div>
          )}
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
            {v.jackpot && <span className="text-[11px] font-black bg-coral text-ink rounded-full px-2.5 py-1">🎰 {s.jackpot}</span>}
            {v.happyHourNow && left !== null && (
              <span className="text-[11px] font-bold bg-ink/80 text-gold rounded-full px-2.5 py-1 flex items-center gap-1">
                <Zap className="w-3 h-3" /> ×{v.happyHourNow.multiplier} · {s.happyEndsIn(fmtDuration(left))}
              </span>
            )}
          </div>
        </div>
      </button>
      <div className="p-4 flex items-center gap-3">
        <button onClick={onOpen} className="flex-1 min-w-0 text-left">
          <h3 className="font-bold text-white text-[17px] truncate">{v.name}</h3>
          <p className="text-[13px] text-muted truncate">
            {v.category}
            {v.isPartner && ` · ${pct(percentNow)} ${s.back} · ${s.max(v.maxCashback)}`}
          </p>
        </button>
        {v.isPartner ? (
          <button onClick={onScan} aria-label={s.go} className="press shrink-0 w-11 h-11 rounded-full brand-grad grid place-items-center text-ink">
            <ScanLine className="w-5 h-5" strokeWidth={2.4} />
          </button>
        ) : (
          <span className="shrink-0 text-[11px] text-muted border border-line rounded-full px-2.5 py-1">{s.notPartner}</span>
        )}
      </div>
    </article>
  );
}
