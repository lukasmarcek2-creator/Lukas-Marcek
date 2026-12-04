// Ovládanie menu vetou: návrh → náhľad zmien → potvrdenie. Bez potvrdenia sa nič neuloží.
import { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { api } from '../../api';
import type { Language } from '../../data';
import { PS } from '../../partnerStrings';
import { money } from '../../ui';

interface Snap { name: string; price: number; available: boolean; category: string }
interface Change { action: { type: 'update' | 'add' | 'delete' }; before?: Snap; after?: Snap }

export function CommandBox({ lang, venueId, token, onApplied, onFeedback }: {
  lang: Language;
  venueId: string;
  token: string;
  onApplied: () => void;
  onFeedback: (text: string) => void;
}) {
  const p = PS[lang];
  const auth = { authorization: `Bearer ${token}` };
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [changes, setChanges] = useState<Change[] | null>(null);
  const [reply, setReply] = useState('');
  const [notMenu, setNotMenu] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reset = () => { setChanges(null); setReply(''); setNotMenu(false); };

  const ask = async () => {
    setBusy(true); setMsg(null); reset();
    try {
      const d = await api(`/api/venue/${venueId}/command`, { text }, auth);
      setChanges(d.changes); setReply(d.reply); setNotMenu(d.notMenu);
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  };

  const apply = async () => {
    if (!changes) return;
    setBusy(true);
    try {
      await api(`/api/venue/${venueId}/command/apply`, { actions: changes.map((c) => c.action) }, auth);
      setMsg({ ok: true, text: p.cmdDone }); setText(''); reset(); onApplied();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy(false);
  };

  const describe = (c: Change) => {
    const { before: b, after: a } = c;
    if (c.action.type === 'delete') return <><b>{b!.name}</b> – <span className="text-coral">{p.drop}</span></>;
    if (c.action.type === 'add') return <><span className="text-gold">{p.add}:</span> <b>{a!.name}</b> · {a!.category} · {money(a!.price, lang)}</>;
    const parts: string[] = [];
    if (a!.name !== b!.name) parts.push(`→ ${a!.name}`);
    if (a!.price !== b!.price) parts.push(`${money(b!.price, lang)} → ${money(a!.price, lang)}`);
    if (a!.available !== b!.available) parts.push(a!.available ? p.on : p.off);
    if (a!.category !== b!.category) parts.push(`${b!.category} → ${a!.category}`);
    return <><b>{b!.name}</b>: {parts.join(' · ')}</>;
  };

  return (
    <section className="bg-card rounded-3xl border border-line p-4 space-y-3">
      <h2 className="font-black flex items-center gap-2"><Sparkles className="w-4 h-4 text-gold" /> {p.cmdTitle}</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) ask(); }} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={p.cmdPh} aria-label={p.cmdTitle} maxLength={500}
          className="flex-1 min-w-0 h-12 rounded-2xl bg-card2 border border-line px-4 text-white placeholder:text-muted" />
        <button type="submit" disabled={busy || !text.trim()} aria-label={p.cmdSend} className="press w-12 h-12 rounded-2xl brand-grad text-ink grid place-items-center disabled:opacity-40">
          <Send className="w-5 h-5" />
        </button>
      </form>
      {busy && <p role="status" className="text-sm text-muted">{p.cmdThinking}</p>}
      {changes && changes.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm text-muted">{p.cmdCheck}</p>
          <ul className="space-y-1.5">{changes.map((c, i) => <li key={i} className="rounded-xl bg-card2 px-3 py-2 text-sm">{describe(c)}</li>)}</ul>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={reset} className="press h-12 rounded-2xl bg-card2 font-bold">{p.cmdCancel}</button>
            <button onClick={apply} disabled={busy} className="press h-12 rounded-2xl brand-grad text-ink font-black">{p.cmdConfirm}</button>
          </div>
        </div>
      )}
      {changes && changes.length === 0 && (
        <div className="space-y-2">
          <p className="text-sm">{reply || p.cmdNone}</p>
          {notMenu && <button onClick={() => { onFeedback(text); setText(''); reset(); }} className="press w-full min-h-12 rounded-2xl bg-card2 font-bold px-3">{p.sendTeam}</button>}
        </div>
      )}
      {msg && <p role="status" className={`rounded-2xl p-3 font-semibold ${msg.ok ? 'bg-gold/15 text-gold' : 'bg-coral/15 text-coral'}`}>{msg.text}</p>}
    </section>
  );
}

/** Otázka alebo chýbajúca funkcia – ide priamo tímu Snackpot */
export function FeedbackBox({ lang, venueId, token, prefill }: { lang: Language; venueId: string; token: string; prefill?: string }) {
  const p = PS[lang];
  const [text, setText] = useState(prefill ?? '');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [err, setErr] = useState('');
  const send = async () => {
    setState('busy'); setErr('');
    try {
      await api(`/api/venue/${venueId}/feedback`, { text }, { authorization: `Bearer ${token}` });
      setState('sent'); setText('');
    } catch (e) { setErr((e as Error).message); setState('idle'); }
  };
  return (
    <section id="feedback" className="bg-card rounded-3xl border border-line p-4 space-y-3">
      <h2 className="font-black">{p.fbTitle}</h2>
      <p className="text-sm text-muted">{p.fbText}</p>
      <textarea value={text} onChange={(e) => { setText(e.target.value); if (state === 'sent') setState('idle'); }} placeholder={p.fbPh} aria-label={p.fbTitle}
        rows={3} maxLength={2000} className="w-full rounded-2xl bg-card2 border border-line p-3 text-white placeholder:text-muted" />
      {err && <p role="alert" className="rounded-2xl bg-coral/15 text-coral p-3 font-semibold">{err}</p>}
      {state === 'sent' && <p role="status" className="rounded-2xl bg-gold/15 text-gold p-3 font-semibold">{p.fbThanks}</p>}
      <button onClick={send} disabled={state === 'busy' || text.trim().length < 3} className="press w-full h-12 rounded-2xl bg-white text-ink font-black disabled:opacity-40">{p.fbSend}</button>
    </section>
  );
}
