// „Ulož si body“ – ponuka účtu až PO objednávke. Nikdy neblokuje objednávanie.
// Zobrazí sa len keď je zapnuté Firebase prihlásenie a hosť je zatiaľ anonymný.
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { APPLE_ENABLED, saveWithProvider, sendEmailLink, useAccount } from '../auth';
import type { Language } from '../data';

const T = {
  sk: { title: 'Ulož si body', text: 'Prihlás sa a body ti zostanú aj pri výmene telefónu. Objednávať môžeš aj bez toho.', google: 'Pokračovať cez Google', apple: 'Pokračovať cez Apple', email: 'E-mail', send: 'Poslať prihlasovací odkaz', sent: (e: string) => `Odkaz sme poslali na ${e}. Otvor ho v tomto telefóne.`, saved: (e: string) => `Body sú uložené k účtu ${e}.`, later: 'Teraz nie', err: 'Prihlásenie sa nepodarilo. Skús to znova.' },
  de: { title: 'Punkte sichern', text: 'Melde dich an, damit deine Punkte auch bei einem neuen Handy bleiben. Bestellen geht auch ohne.', google: 'Weiter mit Google', apple: 'Weiter mit Apple', email: 'E-Mail', send: 'Anmeldelink senden', sent: (e: string) => `Link an ${e} gesendet. Bitte auf diesem Handy öffnen.`, saved: (e: string) => `Punkte gesichert im Konto ${e}.`, later: 'Jetzt nicht', err: 'Anmeldung fehlgeschlagen. Bitte erneut versuchen.' },
  en: { title: 'Save your points', text: 'Sign in so your points stay with you, even on a new phone. You can order without it.', google: 'Continue with Google', apple: 'Continue with Apple', email: 'Email', send: 'Send sign-in link', sent: (e: string) => `We sent a link to ${e}. Open it on this phone.`, saved: (e: string) => `Points saved to ${e}.`, later: 'Not now', err: 'Sign-in failed. Please try again.' },
  cs: { title: 'Ulož si body', text: 'Přihlas se a body ti zůstanou i při výměně telefonu. Objednávat můžeš i bez toho.', google: 'Pokračovat přes Google', apple: 'Pokračovat přes Apple', email: 'E-mail', send: 'Poslat přihlašovací odkaz', sent: (e: string) => `Odkaz jsme poslali na ${e}. Otevři ho v tomto telefonu.`, saved: (e: string) => `Body jsou uložené k účtu ${e}.`, later: 'Teď ne', err: 'Přihlášení se nepodařilo. Zkus to znovu.' },
  hu: { title: 'Mentsd el a pontjaid', text: 'Jelentkezz be, és a pontjaid új telefonon is megmaradnak. Rendelni enélkül is lehet.', google: 'Folytatás Google-lel', apple: 'Folytatás Apple-lel', email: 'E-mail', send: 'Belépési link küldése', sent: (e: string) => `Elküldtük a linket ide: ${e}. Ezen a telefonon nyisd meg.`, saved: (e: string) => `A pontok mentve: ${e}.`, later: 'Most nem', err: 'A bejelentkezés nem sikerült. Próbáld újra.' }
};

const DISMISS = 'snackpot-save-dismissed';

export function SaveAccount({ lang, dismissible = false }: { lang: Language; dismissible?: boolean }) {
  const t = T[lang];
  const account = useAccount();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(() => { try { return dismissible && localStorage.getItem(DISMISS) === '1'; } catch { return false; } });

  if (!account || hidden) return null;
  if (!account.anonymous) {
    return dismissible ? null : <p className="rounded-2xl bg-gold/10 text-gold p-3 text-sm font-semibold">{t.saved(account.email ?? '')}</p>;
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch { setErr(t.err); }
    setBusy(false);
  };

  return (
    <section aria-labelledby="save-title" className="bg-card rounded-3xl border border-line p-4 space-y-3 text-left">
      <h2 id="save-title" className="font-black text-lg">{t.title}</h2>
      <p className="text-sm text-muted">{t.text}</p>
      <button onClick={() => run(() => saveWithProvider('google'))} disabled={busy} className="press w-full h-12 rounded-2xl bg-white text-ink font-black">{t.google}</button>
      {APPLE_ENABLED && <button onClick={() => run(() => saveWithProvider('apple'))} disabled={busy} className="press w-full h-12 rounded-2xl bg-black border border-line font-black">{t.apple}</button>}
      {sent ? <p role="status" className="text-sm text-gold">{t.sent(sent)}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await sendEmailLink(email.trim()); setSent(email.trim()); }); }} className="flex gap-2">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.email} aria-label={t.email} autoComplete="email"
            className="flex-1 min-w-0 h-12 rounded-2xl bg-card2 border border-line px-4 text-white placeholder:text-muted" />
          <button type="submit" disabled={busy || !email.includes('@')} aria-label={t.send} title={t.send} className="press w-12 h-12 rounded-2xl bg-card2 grid place-items-center disabled:opacity-40"><Mail className="w-5 h-5" /></button>
        </form>
      )}
      {err && <p role="alert" className="text-sm text-coral">{err}</p>}
      {dismissible && (
        <button onClick={() => { try { localStorage.setItem(DISMISS, '1'); } catch { /* */ } setHidden(true); }} className="press w-full min-h-11 text-sm text-muted underline">{t.later}</button>
      )}
    </section>
  );
}
