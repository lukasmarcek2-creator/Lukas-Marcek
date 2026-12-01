import { Compass, Gift, ScanLine, Store, User } from 'lucide-react';
import type { Strings } from '../ui';
import { haptic } from '../ui';

export type NavTab = 'discover' | 'rewards' | 'venue' | 'profile';

/** Dolná lišta v dosahu palca, hlavná akcia (Skenuj) ako veľké tlačidlo v strede. */
export function BottomNav({ s, tab, onTab, onScan }: {
  s: Strings;
  tab: NavTab;
  onTab: (t: NavTab) => void;
  onScan: () => void;
}) {
  const item = (id: NavTab, label: string, Icon: typeof Compass) => (
    <button
      onClick={() => { haptic(8); onTab(id); }}
      aria-current={tab === id ? 'page' : undefined}
      className={`press flex-1 flex flex-col items-center gap-1 py-2 text-[11px] font-semibold ${tab === id ? 'text-white' : 'text-muted'}`}
    >
      <Icon className="w-6 h-6" strokeWidth={tab === id ? 2.4 : 1.8} />
      {label}
    </button>
  );
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-md bg-ink/90 backdrop-blur-xl border-t border-line safe-bottom">
        <div className="flex items-end px-2">
          {item('discover', s.navDiscover, Compass)}
          {item('rewards', s.navRewards, Gift)}
          <div className="flex-1 flex justify-center">
            <button
              onClick={() => { haptic(18); onScan(); }}
              aria-label={s.navScan}
              className="press brand-grad anim-pulse -mt-7 w-16 h-16 rounded-full grid place-items-center text-ink shadow-[0_8px_30px_rgba(255,107,74,.45)]"
            >
              <ScanLine className="w-8 h-8" strokeWidth={2.4} />
            </button>
          </div>
          {item('venue', s.navVenue, Store)}
          {item('profile', s.navProfile, User)}
        </div>
      </div>
    </nav>
  );
}
