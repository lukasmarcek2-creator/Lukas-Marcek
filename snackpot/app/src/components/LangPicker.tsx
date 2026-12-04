import { useEffect, useRef, useState } from 'react';
import { Globe } from 'lucide-react';
import type { Language } from '../data';

export const LANGS: [Language, string][] = [['sk', 'Slovenčina'], ['cs', 'Čeština'], ['de', 'Deutsch'], ['en', 'English'], ['hu', 'Magyar']];

/** Malý prepínač jazyka (pre turistov priamo v menu) */
export function LangPicker({ lang, onLang }: { lang: Language; onLang: (l: Language) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label="Language / Jazyk / Sprache"
        className="press h-11 px-3 rounded-full bg-card border border-line flex items-center gap-1.5 font-bold uppercase text-sm">
        <Globe className="w-4 h-4" /> {lang}
      </button>
      {open && (
        <ul role="listbox" aria-label="Language" className="absolute right-0 mt-2 z-[60] w-44 rounded-2xl bg-card2 border border-line p-1 shadow-2xl">
          {LANGS.map(([l, name]) => (
            <li key={l}>
              <button role="option" aria-selected={l === lang} lang={l} onClick={() => { onLang(l); setOpen(false); }}
                className={`w-full h-11 px-3 rounded-xl text-left font-semibold ${l === lang ? 'bg-white text-ink' : 'hover:bg-card'}`}>{name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
