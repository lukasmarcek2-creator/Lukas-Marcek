import { useEffect, useState } from 'react';

const key = (venueId: string) => `snackpot-venue-token-${venueId}`;
const EVENT = 'snackpot-venue-token';

export function readVenueToken(venueId: string): string {
  try { return localStorage.getItem(key(venueId)) || ''; } catch { return ''; }
}

export function writeVenueToken(venueId: string, token: string) {
  try {
    if (token) localStorage.setItem(key(venueId), token);
    else localStorage.removeItem(key(venueId));
  } catch { /* bez úložiska */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { venueId, token } }));
}

/** Prístupový kód podniku zdieľaný medzi kartami Prehľad / Objednávky / Menu */
export function useVenueToken(venueId: string): [string, (t: string) => void] {
  const [token, setToken] = useState(() => readVenueToken(venueId));
  useEffect(() => {
    setToken(readVenueToken(venueId));
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d.venueId === venueId) setToken(d.token);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [venueId]);
  return [token, (t: string) => writeVenueToken(venueId, t)];
}
