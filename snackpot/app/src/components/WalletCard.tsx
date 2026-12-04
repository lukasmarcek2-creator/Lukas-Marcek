import { useEffect, useState } from 'react';
import { Clock, Gift, Receipt } from 'lucide-react';
import { api } from '../api';
import { LOCALE, S, bonusNote, money, useCountUp } from '../ui';
import type { Language } from '../data';

const L = {
  sk: { title: 'Peňaženka', history: 'História', empty: 'Zatiaľ žiadne transakcie. Naskenuj prvý bloček!', pending: 'čaká na overenie', bill: 'účet', bonus: 'Bonus' },
  de: { title: 'Geldbörse', history: 'Verlauf', empty: 'Noch keine Buchungen. Scanne deinen ersten Beleg!', pending: 'in Prüfung', bill: 'Rechnung', bonus: 'Bonus' },
  en: { title: 'Wallet', history: 'History', empty: 'No transactions yet. Scan your first receipt!', pending: 'being verified', bill: 'bill', bonus: 'Bonus' },
  cs: { title: 'Peněženka', history: 'Historie', empty: 'Zatím žádné transakce. Naskenuj první účtenku!', pending: 'čeká na ověření', bill: 'účet', bonus: 'Bonus' },
  hu: { title: 'Pénztárca', history: 'Előzmények', empty: 'Még nincs tranzakció. Szkenneld az első blokkot!', pending: 'ellenőrzés alatt', bill: 'számla', bonus: 'Bónusz' }
};

interface Item {
  kind: 'visit' | 'bonus';
  at: string;
  venueName: string | null;
  amount: number;
  bill: number | null;
  status: 'verified' | 'pending';
  jackpot: boolean;
  happyHour: boolean;
  note: string;
}

/** Zostatok a história transakcií */
export function WalletCard({ lang, wallet }: { lang: Language; wallet: number }) {
  const t = L[lang];
  const [items, setItems] = useState<Item[] | null>(null);
  const shown = useCountUp(wallet);
  useEffect(() => {
    api('/api/me/history').then((d) => setItems(d.items)).catch(() => setItems([]));
  }, [wallet]);
  const when = (iso: string) =>
    new Date(iso).toLocaleString(LOCALE[lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <section className="bg-card rounded-3xl border border-line overflow-hidden">
      <div className="brand-grad p-5 text-ink">
        <div className="font-semibold opacity-80">{t.title}</div>
        <div className="text-4xl font-black tabular-nums">{money(shown, lang)}</div>
      </div>
      <div className="p-5">
        <h3 className="font-bold text-muted text-sm mb-2">{t.history}</h3>
        {items && items.length === 0 && <p className="text-sm text-muted">{t.empty}</p>}
        <ul className="divide-y divide-line">
          {(items ?? []).slice(0, 20).map((it, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <span className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${it.kind === 'bonus' ? 'bg-coral/20 text-coral' : 'bg-money/15 text-money'}`}>
                {it.kind === 'bonus' ? <Gift className="w-5 h-5" /> : it.status === 'pending' ? <Clock className="w-5 h-5" /> : <Receipt className="w-5 h-5" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold truncate">
                  {it.kind === 'bonus' ? `${t.bonus}: ${bonusNote(S[lang], it.note)}` : it.venueName}
                  {it.jackpot && ' 🎰'}{it.happyHour && ' ⚡'}
                </span>
                <span className="block text-xs text-muted">
                  {when(it.at)}
                  {it.bill !== null && ` · ${t.bill} ${money(it.bill, lang)}`}
                  {it.status === 'pending' && ` · ${t.pending}`}
                </span>
              </span>
              <span className={`font-black tabular-nums ${it.status === 'pending' ? 'text-muted' : 'text-money'}`}>
                {it.amount > 0 ? `+${money(it.amount, lang)}` : '…'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
