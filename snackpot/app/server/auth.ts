// Overenie prihlásenia cez Firebase Auth (anonymné aj trvalé účty: Google, Apple, e-mail).
// Zapne sa nastavením FIREBASE_PROJECT_ID. Bez neho appka funguje ako doteraz s ID zariadenia.
import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface AuthUser {
  uid: string;
  anonymous: boolean;
  email?: string;
}

export type Verifier = (token: string) => Promise<AuthUser | null>;

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

/** Overí Firebase ID token (podpis Google, vydavateľ, publikum = projekt, platnosť). */
export function firebaseVerifier(projectId: string): Verifier {
  const jwks = createRemoteJWKSet(new URL(JWKS_URL));
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ['RS256']
      });
      if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
      const fb = (payload.firebase ?? {}) as { sign_in_provider?: string };
      return {
        uid: payload.sub,
        anonymous: fb.sign_in_provider === 'anonymous',
        email: typeof payload.email === 'string' ? payload.email : undefined
      };
    } catch {
      return null;
    }
  };
}
