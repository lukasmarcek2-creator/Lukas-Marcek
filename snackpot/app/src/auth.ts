// Prihlásenie cez Firebase Auth. Zapne sa len s VITE_FIREBASE_* pri zostavení.
// Hosť je najprv anonymný (nič nevypĺňa); účet si môže uložiť cez Google, Apple alebo e-mail.
import { useEffect, useState } from 'react';
import type { Auth, User } from 'firebase/auth';

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined
};

export const AUTH_ENABLED = Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);
export const APPLE_ENABLED = AUTH_ENABLED && import.meta.env.VITE_FIREBASE_APPLE === '1';

const EMAIL_KEY = 'snackpot-email-link';
let authPromise: Promise<Auth> | null = null;
let failedAt = 0; // po chybe (napr. bez siete) neskúšať pri každej požiadavke
const listeners = new Set<(u: User | null) => void>();

function auth(): Promise<Auth> {
  if (!authPromise && Date.now() - failedAt < 60_000) return Promise.reject(new Error('auth unavailable'));
  if (!authPromise) {
    authPromise = (async () => {
      const [{ initializeApp }, fa] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
      const a = fa.getAuth(initializeApp(cfg));
      await a.authStateReady();
      // dokončenie prihlásenia odkazom z e-mailu
      if (fa.isSignInWithEmailLink(a, location.href)) {
        const email = localStorage.getItem(EMAIL_KEY);
        if (email) {
          const cred = fa.EmailAuthProvider.credentialWithLink(email, location.href);
          try {
            if (a.currentUser?.isAnonymous) await fa.linkWithCredential(a.currentUser, cred);
            else await fa.signInWithCredential(a, cred);
          } catch (e) {
            if ((e as { code?: string }).code === 'auth/email-already-in-use' || (e as { code?: string }).code === 'auth/credential-already-in-use') await fa.signInWithCredential(a, cred);
          }
          localStorage.removeItem(EMAIL_KEY);
          history.replaceState(null, '', location.pathname);
        }
      }
      if (!a.currentUser) await fa.signInAnonymously(a);
      fa.onIdTokenChanged(a, (u) => listeners.forEach((l) => l(u)));
      return a;
    })();
    authPromise.catch(() => { authPromise = null; failedAt = Date.now(); });
  }
  return authPromise;
}

/** Token pre server. Nikdy nezdrží objednávku: ak prihlásenie trvá dlho, pošle sa požiadavka bez neho. */
export async function idToken(maxWaitMs = 600): Promise<string | null> {
  if (!AUTH_ENABLED) return null;
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), maxWaitMs));
  try {
    const a = await Promise.race([auth(), timeout]);
    return a?.currentUser ? await a.currentUser.getIdToken() : null;
  } catch {
    return null;
  }
}

/** Spustí anonymné prihlásenie na pozadí (volá sa po prvom vykreslení). */
export function warmUpAuth() {
  if (AUTH_ENABLED) auth().catch(() => {});
}

type Provider = 'google' | 'apple';

/** Uloží body k účtu Google/Apple. Ak účet už existuje (iný telefón), prihlási sa doň – server body zlúči. */
export async function saveWithProvider(kind: Provider) {
  const a = await auth();
  const fa = await import('firebase/auth');
  const provider = kind === 'google' ? new fa.GoogleAuthProvider() : new fa.OAuthProvider('apple.com');
  try {
    if (a.currentUser?.isAnonymous) await fa.linkWithPopup(a.currentUser, provider);
    else await fa.signInWithPopup(a, provider);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/credential-already-in-use') {
      const cred = kind === 'google' ? fa.GoogleAuthProvider.credentialFromError(e as never) : fa.OAuthProvider.credentialFromError(e as never);
      if (cred) { await fa.signInWithCredential(a, cred); return; }
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    throw e;
  }
  await a.currentUser?.getIdToken(true);
}

/** Pošle prihlasovací odkaz na e-mail (bez hesla). */
export async function sendEmailLink(email: string) {
  const a = await auth();
  const fa = await import('firebase/auth');
  await fa.sendSignInLinkToEmail(a, email, { url: `${location.origin}${location.pathname}`, handleCodeInApp: true });
  localStorage.setItem(EMAIL_KEY, email);
}

export async function signOutToAnonymous() {
  const a = await auth();
  const fa = await import('firebase/auth');
  await fa.signOut(a);
  await fa.signInAnonymously(a);
}

/** Stav účtu pre UI: null = Firebase nie je zapnuté alebo sa ešte načítava */
export function useAccount(): { anonymous: boolean; email: string | null } | null {
  const [state, setState] = useState<{ anonymous: boolean; email: string | null } | null>(null);
  useEffect(() => {
    if (!AUTH_ENABLED) return;
    const on = (u: User | null) => setState(u ? { anonymous: u.isAnonymous, email: u.email ?? u.providerData[0]?.email ?? null } : null);
    listeners.add(on);
    auth().then((a) => on(a.currentUser)).catch(() => {});
    return () => { listeners.delete(on); };
  }, []);
  return state;
}
