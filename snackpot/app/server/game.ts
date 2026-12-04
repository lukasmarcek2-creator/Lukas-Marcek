// Motivácia vracať sa: denná truhlica, týždenné úlohy, ligy, rebríček a „Stôl spolu“.
// Všetko dáva iba XP (úroveň a postavenie), nie peniaze – a nikdy nebráni objednávaniu.
import crypto from 'node:crypto';

export const XP = {
  visit: 150, // overený bloček (cashback)
  order: 20, // objednávka zo stola, ktorú obsluha podala
  social: 30, // „Stôl spolu“: 3+ rôzni hostia objednali pri jednom stole do 30 min
  chestMin: 10,
  chestMax: 40,
  chestStreakStep: 5, // +5 XP za každý ďalší deň v rade, max 7 dní
  chestStreakMax: 7
};

export const SOCIAL_MIN_GUESTS = 3;
export const SOCIAL_WINDOW_MS = 30 * 60_000;

export interface QuestDef { id: 'order' | 'venues' | 'chest'; goal: number; xp: number }
export const QUESTS: QuestDef[] = [
  { id: 'order', goal: 1, xp: 50 }, // objednaj cez QR pri stole (podané)
  { id: 'venues', goal: 2, xp: 100 }, // navštív 2 rôzne podniky (overené bločky)
  { id: 'chest', goal: 3, xp: 30 } // otvor truhlicu 3 dni v týždni
];

export interface QuestProgress { order: number; venues: number; chest: number }

export const LEAGUES = [
  { id: 'bronze', min: 0 },
  { id: 'silver', min: 200 },
  { id: 'gold', min: 500 },
  { id: 'diamond', min: 1000 }
] as const;
export type LeagueId = (typeof LEAGUES)[number]['id'];

export function leagueFor(weekXp: number): { id: LeagueId; next: number | null } {
  let i = 0;
  while (i + 1 < LEAGUES.length && weekXp >= LEAGUES[i + 1].min) i++;
  return { id: LEAGUES[i].id, next: LEAGUES[i + 1]?.min ?? null };
}

/** Predchádzajúci deň (YYYY-MM-DD) */
export function prevDay(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Koľko dní v rade (vrátane dnes) bola truhlica otvorená */
export function chestStreak(days: string[], today: string): number {
  const set = new Set(days);
  let n = 0;
  for (let d = today; set.has(d); d = prevDay(d)) n++;
  return n;
}

/** Obsah truhlice: náhodne (na serveri) + bonus za sériu dní */
export function chestReward(streak: number, rnd = (a: number, b: number) => crypto.randomInt(a, b + 1)): number {
  return rnd(XP.chestMin, XP.chestMax) + XP.chestStreakStep * (Math.min(streak, XP.chestStreakMax) - 1);
}

/** Prezývka do rebríčka – odvodená z ID, bez osobných údajov. Klient ju zloží v svojom jazyku. */
export function nickFor(userId: string): [number, number, number] {
  const h = crypto.createHash('sha256').update('nick:' + userId).digest();
  return [h[0] % 16, h[1] % 16, (h.readUInt16BE(2) % 90) + 10];
}

/** Hostia, ktorí pri stole objednali spolu (rôzni ľudia, do 30 min) a ešte nedostali bonus */
export function socialGroup(
  orders: { userId: string; createdAt: string; status: string; social?: boolean }[],
  now: number
): string[] | null {
  const recent = orders.filter((o) => o.status !== 'cancelled' && now - Date.parse(o.createdAt) <= SOCIAL_WINDOW_MS);
  const users = [...new Set(recent.map((o) => o.userId))];
  if (users.length < SOCIAL_MIN_GUESTS) return null;
  const awarded = new Set(recent.filter((o) => o.social).map((o) => o.userId));
  const todo = users.filter((u) => !awarded.has(u));
  return todo.length ? todo : null;
}
