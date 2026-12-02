/** Odznak „Beta“ – kým nie sú podpísané reálne prevádzky (podľa zadania nesmie chýbať) */
export function BetaBadge({ label = 'Beta', info = 'Testovacia verzia' }: { label?: string; info?: string }) {
  return (
    <span title={info} aria-label={info}
      className="inline-flex items-center h-6 px-2 rounded-full text-xs font-black uppercase tracking-wide bg-gold/15 text-gold border border-gold/40">
      {label}
    </span>
  );
}
