// Ľahká vstupná appka pre QR kód na stole: iba menu, košík a stav objednávky.
// Celá appka (mapa, odmeny, kamera) sa načíta až keď ju hosť sám otvorí.
import { useEffect, useState } from 'react';
import { OrderFlow } from './components/OrderFlow';
import { initialLang, rememberLang } from './ui';
import type { Language } from './data';

export function TableApp({ venueId, table, code }: { venueId: string; table: string; code: string | null }) {
  const [lang, setLang] = useState<Language>(initialLang);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <div className="min-h-screen bg-ink text-white">
      <OrderFlow
        lang={lang}
        onLang={(l) => { setLang(l); rememberLang(l); }}
        venueId={venueId}
        table={table}
        code={code}
        closeLabel="Snackpot"
        // späť = celá appka Snackpot (odmeny, mapa)
        onClose={() => { location.href = './'; }}
        // po zaplatení: skenovanie bločku v plnej appke, podnik je už vybraný
        onScan={(id) => { location.href = `./?venue=${encodeURIComponent(id)}`; }}
      />
    </div>
  );
}
