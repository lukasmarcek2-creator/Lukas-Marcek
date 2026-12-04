import { useEffect, useMemo } from 'react';
import { bonusNote, haptic, money, useCountUp, type Strings } from '../ui';
import { useDialog } from '../useDialog';
import type { Language } from '../data';
import { L as ML } from '../meStrings';

export interface CelebrationData {
  status: 'verified' | 'pending';
  amount: number; // pripísaný cashback
  percent: number | null;
  bonuses: { note: string; amount: number }[];
  /** míľnik série (každé 4 týždne) alebo ochrana série, ktorá ju práve zachránila */
  streak?: { weeks: number; milestone: boolean; freezeUsed: boolean } | null;
}

const COLORS = ['#ffb627', '#ff6b4a', '#3fdc8f', '#7b5cff', '#ffffff'];

/** Odmena po overení: konfety, vibrácia a narastajúca suma. */
export function Celebration({ s, lang, data, onClose, onShare }: {
  s: Strings;
  lang: Language;
  data: CelebrationData;
  onClose: () => void;
  onShare: () => void;
}) {
  const ref = useDialog<HTMLDivElement>(onClose);
  const total = data.amount + data.bonuses.reduce((a, b) => a + b.amount, 0);
  const shown = useCountUp(data.status === 'verified' ? total : 0, 900);
  const pieces = useMemo(
    () =>
      Array.from({ length: data.status === 'verified' ? 60 : 0 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        t: 1.6 + Math.random() * 1.4,
        dx: (Math.random() - 0.5) * 120,
        rot: (Math.random() - 0.5) * 900,
        color: COLORS[i % COLORS.length]
      })),
    [data.status]
  );

  useEffect(() => {
    haptic(data.status === 'verified' ? [20, 60, 30, 60, 60] : 20);
  }, [data.status]);

  return (
    <div ref={ref} className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/95 backdrop-blur-sm p-6" role="dialog" aria-modal="true" aria-labelledby="celebration-title" aria-live="polite">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`,
            ['--t' as string]: `${p.t}s`, ['--dx' as string]: `${p.dx}px`, ['--rot' as string]: `${p.rot}deg`
          }}
        />
      ))}
      <div className="w-full max-w-sm text-center">
        {data.status === 'verified' ? (
          <>
            <div id="celebration-title" className="text-muted font-semibold">{s.youGot}</div>
            <div className="anim-pop text-6xl font-black text-money mt-1 tabular-nums">+{money(shown, lang)}</div>
            {data.percent !== null && <div className="text-muted mt-1">{data.percent} % {s.back}</div>}
            {data.streak?.milestone && (
              <div className="anim-pop mt-6 rounded-3xl brand-grad text-ink p-4" style={{ animationDelay: '0.35s' }}>
                <div className="text-5xl" aria-hidden>🔥</div>
                <div className="text-2xl font-black">{ML[lang].milestone(data.streak.weeks)}</div>
              </div>
            )}
            {data.streak?.freezeUsed && (
              <p className="anim-rise mt-4 rounded-2xl bg-card border border-line p-3 font-bold text-gold" style={{ animationDelay: '0.45s' }}>{ML[lang].freezeSaved}</p>
            )}
            {data.bonuses.length > 0 && (
              <div className="mt-6 space-y-2">
                {data.bonuses.map((b, i) => (
                  <div key={i} className="anim-rise bg-card border border-line rounded-2xl p-3 flex justify-between" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
                    <span className="text-white font-semibold">🎁 {s.bonus}: {bonusNote(s, b.note)}</span>
                    <span className="text-money font-black">+{money(b.amount, lang)}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="anim-pop text-6xl">🧾</div>
            <div id="celebration-title" className="text-3xl font-black text-white mt-3">{s.pendingTitle}</div>
            <p className="text-muted mt-2">{s.pendingText}</p>
          </>
        )}
        <div className="mt-8 grid gap-3">
          <button data-autofocus onClick={onClose} className="press h-14 rounded-2xl brand-grad text-ink font-black text-lg">{s.great}</button>
          {data.status === 'verified' && (
            <button onClick={onShare} className="press h-12 rounded-2xl bg-card2 text-white font-bold">{s.share}</button>
          )}
        </div>
      </div>
    </div>
  );
}
