import { useEffect, useState } from 'react';
import { Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { API_BASE, api } from '../../api';
import type { Language } from '../../data';
import { OG, OV, parseTableLabels } from '../../orderStrings';
import { printStands } from '../../print';
import { money } from '../../ui';
import { allergenList } from '../../allergens';

interface Item { id: string; category: string; name: string; description?: string; price: number; emoji?: string; available: boolean; allergens?: string[] }
interface Table { label: string; code: string }

// Na webe odkaz na tú istú doménu (aj testovacie prostredie); v natívnej appke na snackpot.eu
const ORIGIN = API_BASE || (location.protocol.startsWith('http') ? location.origin : 'https://www.snackpot.eu');
export const tableUrl = (venueId: string, t: Table) =>
  `${ORIGIN}/app/?venue=${encodeURIComponent(venueId)}&table=${encodeURIComponent(t.label)}&t=${encodeURIComponent(t.code)}`;

const empty = { id: '', category: '', name: '', description: '', price: '', emoji: '', allergens: [] as string[] };

/** Editor menu + stoly a tlač QR kódov na stoly */
export function MenuPanel({ lang, venueId, venueName, token, onStatus }: {
  lang: Language;
  venueId: string;
  venueName: string;
  token: string;
  onStatus: (s: { type: 'ok' | 'err'; text: string }) => void;
}) {
  const v = OV(lang);
  const g = OG(lang);
  const auth = { authorization: `Bearer ${token}` };
  const [items, setItems] = useState<Item[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [form, setForm] = useState<typeof empty | null>(null);
  const [tableInput, setTableInput] = useState('');
  const [cashback, setCashback] = useState(false);
  const [prep, setPrep] = useState('');

  const load = () => {
    api(`/api/venue/${venueId}/menu`, undefined, auth).then((d) => { setItems(d.items); setCashback(Boolean(d.cashback)); setPrep(d.prepMinutes ? String(d.prepMinutes) : ''); }).catch((e) => onStatus({ type: 'err', text: e.message }));
    api(`/api/venue/${venueId}/tables`, undefined, auth).then((d) => setTables(d.tables)).catch(() => {});
  };
  useEffect(load, [venueId, token]);

  const save = async () => {
    if (!form) return;
    try {
      await api(`/api/venue/${venueId}/menu`, {
        ...(form.id ? { id: form.id } : {}), name: form.name, category: form.category, description: form.description,
        emoji: form.emoji, allergens: form.allergens, price: Number(String(form.price).replace(',', '.'))
      }, auth);
      setForm(null);
      load();
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const toggle = async (i: Item) => {
    try { await api(`/api/venue/${venueId}/menu`, { id: i.id, available: !i.available }, auth); load(); }
    catch (e) { onStatus({ type: 'err', text: (e as Error).message }); }
  };

  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const remove = async (i: Item) => {
    setConfirmDel(null);
    try { await api(`/api/venue/${venueId}/menu/${i.id}`, undefined, auth, 'DELETE'); load(); }
    catch (e) { onStatus({ type: 'err', text: (e as Error).message }); }
  };

  const saveTables = async () => {
    try {
      const d = await api(`/api/venue/${venueId}/tables`, { labels: parseTableLabels(tableInput) }, auth);
      setTables(d.tables);
      setTableInput('');
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const savePrep = async () => {
    try {
      const d = await api(`/api/venue/${venueId}/prep-time`, { minutes: prep.trim() === '' ? null : Number(prep) }, auth);
      setPrep(d.prepMinutes ? String(d.prepMinutes) : '');
      onStatus({ type: 'ok', text: v.prepSaved });
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const print = (list: Table[]) =>
    printStands(`Snackpot – ${venueName}`, list.map((t) => ({ title: v.standHeadline, badge: `${g.table(t.label)} · ${venueName}`, sub: cashback ? v.standSub : v.standSubPlain, url: tableUrl(venueId, t) })));

  const cats = [...new Set(items.map((i) => i.category))];
  const input = 'w-full h-11 rounded-xl bg-card2 border border-line px-3 text-white';

  return (
    <div className="space-y-4">
      <section className="bg-card rounded-3xl border border-line p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-black text-lg">{v.menuTitle}</h3>
          <button onClick={() => setForm({ ...empty, category: cats[0] ?? '' })} className="press h-10 px-3 rounded-full brand-grad text-ink font-bold text-sm flex items-center gap-1"><Plus className="w-4 h-4" /> {v.addItem}</button>
        </div>
        {form && (
          <div className="rounded-2xl bg-card2/60 border border-line p-3 grid grid-cols-[4rem_minmax(0,1fr)] gap-2">
            <input aria-label={v.emoji} value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} placeholder="🍔" className={`${input} text-center`} />
            <input aria-label={v.name} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={v.name} className={input} />
            <input aria-label={v.price} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="9,90" inputMode="decimal" className={input} />
            <input aria-label={v.category} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder={v.category} list="menu-cats" className={input} />
            <input aria-label={v.desc} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={v.desc} className={`${input} col-span-2`} />
            <fieldset className="col-span-2">
              <legend className="text-sm text-muted mb-1">{v.allergensLabel}</legend>
              <div className="flex flex-wrap gap-1.5">
                {allergenList(lang).map(([c, name]) => {
                  const on = form.allergens.includes(c);
                  return (
                    <button key={c} type="button" aria-pressed={on} title={name} aria-label={`${c} – ${name}`}
                      onClick={() => setForm({ ...form, allergens: on ? form.allergens.filter((x) => x !== c) : [...form.allergens, c] })}
                      className={`press w-11 h-11 rounded-xl font-black ${on ? 'bg-gold text-ink' : 'bg-card2 text-muted'}`}>{c}</button>
                  );
                })}
              </div>
            </fieldset>
            <datalist id="menu-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
            <div className="col-span-2 grid grid-cols-2 gap-2">
              <button onClick={save} className="press h-11 rounded-xl brand-grad text-ink font-black">{v.save}</button>
              <button onClick={() => setForm(null)} className="press h-11 rounded-xl bg-card2 font-bold">×</button>
            </div>
          </div>
        )}
        {cats.map((c) => (
          <div key={c}>
            <h4 className="text-sm font-bold text-muted mt-2">{c}</h4>
            <ul className="divide-y divide-line">
              {items.filter((i) => i.category === c).map((i) => (
                <li key={i.id} className={`flex flex-wrap items-center gap-2 py-2 ${i.available ? '' : '[&>span]:line-through'}`}>
                  <span className="text-xl w-7 text-center">{i.emoji || '🍽️'}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{i.name}</span>
                    <span className="block text-xs text-muted tabular-nums">{money(i.price, lang)}{i.allergens?.length ? ` · ${i.allergens.join(', ')}` : ''}</span>
                  </span>
                  <button onClick={() => toggle(i)} className={`press h-11 px-3 rounded-full text-sm font-bold ${i.available ? 'bg-money/20 text-money' : 'bg-coral/20 text-coral'}`}>
                    {i.available ? v.available : v.soldOut}
                  </button>
                  <button onClick={() => setForm({ id: i.id, category: i.category, name: i.name, description: i.description ?? '', price: String(i.price), emoji: i.emoji ?? '', allergens: i.allergens ?? [] })} aria-label={`${v.edit}: ${i.name}`} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => setConfirmDel(i.id)} aria-label={`${v.delete}: ${i.name}`} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><Trash2 className="w-4 h-4" /></button>
                  {confirmDel === i.id && (
                    <span role="alertdialog" aria-label={v.confirmDelete(i.name)} className="basis-full flex flex-wrap items-center gap-2 rounded-2xl bg-coral/15 p-2 text-sm">
                      <span className="flex-1 font-semibold text-coral">{v.confirmDelete(i.name)}</span>
                      <button onClick={() => remove(i)} className="press h-10 px-4 rounded-full bg-coral text-ink font-bold">{v.delete}</button>
                      <button onClick={() => setConfirmDel(null)} autoFocus className="press h-10 px-4 rounded-full bg-card2 font-bold">{v.keep}</button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="bg-card rounded-3xl border border-line p-5 space-y-3">
        <h3 className="font-black text-lg"><label htmlFor="prep-min">{v.prepTitle}</label></h3>
        <p className="text-sm text-muted">{v.prepHint}</p>
        <div className="flex gap-2">
          <input id="prep-min" value={prep} onChange={(e) => setPrep(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" placeholder="15"
            className={`${input} w-24`} />
          <span className="self-center text-muted">min</span>
          <button onClick={savePrep} className="press ml-auto h-11 px-4 rounded-xl brand-grad text-ink font-black">{v.prepSave}</button>
        </div>
      </section>

      <section className="bg-card rounded-3xl border border-line p-5 space-y-3">
        <h3 className="font-black text-lg">{v.tables}</h3>
        <p className="text-sm text-muted">{v.tablesHint}</p>
        <div className="flex gap-2">
          <input value={tableInput} onChange={(e) => setTableInput(e.target.value)} placeholder={v.tablesPh} className={`${input} flex-1 min-w-0`} />
          <button onClick={saveTables} disabled={!tableInput.trim()} className="press h-11 px-4 rounded-xl brand-grad text-ink font-black disabled:opacity-40">{v.saveTables}</button>
        </div>
        {tables.length > 0 && (
          <>
            <button onClick={() => print(tables)} className="press w-full h-12 rounded-2xl bg-white text-ink font-black flex items-center justify-center gap-2"><Printer className="w-5 h-5" /> {v.printAll} ({tables.length})</button>
            <div className="flex flex-wrap gap-2">
              {tables.map((t) => (
                <button key={t.label} onClick={() => print([t])} title={v.print} className="press h-11 px-4 rounded-full bg-card2 text-sm font-bold flex items-center gap-1.5"><Printer className="w-3.5 h-3.5" /> {t.label}</button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
