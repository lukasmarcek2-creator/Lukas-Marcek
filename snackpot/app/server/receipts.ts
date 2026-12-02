// Rozpoznanie a overenie fiškálnych bločkov (SK e-Kasa, AT RKSV).
//
// Výsledok overenia:
//   'verified' – doklad je platný, z tohto podniku a čerstvý → cashback sa pripíše
//   'pending'  – doklad vyzerá v poriadku, ale nedá sa automaticky potvrdiť
//                → cashback čaká na ručné / dodatočné overenie (peniaze sa NEpripíšu)
//   'rejected' – doklad nie je platný / je starý / je z iného podniku
import type { Venue } from '../src/data';

export type ReceiptCountry = 'SK' | 'AT';

export interface ParsedReceipt {
  country: ReceiptCountry;
  /** Jedinečný kľúč dokladu – z neho sa robí hash proti dvojitému použitiu. */
  uniqueKey: string;
  receiptId?: string; // SK online doklad "O-…"
  cashRegisterCode?: string; // SK kód pokladnice (OKP formát) / AT Kassen-ID
  issuedAt?: Date;
  amount?: number;
}

export interface ReceiptCheck {
  status: 'verified' | 'pending' | 'rejected';
  reason: string;
  parsed?: ParsedReceipt;
}

const MAX_RECEIPT_AGE_HOURS = Number(process.env.MAX_RECEIPT_AGE_HOURS || 12);
const EKASA_VERIFY_URL = process.env.EKASA_VERIFY_URL || '';

// --- Rozpoznanie formátu ------------------------------------------------------

/**
 * Čas na bločku je miestny čas pokladnice (AT aj SK = Europe/Vienna / Europe/Bratislava, rovnaké pásmo).
 * Server beží v UTC, preto ho nesmieme čítať ako UTC – inak by čerstvý bloček vyzeral 1–2 h „z budúcnosti“.
 */
export function localReceiptTime(wall: string, tz = 'Europe/Vienna'): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(wall);
  if (!m) return new Date(NaN);
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  const offset = (t: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  // dva kroky kvôli prechodu letný/zimný čas
  let t = asUtc - offset(asUtc);
  t = asUtc - offset(t);
  return new Date(t);
}

const EKASA_ID = /O-[0-9A-F]{32}/i;

/** AT RKSV: _R1-AT<n>_<KassenID>_<BelegNr>_<ISO datum>_<5 súm>_<…kryptografické polia> */
function parseRksv(raw: string): ParsedReceipt | null {
  if (!raw.startsWith('_R1-AT')) return null;
  const f = raw.split('_');
  if (f.length < 13) return null;
  const issuedAt = localReceiptTime(f[4]);
  const amounts = f.slice(5, 10).map((v) => Number(v.replace(',', '.')));
  if (Number.isNaN(issuedAt.getTime()) || amounts.some(Number.isNaN)) return null;
  return {
    country: 'AT',
    // Belegnummer je v rámci pokladnice jedinečná (RKSV) – podpis do kľúča nepatrí, inak by
    // upravený podpis urobil z jedného bločku „nový“
    uniqueKey: `AT:${f[2]}:${f[3]}`,
    cashRegisterCode: f[2],
    issuedAt,
    amount: Math.round(amounts.reduce((a, b) => a + b, 0) * 100) / 100
  };
}

/**
 * SK e-Kasa: online doklad má identifikátor "O-" + 32 hex znakov (môže byť aj v URL).
 * Offline doklad nesie OKP reťazec. Predpokladaný tvar (OVERIŤ podľa špecifikácie FS SR):
 *   <OKP>:<kód pokladnice>:<yyMMddHHmmss>:<poradové číslo>:<suma>
 */
function parseEkasa(raw: string): ParsedReceipt | null {
  const id = raw.match(EKASA_ID)?.[0];
  if (id) return { country: 'SK', uniqueKey: `SK:${id.toUpperCase()}`, receiptId: id.toUpperCase() };

  const parts = raw.split(':');
  if (parts.length === 5 && /^\d{5,}$/.test(parts[1]) && /^\d{12}$/.test(parts[2])) {
    const d = parts[2];
    const issuedAt = localReceiptTime(
      `20${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}T${d.slice(6, 8)}:${d.slice(8, 10)}:${d.slice(10, 12)}`,
      'Europe/Bratislava'
    );
    const amount = Number(parts[4].replace(',', '.'));
    if (Number.isNaN(issuedAt.getTime()) || Number.isNaN(amount)) return null;
    return {
      country: 'SK',
      uniqueKey: `SK:${parts[1]}:${parts[2]}:${parts[3]}`,
      cashRegisterCode: parts[1],
      issuedAt,
      amount
    };
  }
  return null;
}

export function parseReceipt(raw: string): ParsedReceipt | null {
  const s = String(raw || '').trim();
  return parseRksv(s) ?? parseEkasa(s);
}

// --- Overenie -----------------------------------------------------------------

function checkFreshness(issuedAt: Date | undefined, now: Date): string | null {
  if (!issuedAt) return null;
  const ageH = (now.getTime() - issuedAt.getTime()) / 36e5;
  if (ageH < -0.25) return 'Dátum na bločku je v budúcnosti.';
  if (ageH > MAX_RECEIPT_AGE_HOURS) return `Bloček je starší ako ${MAX_RECEIPT_AGE_HOURS} h.`;
  return null;
}

/**
 * Online overenie dokladu e-Kasa cez službu Finančnej správy SR.
 * URL sa nastavuje premennou EKASA_VERIFY_URL – PRED SPUSTENÍM overiť presný
 * endpoint a tvar odpovede v oficiálnej dokumentácii FS SR. Kým nie je nastavená,
 * SK doklady končia v stave 'pending' (nič sa nepripíše).
 */
async function lookupEkasa(receiptId: string): Promise<{ ico?: string; cashRegisterCode?: string; issuedAt?: Date; amount?: number } | null> {
  if (!EKASA_VERIFY_URL) return null;
  const res = await fetch(EKASA_VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ receiptId }),
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) return null;
  const json: any = await res.json();
  const r = json?.receipt ?? json;
  if (!r) return null;
  return {
    ico: r.ico ?? r.organization?.ico,
    cashRegisterCode: r.cashRegisterCode,
    issuedAt: r.issueDate ? new Date(r.issueDate) : r.createDate ? new Date(r.createDate) : undefined,
    amount: typeof r.totalPrice === 'number' ? r.totalPrice : undefined
  };
}

export async function verifyReceipt(raw: string, venue: Venue, now = new Date()): Promise<ReceiptCheck> {
  const parsed = parseReceipt(raw);
  if (!parsed) {
    return { status: 'rejected', reason: 'QR kód nie je pokladničný doklad e-Kasa ani RKSV.' };
  }

  if (parsed.country === 'AT') {
    const stale = checkFreshness(parsed.issuedAt, now);
    if (stale) return { status: 'rejected', reason: stale, parsed };
    if ((parsed.amount ?? 0) <= 0) return { status: 'rejected', reason: 'Bloček má nulovú sumu.', parsed };
    const known = venue.rksvKassenIds ?? [];
    if (known.length === 0) {
      return { status: 'pending', reason: 'Podnik ešte nemá zaregistrovanú pokladnicu – overíme ručne.', parsed };
    }
    if (!known.includes(parsed.cashRegisterCode!)) {
      return { status: 'rejected', reason: 'Bloček nie je z pokladnice tohto podniku.', parsed };
    }
    // Pozn.: kryptografický podpis RKSV sa tu neoveruje (vyžaduje certifikát pokladnice).
    return { status: 'verified', reason: 'RKSV doklad z pokladnice podniku.', parsed };
  }

  // SK
  if (parsed.cashRegisterCode) {
    const stale = checkFreshness(parsed.issuedAt, now);
    if (stale) return { status: 'rejected', reason: stale, parsed };
    const known = venue.ekasaCashRegisterCodes ?? [];
    if (known.length && !known.includes(parsed.cashRegisterCode)) {
      return { status: 'rejected', reason: 'Bloček nie je z pokladnice tohto podniku.', parsed };
    }
    // Offline doklad sa do systému FS dostane až neskôr → ručné/dodatočné overenie.
    return { status: 'pending', reason: 'Offline doklad – overíme dodatočne.', parsed };
  }

  let found;
  try {
    found = await lookupEkasa(parsed.receiptId!);
  } catch {
    found = null;
  }
  if (!found) {
    return { status: 'pending', reason: 'Doklad sa nepodarilo overiť online – overíme dodatočne.', parsed };
  }
  parsed.issuedAt = found.issuedAt;
  parsed.amount = found.amount;
  const stale = checkFreshness(found.issuedAt, now);
  if (stale) return { status: 'rejected', reason: stale, parsed };
  const icoOk = venue.ico && found.ico === venue.ico;
  const registerOk = found.cashRegisterCode && (venue.ekasaCashRegisterCodes ?? []).includes(found.cashRegisterCode);
  if (!icoOk && !registerOk) {
    return { status: 'rejected', reason: 'Bloček nie je z tohto podniku.', parsed };
  }
  return { status: 'verified', reason: 'Overené v systéme e-Kasa.', parsed };
}
