// Výpočet odmien – čisté funkcie bez stavu (ľahko testovateľné).
import crypto from 'node:crypto';
import type { HappyHour, Venue } from '../src/data';

export const TIMEZONE = 'Europe/Vienna'; // AT aj SK sú v rovnakom časovom pásme

/** Bonusy platí Snackpot (marketing), nie podnik. */
export const BONUS = {
  referral: 3, // obaja – po prvej OVERENEJ návšteve nového používateľa
  streakEveryWeeks: 4, // séria: aspoň 1 návšteva každý týždeň
  streak: 2,
  discovery: { 5: 2, 10: 5 } as Record<number, number>, // „gastro bingo“: počet rôznych podnikov → bonus
  jackpotMax: 3, // denný jackpot: zdvojnásobenie cashbacku, max +3 €
  freezeEveryWeeks: 4 // ochrana série: 1 vynechaný týždeň sa odpustí najviac raz za 4 týždne
};


const round2 = (n: number) => Math.round(n * 100) / 100;

export interface LocalTime {
  dateKey: string; // 2026-12-01
  weekday: number; // 1 = pondelok … 7 = nedeľa
  minutes: number; // minúty od polnoci
  hour: number;
  weekKey: string; // ISO týždeň, napr. 2026-W49
}

export function localTime(now: Date, tz = TIMEZONE): LocalTime {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
    }).formatToParts(now).map((p) => [p.type, p.value])
  );
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday) + 1;
  const hour = Number(parts.hour);
  return { dateKey, weekday, hour, minutes: hour * 60 + Number(parts.minute), weekKey: isoWeekKey(dateKey) };
}

export function isoWeekKey(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 864e5 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Poradové číslo ISO týždňa (rozdiel dvoch = počet týždňov medzi nimi) */
export function weekIndex(key: string): number {
  const [y, w] = key.split('-W').map(Number);
  const jan4 = Date.UTC(y, 0, 4);
  const monday1 = jan4 - (((new Date(jan4).getUTCDay() || 7) - 1) * 864e5);
  return Math.round((monday1 + (w - 1) * 7 * 864e5) / (7 * 864e5));
}

export const weeksBetween = (a: string, b: string) => weekIndex(b) - weekIndex(a);

/** Je týždeň `b` hneď po týždni `a`? */
export function isNextWeek(a: string, b: string): boolean {
  const [ya, wa] = a.split('-W').map(Number);
  const [yb, wb] = b.split('-W').map(Number);
  if (ya === yb) return wb === wa + 1;
  // prelom roka: posledný týždeň roka má číslo 52 alebo 53
  return yb === ya + 1 && wb === 1 && (wa === 52 || wa === 53);
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Dnešná jednorazová happy hour zapnutá podnikom v dashboarde. */
export interface HappyHourOverride {
  dateKey: string;
  from: string;
  to: string;
  multiplier: number;
}

export function activeHappyHour(
  venue: Venue,
  t: LocalTime,
  override?: HappyHourOverride | null
): { multiplier: number; until: string } | null {
  const candidates: HappyHour[] = [...(venue.happyHours ?? [])];
  if (override && override.dateKey === t.dateKey) {
    candidates.push({ days: [t.weekday], from: override.from, to: override.to, multiplier: override.multiplier });
  }
  let best: { multiplier: number; until: string } | null = null;
  for (const h of candidates) {
    if (!h.days.includes(t.weekday)) continue;
    if (t.minutes >= toMin(h.from) && t.minutes < toMin(h.to)) {
      if (!best || h.multiplier > best.multiplier) best = { multiplier: h.multiplier, until: h.to };
    }
  }
  return best;
}

/** Denný jackpot: jeden partnerský podnik, vybraný deterministicky podľa dátumu. */
export function jackpotVenueId(partners: Venue[], dateKey: string): string | null {
  if (!partners.length) return null;
  const n = crypto.createHash('sha256').update('jackpot:' + dateKey).digest().readUInt32BE(0);
  return partners[n % partners.length].id;
}

export interface RewardInput {
  amount: number; // suma bločku v €
  venue: Venue;
  isNewGuest: boolean;
  now: Date;
  override?: HappyHourOverride | null;
  jackpotVenueId?: string | null;
}

export interface RewardResult {
  reward: number; // čo dostane hosť
  venueCost: number; // časť, ktorú platí podnik
  snackpotCost: number; // časť, ktorú platí Snackpot (jackpot)
  percent: number; // efektívne % od podniku
  happyHour: boolean;
  jackpot: boolean;
}

export function computeReward(input: RewardInput): RewardResult {
  const { amount, venue, isNewGuest, now } = input;
  const t = localTime(now);
  const base = isNewGuest ? venue.newGuestPercent : venue.cashbackPercent;
  const hh = activeHappyHour(venue, t, input.override);
  const percent = base * (hh?.multiplier ?? 1);
  const venueCost = round2(Math.min(Math.max(amount, 0) * percent / 100, venue.maxCashback));
  const jackpot = input.jackpotVenueId === venue.id && venueCost > 0;
  const snackpotCost = jackpot ? round2(Math.min(venueCost, BONUS.jackpotMax)) : 0;
  return {
    reward: round2(venueCost + snackpotCost),
    venueCost,
    snackpotCost,
    percent: round2(percent),
    happyHour: Boolean(hh),
    jackpot
  };
}

/** Krátky čitateľný kód na pozvanie kamaráta (bez zameniteľných znakov). */
export function referralCodeFor(userId: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.createHash('sha256').update('ref:' + userId).digest();
  return Array.from(bytes.subarray(0, 6), (b) => alphabet[b % alphabet.length]).join('');
}
