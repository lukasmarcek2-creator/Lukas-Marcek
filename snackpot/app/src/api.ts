import { AUTH_ENABLED, idToken } from './auth';
import { translateError } from './errors';
import type { HappyHour, Venue } from './data';

/** Anonymné ID zariadenia – server podľa neho vedie peňaženku. */
function getDeviceId(): string {
  try {
    const saved = localStorage.getItem('snackpot-device-id');
    if (saved) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem('snackpot-device-id', id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
export const DEVICE_ID = getDeviceId();

/** Skutočná poloha telefónu (nie súradnice podniku). */
export function getPosition(): Promise<{ userLat: number; userLng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error(translateError('gps_missing', undefined, 'Zariadenie nepodporuje GPS.')));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ userLat: p.coords.latitude, userLng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => reject(new Error(translateError('gps_missing', undefined, 'Povoľte prístup k polohe, inak návštevu nevieme overiť.'))),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

// V natívnej aplikácii beží frontend z capacitor://localhost, preto API potrebuje plnú adresu
// (nastaví sa pri builde: VITE_API_BASE=https://www.snackpot.eu npm run build).
export const API_BASE = import.meta.env.VITE_API_BASE || '';

export async function api(path: string, body?: unknown, headers: Record<string, string> = {}, method?: string) {
  let res: Response;
  // prihlásený hosť (Firebase) – ak nie je zapnuté alebo trvá dlho, ide sa len s ID zariadenia
  const token = AUTH_ENABLED && !path.startsWith('/api/venue/') ? await idToken() : null;
  try {
    res = await fetch(API_BASE + path, {
      method: method ?? (body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', 'x-user-id': DEVICE_ID, ...(token ? { 'x-firebase-token': token } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error(translateError('network', undefined, 'Bez pripojenia.'));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    // hláška v jazyku hosťa (server posiela kód), inak pôvodný text
    throw new Error(translateError(data.code, data.params, data.error || translateError('server_error', undefined, 'Chyba servera.')));
  }
  return data;
}

/** Podnik tak, ako ho posiela server – s aktuálnou happy hour a jackpotom. */
export interface LiveVenue extends Venue {
  happyHours: HappyHour[];
  happyHourNow: { multiplier: number; until: string } | null;
  jackpot: boolean;
}

export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} %`;
