import type { LiveVenue } from '../api';
import { venueEmoji, venueGradient, type Strings } from '../ui';

/** Pás „Teraz“ – kde je práve jackpot alebo happy hour (krúžky ako stories). */
export function StoryRail({ s, venues, onOpen }: { s: Strings; venues: LiveVenue[]; onOpen: (v: LiveVenue) => void }) {
  const live = venues
    .filter((v) => v.isPartner && (v.jackpot || v.happyHourNow))
    .sort((a, b) => Number(b.jackpot) - Number(a.jackpot));
  if (!live.length) return null;
  return (
    <section className="mt-5">
      <h2 className="px-4 text-xs font-bold uppercase tracking-widest text-muted">{s.now}</h2>
      <div className="mt-2 flex gap-4 overflow-x-auto no-scrollbar px-4 pb-1">
        {live.map((v) => (
          <button key={v.id} onClick={() => onOpen(v)} className="press shrink-0 w-[76px] text-center">
            <div className="ring-story rounded-full p-[3px] mx-auto w-[72px] h-[72px]">
              <div className="w-full h-full rounded-full grid place-items-center text-3xl border-[3px] border-ink" style={{ background: venueGradient(v.id) }}>
                {venueEmoji(v.category)}
              </div>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-white truncate">{v.name.replace(/^Demo /, '')}</div>
            <div className={`text-[10px] font-bold ${v.jackpot ? 'text-coral' : 'text-gold'}`}>
              {v.jackpot ? s.jackpot : `×${v.happyHourNow!.multiplier}`}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
