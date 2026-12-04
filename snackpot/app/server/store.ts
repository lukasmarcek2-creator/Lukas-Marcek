// Jednoduché trvalé úložisko v JSON súbore (prežije reštart servera).
// Na pilot s desiatkami podnikov stačí; pri väčšej prevádzke nahradiť
// Firestore / Postgres (rovnaké funkcie, iná implementácia).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BONUS, localTime, weekIndex, weeksBetween, referralCodeFor, type HappyHourOverride } from './rewards';
import { DEDUPE_WINDOW_MS, commissionRate, inTrial, trialEnd, type PeriodStats, type VenueAccount } from './billing';
import { DEMO_MENUS } from '../src/data';
import type { RegisteredVenue } from './venues';
import { LEAGUES, QUESTS, XP, chestReward, chestStreak, leagueFor, nickFor, socialGroup, type QuestProgress } from './game';
import { OPEN_STATUSES, ORDER_RETENTION_DAYS, newTableCode, type MenuItem, type Order, type OrderStatus, type Table } from './orders';

export interface OutboxMessage {
  id: string;
  venueId: string;
  kind: 'trial-report';
  to: string;
  subject: string;
  text: string;
  html: string;
  /** draft = pripravené na odoslanie; review = slabé výsledky, najprv posúdi človek; sent = odoslané */
  status: 'draft' | 'review' | 'sent' | 'failed';
  note?: string;
  createdAt: string;
  sentAt?: string;
}

/** Otázky a nápady od podnikov pre tím Snackpot */
export interface Feedback {
  id: string;
  venueId: string;
  venueName: string;
  text: string;
  createdAt: string;
  emailed: boolean;
}

export interface Visit {
  id: string;
  userId: string;
  venueId: string;
  receiptHash: string;
  amount?: number;
  reward: number;
  venueCost: number;
  snackpotCost: number;
  isNewGuest: boolean;
  happyHour: boolean;
  jackpot: boolean;
  status: 'verified' | 'pending' | 'rejected';
  reason: string;
  createdAt: string;
  /** séria pokračovala vďaka ochrane (vynechaný týždeň bol odpustený) */
  streakFreeze?: boolean;
}

export interface Bonus {
  userId: string;
  type: 'referral' | 'streak' | 'discovery';
  amount: number;
  note: string;
  createdAt: string;
}

export interface StempelLog {
  id: string;
  venueId: string;
  employeeName: string;
  action: 'KOMMEN' | 'GEHT';
  timestamp: string;
  gpsVerified: boolean;
}

export interface Staff {
  venueId: string;
  name: string;
  pinHash: string; // sha256(salt + pin)
  salt: string;
}

export interface User {
  wallet: number;
  pending: number;
  xp: number;
  createdAt: string;
  referralCode: string;
  referredBy?: string; // userId pozývateľa
  referralRewarded?: boolean;
  streakWeeks: number;
  lastStreakWeek?: string;
  /** vynechané týždne, ktoré odpustila ochrana série (posledných pár) */
  freezeWeeks?: string[];
  venuesVisited: string[];
  discoveryRewarded: number[];
  /** dni (YYYY-MM-DD), keď hosť otvoril dennú truhlicu – posledných 14 */
  chestDays?: string[];
  /** vyzdvihnuté týždenné úlohy: týždeň → id úloh */
  questClaims?: Record<string, string[]>;
  /** nezobrazovať v rebríčku */
  hideRank?: boolean;
}

export interface XpEntry { userId: string; amount: number; reason: string; weekKey: string; at: string }

interface Db {
  users: Record<string, User>;
  receiptHashes: Record<string, string>; // hash → visitId
  visits: Visit[];
  bonuses: Bonus[];
  stempelLogs: StempelLog[];
  staff: Staff[];
  venueTips: { userId: string; text: string; createdAt: string }[];
  managers: { venueId: string; tokenHash: string }[];
  happyHourOverrides: Record<string, HappyHourOverride>;
  venueAccounts: Record<string, VenueAccount>;
  outbox: OutboxMessage[];
  menus: Record<string, MenuItem[]>;
  tables: Record<string, Table[]>;
  orders: Order[];
  venues: RegisteredVenue[];
  feedback: Feedback[];
  /** Firebase UID → interné ID používateľa (pôvodné ID zariadenia) */
  accounts: Record<string, string>;
  /** ID zariadení zlúčených do iného účtu → cieľové interné ID */
  mergedDevices: Record<string, string>;
  /** Firebase UID trvalých účtov (Google/Apple/e-mail) */
  permanentAccounts: Record<string, true>;
  xpLog: XpEntry[];
  /** bežný čas prípravy objednávky v minútach – zadáva podnik (nepovinné) */
  prepMinutes: Record<string, number>;
}

const empty = (): Db => ({
  users: {}, receiptHashes: {}, visits: [], bonuses: [], stempelLogs: [], staff: [],
  venueTips: [], managers: [], happyHourOverrides: {}, venueAccounts: {}, outbox: [], menus: {}, tables: {}, orders: [], venues: [], feedback: [], accounts: {}, mergedDevices: {}, permanentAccounts: {}, xpLog: [], prepMinutes: {}
});

/** ISO týždeň pred daným týždňom */
const weekKeyBefore = (week: string) => {
  const [y, w] = week.split('-W').map(Number);
  const jan4 = Date.UTC(y, 0, 4);
  const monday = jan4 - (((new Date(jan4).getUTCDay() || 7) - 1) * 864e5) + (w - 2) * 7 * 864e5;
  return localTime(new Date(monday + 3 * 864e5 + 12 * 36e5)).weekKey;
};

const prevDayKey = (d: string) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };
const round2 = (n: number) => Math.round(n * 100) / 100;
const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export class Store {
  private db: Db;
  constructor(private file: string) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = fs.existsSync(file) ? { ...empty(), ...JSON.parse(fs.readFileSync(file, 'utf8')) } : empty();
  }

  // Zápisy sa zlučujú: pri náporе by synchrónny zápis celej databázy pri každej zmene
  // blokoval server (na Cloud Run ide súbor navyše do Cloud Storage). Zmeny v pamäti platia
  // okamžite; na disk idú najneskôr po saveDelay ms a pri vypnutí (close) sa dopíšu.
  private saveDelay = Number(process.env.SAVE_DELAY_MS ?? (process.env.NODE_ENV === 'test' ? 0 : 500));
  private saveTimer: NodeJS.Timeout | null = null;
  private dirty = false;
  private writing: Promise<void> | null = null;
  private writes = 0;

  // Indexy v pamäti (na disk sa neukladajú): objednávky podľa hosťa a týždenné XP.
  // Bez nich by sa pri každom dopyte prechádzala celá história – pri tisícoch hostí naraz pomalé.
  private idx: { ordersByUser: Map<string, Order[]>; xpWeek: Map<string, Map<string, number>> } | null = null;
  private index() {
    if (!this.idx) {
      const ordersByUser = new Map<string, Order[]>();
      for (const o of this.db.orders) { const l = ordersByUser.get(o.userId); if (l) l.push(o); else ordersByUser.set(o.userId, [o]); }
      const xpWeek = new Map<string, Map<string, number>>();
      for (const e of this.db.xpLog) this.addXpToIndex(xpWeek, e.weekKey, e.userId, e.amount);
      this.idx = { ordersByUser, xpWeek };
    }
    return this.idx;
  }
  private addXpToIndex(xpWeek: Map<string, Map<string, number>>, wk: string, userId: string, amount: number) {
    let m = xpWeek.get(wk);
    if (!m) xpWeek.set(wk, (m = new Map()));
    m.set(userId, (m.get(userId) ?? 0) + amount);
  }
  private userOrders(userId: string): Order[] {
    return this.index().ordersByUser.get(userId) ?? [];
  }

  private save() {
    if (this.saveDelay <= 0) return this.writeSync();
    this.dirty = true;
    if (!this.saveTimer) this.saveTimer = setTimeout(() => { this.saveTimer = null; void this.flush(); }, this.saveDelay);
  }

  /** Zapíše atomicky (najprv do dočasného súboru, potom premenuje), aby sa súbor pri páde nepoškodil. */
  private writeSync() {
    this.dirty = false;
    const tmp = `${this.file}.${process.pid}.${++this.writes}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db));
    fs.renameSync(tmp, this.file);
  }

  /** Zapíše čakajúce zmeny na pozadí (nikdy dva zápisy naraz). */
  async flush(): Promise<void> {
    while (this.writing) await this.writing;
    if (!this.dirty) return;
    this.dirty = false;
    const data = JSON.stringify(this.db);
    const tmp = `${this.file}.${process.pid}.${++this.writes}.tmp`;
    this.writing = fs.promises.writeFile(tmp, data)
      .then(() => fs.promises.rename(tmp, this.file))
      .catch((e) => { console.error('Zápis databázy zlyhal, skúsim znova:', e); this.dirty = true; this.save(); })
      .finally(() => { this.writing = null; });
    await this.writing;
  }

  /** Pri vypnutí servera: dokončí rozbehnutý zápis a uloží všetko, čo ešte nie je na disku. */
  async close(): Promise<void> {
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    while (this.writing) await this.writing;
    if (this.dirty) this.writeSync();
  }

  /** Núdzovo pri ukončení procesu (bez čakania) – len ak práve nebeží iný zápis. */
  flushSyncOnExit() {
    if (this.dirty && !this.writing) this.writeSync();
  }

  user(id: string): User {
    if (!this.db.users[id]) {
      this.db.users[id] = {
        wallet: 0, pending: 0, xp: 0, createdAt: new Date().toISOString(),
        referralCode: referralCodeFor(id), streakWeeks: 0, venuesVisited: [], discoveryRewarded: []
      };
      this.save();
    }
    const u = this.db.users[id];
    // doplnenie polí pre používateľov zo staršej verzie dát
    u.referralCode ??= referralCodeFor(id);
    u.streakWeeks ??= 0;
    u.venuesVisited ??= [];
    u.discoveryRewarded ??= [];
    return u;
  }

  // --- účty (Firebase Auth) ----------------------------------------------------------

  accountUser(firebaseUid: string): string | undefined {
    return this.db.accounts[firebaseUid];
  }

  /** Je toto interné ID už priradené nejakému účtu (alebo zlúčené)? */
  isLinked(internalId: string) {
    return Boolean(this.db.mergedDevices[internalId]) || Object.values(this.db.accounts).includes(internalId);
  }

  /** Údaje zariadenia sa dajú zlúčiť do trvalého účtu, ak nepatria inému trvalému účtu. */
  canMergeDevice(internalId: string) {
    if (this.db.mergedDevices[internalId]) return false;
    return !Object.entries(this.db.accounts).some(([uid, id]) => id === internalId && this.db.permanentAccounts[uid]);
  }

  markPermanent(firebaseUid: string) {
    if (!this.db.permanentAccounts[firebaseUid]) { this.db.permanentAccounts[firebaseUid] = true; this.save(); }
  }

  hasUser(id: string) {
    return Boolean(this.db.users[id]) || this.userOrders(id).length > 0;
  }

  linkAccount(firebaseUid: string, internalId: string) {
    this.db.accounts[firebaseUid] = internalId;
    this.save();
  }

  /** Zlúči údaje zariadenia do účtu (napr. prihlásenie na novom telefóne). Peňaženka sa sčíta. */
  mergeUser(from: string, to: string) {
    if (from === to) return;
    const a = this.db.users[from];
    if (a) {
      const b = this.user(to);
      b.wallet = round2(b.wallet + a.wallet);
      b.pending = round2(b.pending + a.pending);
      b.xp += a.xp;
      b.streakWeeks = Math.max(b.streakWeeks, a.streakWeeks);
      b.venuesVisited = [...new Set([...b.venuesVisited, ...a.venuesVisited])];
      b.discoveryRewarded = [...new Set([...b.discoveryRewarded, ...a.discoveryRewarded])];
      if (!b.referredBy && a.referredBy && a.referredBy !== to) { b.referredBy = a.referredBy; b.referralRewarded = a.referralRewarded; }
      delete this.db.users[from];
      for (const u of Object.values(this.db.users)) if (u.referredBy === from) u.referredBy = to;
    }
    if (a) {
      const b = this.user(to);
      b.chestDays = [...new Set([...(b.chestDays ?? []), ...(a.chestDays ?? [])])].sort().slice(-14);
    }
    for (const list of [this.db.visits, this.db.bonuses, this.db.venueTips, this.db.orders, this.db.xpLog] as { userId: string }[][]) {
      for (const x of list) if (x.userId === from) x.userId = to;
    }
    this.idx = null; // ID sa zmenili – indexy postaviť nanovo
    this.db.mergedDevices[from] = to;
    // anonymné účty tohto zariadenia odteraz ukazujú na zlúčený účet
    for (const [uid, id] of Object.entries(this.db.accounts)) if (id === from) this.db.accounts[uid] = to;
    this.save();
  }

  // --- hra: XP, truhlica, úlohy, ligy, rebríček ---------------------------------------

  private logXp(userId: string, amount: number, reason: string, now: Date) {
    this.user(userId).xp += amount;
    const weekKey = localTime(now).weekKey;
    this.db.xpLog.push({ userId, amount, reason, weekKey, at: now.toISOString() });
    if (this.idx) this.addXpToIndex(this.idx.xpWeek, weekKey, userId, amount);
    // stačí 8 týždňov histórie na rebríček a ligy (tak to uvádza aj Datenschutz)
    const cutoff = Date.now() - 56 * 864e5;
    if (this.db.xpLog.length && Date.parse(this.db.xpLog[0].at) < cutoff) {
      this.db.xpLog = this.db.xpLog.filter((e) => Date.parse(e.at) >= cutoff);
      this.idx = null;
    }
  }

  weekXp(userId: string, weekKey: string) {
    return this.index().xpWeek.get(weekKey)?.get(userId) ?? 0;
  }

  /** Denná truhlica – raz za deň (viedenský čas) */
  openChest(userId: string, now = new Date()): { xp: number; streak: number } | null {
    const u = this.user(userId);
    const today = localTime(now).dateKey;
    if (u.chestDays?.includes(today)) return null;
    u.chestDays = [...(u.chestDays ?? []), today].slice(-14);
    const streak = chestStreak(u.chestDays, today);
    const xp = chestReward(streak);
    this.logXp(userId, xp, 'chest', now);
    this.save();
    return { xp, streak };
  }

  questProgress(userId: string, now = new Date()): QuestProgress {
    const wk = localTime(now).weekKey;
    const inWeek = (iso: string) => localTime(new Date(iso)).weekKey === wk;
    return {
      order: this.userOrders(userId).filter((o) => o.status === 'served' && inWeek(o.createdAt)).length,
      venues: new Set(this.db.visits.filter((v) => v.userId === userId && v.status === 'verified' && inWeek(v.createdAt)).map((v) => v.venueId)).size,
      chest: (this.user(userId).chestDays ?? []).filter((d) => localTime(new Date(`${d}T12:00:00Z`)).weekKey === wk).length
    };
  }

  /** Stav hry pre hosťa */
  game(userId: string, now = new Date()) {
    const u = this.user(userId);
    const t = localTime(now);
    const progress = this.questProgress(userId, now);
    const claimed = u.questClaims?.[t.weekKey] ?? [];
    const weekXp = this.weekXp(userId, t.weekKey);
    return {
      totalXp: u.xp,
      weekXp,
      league: leagueFor(weekXp),
      leagues: LEAGUES.map((l) => ({ id: l.id, min: l.min })),
      chest: { available: !u.chestDays?.includes(t.dateKey), streak: chestStreak(u.chestDays ?? [], u.chestDays?.includes(t.dateKey) ? t.dateKey : prevDayKey(t.dateKey)) },
      quests: QUESTS.map((q) => ({ id: q.id, goal: q.goal, xp: q.xp, progress: Math.min(progress[q.id], q.goal), claimed: claimed.includes(q.id) })),
      hideRank: Boolean(u.hideRank)
    };
  }

  claimQuest(userId: string, questId: string, now = new Date()): number | string {
    const q = QUESTS.find((x) => x.id === questId);
    if (!q) return 'Neznáma úloha.';
    const wk = localTime(now).weekKey;
    const u = this.user(userId);
    const claimed = (u.questClaims ??= {})[wk] ?? [];
    if (claimed.includes(q.id)) return 'Odmenu za túto úlohu ste už dostali.';
    if (this.questProgress(userId, now)[q.id] < q.goal) return 'Úloha ešte nie je splnená.';
    // staré týždne netreba
    u.questClaims = { [wk]: [...claimed, q.id] };
    this.logXp(userId, q.xp, `quest:${q.id}`, now);
    this.save();
    return q.xp;
  }

  setHideRank(userId: string, hide: boolean) {
    this.user(userId).hideRank = hide;
    this.save();
  }

  /** Týždenný rebríček podľa XP – len skutoční hostia s XP, s prezývkou namiesto mena */
  leaderboard(userId: string | null, now = new Date(), limit = 20) {
    const wk = localTime(now).weekKey;
    const sums = this.index().xpWeek.get(wk) ?? new Map<string, number>();
    const ranked = [...sums.entries()]
      .filter(([id, xp]) => xp > 0 && (!this.db.users[id]?.hideRank || id === userId))
      .sort((a, b) => b[1] - a[1]);
    const row = ([id, xp]: [string, number], i: number) => ({ rank: i + 1, nick: nickFor(id), xp, me: id === userId });
    const top = ranked.slice(0, limit).map(row);
    const myIndex = userId ? ranked.findIndex(([id]) => id === userId) : -1;
    return { week: wk, top, me: myIndex >= limit ? row(ranked[myIndex], myIndex) : null };
  }

  /** „Stôl spolu“: keď pri jednom stole objednajú 3+ rôzni hostia do 30 min, každý dostane XP. */
  awardSocial(venueId: string, table: string, now = new Date()): string[] {
    const orders = this.db.orders.filter((o) => o.venueId === venueId && o.table === table);
    const todo = socialGroup(orders, now.getTime());
    if (!todo) return [];
    for (const uid of todo) {
      this.logXp(uid, XP.social, 'social', now);
      for (const o of orders) if (o.userId === uid) o.social = true;
    }
    this.save();
    return todo;
  }

  isReceiptUsed(hash: string) {
    return Boolean(this.db.receiptHashes[hash]);
  }

  /** Prvá návšteva hosťa v podniku (zamietnuté pokusy sa nerátajú). */
  isNewGuest(userId: string, venueId: string) {
    return !this.db.visits.some((v) => v.userId === userId && v.venueId === venueId && v.status !== 'rejected');
  }

  // --- pozvanie kamaráta ---------------------------------------------------------

  /** Nový používateľ zadá kód kamaráta – len raz a len pred prvou overenou návštevou. */
  applyReferral(userId: string, code: string): string | null {
    const u = this.user(userId);
    if (u.referredBy) return 'Kód kamaráta ste už zadali.';
    if (this.db.visits.some((v) => v.userId === userId && v.status === 'verified')) {
      return 'Kód sa dá zadať len pred prvou návštevou.';
    }
    const inviterId = Object.keys(this.db.users).find((id) => this.db.users[id].referralCode === code.trim().toUpperCase());
    if (!inviterId) return 'Neplatný kód.';
    if (inviterId === userId) return 'Vlastný kód sa použiť nedá.';
    u.referredBy = inviterId;
    this.save();
    return null;
  }

  // --- návštevy --------------------------------------------------------------------

  /** Zapíše návštevu; pri overenej pripíše cashback a bonusy. Vráti udelené bonusy. */
  recordVisit(v: Visit, now = new Date()): Bonus[] {
    if (v.status !== 'rejected') this.db.receiptHashes[v.receiptHash] = v.id;
    this.db.visits.push(v);
    const u = this.user(v.userId);
    let bonuses: Bonus[] = [];
    if (v.status === 'verified') bonuses = this.credit(v, now);
    else if (v.status === 'pending') u.pending = round2(u.pending + v.reward);
    this.save();
    return bonuses;
  }

  private addBonus(userId: string, type: Bonus['type'], amount: number, note: string, now: Date): Bonus {
    const b = { userId, type, amount, note, createdAt: now.toISOString() };
    this.db.bonuses.push(b);
    const u = this.user(userId);
    u.wallet = round2(u.wallet + amount);
    return b;
  }

  private credit(v: Visit, now: Date): Bonus[] {
    const u = this.user(v.userId);
    const out: Bonus[] = [];
    u.wallet = round2(u.wallet + v.reward);
    this.logXp(v.userId, XP.visit, 'visit', now);

    // séria – aspoň 1 overená návšteva každý týždeň
    const week = localTime(now).weekKey;
    if (u.lastStreakWeek !== week) {
      const gap = u.lastStreakWeek ? weeksBetween(u.lastStreakWeek, week) : 0;
      if (gap === 1) u.streakWeeks += 1;
      else if (gap === 2 && this.freezeAvailable(u, week)) {
        // ochrana série: jeden vynechaný týždeň sa odpustí (nepočíta sa do série)
        u.streakWeeks += 1;
        u.freezeWeeks = [...(u.freezeWeeks ?? []), weekKeyBefore(week)].slice(-6);
        v.streakFreeze = true;
      } else u.streakWeeks = 1;
      u.lastStreakWeek = week;
      if (u.streakWeeks % BONUS.streakEveryWeeks === 0) {
        out.push(this.addBonus(v.userId, 'streak', BONUS.streak, `Séria ${u.streakWeeks} týždňov`, now));
      }
    }

    // objavovanie – počet rôznych podnikov
    if (!u.venuesVisited.includes(v.venueId)) {
      u.venuesVisited.push(v.venueId);
      const n = u.venuesVisited.length;
      if (BONUS.discovery[n] && !u.discoveryRewarded.includes(n)) {
        u.discoveryRewarded.push(n);
        out.push(this.addBonus(v.userId, 'discovery', BONUS.discovery[n], `${n} objavených podnikov`, now));
      }
    }

    // kamarát – bonus obom po prvej overenej návšteve pozvaného
    if (u.referredBy && !u.referralRewarded) {
      u.referralRewarded = true;
      out.push(this.addBonus(v.userId, 'referral', BONUS.referral, 'Bonus za pozvanie', now));
      out.push(this.addBonus(u.referredBy, 'referral', BONUS.referral, 'Kamarát prišiel na prvú návštevu', now));
    }
    return out;
  }

  /** Admin: potvrdí (prípadne doplní sumu a odmenu) alebo zamietne čakajúcu návštevu. */
  resolvePending(
    visitId: string,
    approve: boolean,
    note = '',
    recompute?: (amount: number, v: Visit) => Pick<Visit, 'reward' | 'venueCost' | 'snackpotCost'>,
    amount?: number
  ) {
    const v = this.db.visits.find((x) => x.id === visitId && x.status === 'pending');
    if (!v) return null;
    const u = this.user(v.userId);
    u.pending = round2(u.pending - v.reward);
    if (approve) {
      if (typeof amount === 'number' && recompute) Object.assign(v, { amount }, recompute(amount, v));
      v.status = 'verified';
      this.credit(v, new Date());
    } else {
      v.status = 'rejected';
      delete this.db.receiptHashes[v.receiptHash];
    }
    v.reason = note || v.reason;
    this.save();
    return v;
  }

  pendingVisits() {
    return this.db.visits.filter((v) => v.status === 'pending');
  }

  visitsSince(userId: string, sinceMs: number) {
    return this.db.visits.filter((v) => v.userId === userId && v.status !== 'rejected' && Date.parse(v.createdAt) >= sinceMs);
  }

  /** História peňaženky: overené a čakajúce návštevy + bonusy, najnovšie navrchu. */
  history(userId: string, limit = 50) {
    const visits = this.db.visits
      .filter((v) => v.userId === userId && v.status !== 'rejected')
      .map((v) => ({ kind: 'visit' as const, at: v.createdAt, venueId: v.venueId, amount: v.reward, bill: v.amount ?? null, status: v.status, jackpot: v.jackpot, happyHour: v.happyHour, note: '' }));
    const bonuses = this.db.bonuses
      .filter((b) => b.userId === userId)
      .map((b) => ({ kind: 'bonus' as const, at: b.createdAt, venueId: null, amount: b.amount, bill: null, status: 'verified' as const, jackpot: false, happyHour: false, note: b.note }));
    return [...visits, ...bonuses].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  }

  /**
   * Aktuálna séria: platí, ak bola posledná overená návšteva tento alebo minulý týždeň.
   * `thisWeek` = tento týždeň už je séria zabezpečená; inak ju hosť udrží návštevou do nedele.
   */
  streak(userId: string, now = new Date()) {
    const u = this.user(userId);
    const wk = localTime(now).weekKey;
    const thisWeek = u.lastStreakWeek === wk;
    const gap = u.lastStreakWeek ? weeksBetween(u.lastStreakWeek, wk) : Infinity;
    const freeze = this.freezeAvailable(u, wk);
    // minulý týždeň vynechaný, ale ochrana ho odpustí, ak hosť príde tento týždeň
    const covered = gap === 2 && freeze;
    const alive = gap <= 1 || covered;
    return { weeks: alive ? u.streakWeeks : 0, thisWeek, freezeAvailable: freeze, covered };
  }

  /** Môže ochrana série odpustiť týždeň pred `week`? (najviac raz za BONUS.freezeEveryWeeks týždňov) */
  private freezeAvailable(u: User, week: string) {
    const missed = weekIndex(week) - 1;
    return !(u.freezeWeeks ?? []).some((f) => { const d = missed - weekIndex(f); return d >= 0 && d < BONUS.freezeEveryWeeks; });
  }

  /** Štatistika pre zdieľateľnú kartu „Môj mesiac“. */
  monthSummary(userId: string, now = new Date()) {
    const month = localTime(now).dateKey.slice(0, 7);
    const inMonth = (iso: string) => localTime(new Date(iso)).dateKey.startsWith(month);
    const visits = this.db.visits.filter((v) => v.userId === userId && v.status === 'verified' && inMonth(v.createdAt));
    const bonuses = this.db.bonuses.filter((b) => b.userId === userId && inMonth(b.createdAt));
    return {
      month,
      visits: visits.length,
      venues: new Set(visits.map((v) => v.venueId)).size,
      cashback: round2(visits.reduce((s, v) => s + v.reward, 0)),
      bonuses: round2(bonuses.reduce((s, b) => s + b.amount, 0)),
      streakWeeks: this.streak(userId, now).weeks
    };
  }

  // --- podnik: dashboard a happy hour ---------------------------------------------

  createManagerToken(venueId: string): string {
    const token = crypto.randomBytes(24).toString('base64url');
    this.db.managers.push({ venueId, tokenHash: sha256(token) });
    this.save();
    return token;
  }

  isManager(venueId: string, token: string) {
    const h = sha256(token);
    return this.db.managers.some((m) => m.venueId === venueId && m.tokenHash === h);
  }

  happyHourOverride(venueId: string): HappyHourOverride | null {
    return this.db.happyHourOverrides[venueId] ?? null;
  }

  setHappyHourOverride(venueId: string, o: HappyHourOverride | null) {
    if (o) this.db.happyHourOverrides[venueId] = o;
    else delete this.db.happyHourOverrides[venueId];
    this.save();
  }

  /** Čo Snackpot priniesol podniku za posledných `days` dní. */
  venueStats(venueId: string, days = 30, now = new Date()) {
    const since = now.getTime() - days * 864e5;
    const visits = this.db.visits.filter(
      (v) => v.venueId === venueId && v.status === 'verified' && Date.parse(v.createdAt) >= since
    );
    const byHour = Array(24).fill(0);
    for (const v of visits) byHour[localTime(new Date(v.createdAt)).hour]++;
    const revenue = round2(visits.reduce((s, v) => s + (v.amount ?? 0), 0));
    const cashbackCost = round2(visits.reduce((s, v) => s + v.venueCost, 0));
    const account = this.db.venueAccounts[venueId];
    // provízia z tržieb cez Snackpot; počas skúšobnej doby sa neúčtuje
    const trialEndsAt = account ? Math.max(trialEnd(account).getTime(), since) : since;
    const billable = trialEndsAt < now.getTime() ? this.commissionBase(venueId, new Date(trialEndsAt), now).base : 0;
    const fees = round2(billable * commissionRate());
    return {
      days,
      visits: visits.length,
      newGuests: visits.filter((v) => v.isNewGuest).length,
      returningGuests: visits.filter((v) => !v.isNewGuest).length,
      uniqueGuests: new Set(visits.map((v) => v.userId)).size,
      happyHourVisits: visits.filter((v) => v.happyHour).length,
      revenue,
      cashbackCost,
      fees,
      costShare: revenue > 0 ? round2(((cashbackCost + fees) / revenue) * 100) : 0,
      byHour
    };
  }

  // --- účty podnikov, skúšobná doba, odchádzajúca pošta -----------------------------

  setVenueAccount(a: VenueAccount) {
    this.db.venueAccounts[a.venueId] = a;
    this.save();
  }

  venueAccount(venueId: string): VenueAccount | undefined {
    return this.db.venueAccounts[venueId];
  }

  venueAccounts(): VenueAccount[] {
    return Object.values(this.db.venueAccounts);
  }

  /** Súhrn za obdobie (pre report na konci skúšobnej doby). */
  /**
   * Z čoho sa ráta provízia: podané objednávky cez appku + overené bločky.
   * Bloček do 4 h po podanej objednávke toho istého hosťa v tom istom podniku je ten istý účet → raz.
   */
  commissionBase(venueId: string, from: Date, to: Date) {
    const inRange = (iso: string) => { const t = Date.parse(iso); return t >= from.getTime() && t < to.getTime(); };
    const served = this.db.orders.filter((o) => o.venueId === venueId && o.status === 'served');
    const orders = served.filter((o) => inRange(o.createdAt));
    const visits = this.db.visits.filter((v) => v.venueId === venueId && v.status === 'verified' && inRange(v.createdAt));
    const counted = visits.filter((v) => {
      const t = Date.parse(v.createdAt);
      return !served.some((o) => o.userId === v.userId && t - Date.parse(o.createdAt) >= 0 && t - Date.parse(o.createdAt) <= DEDUPE_WINDOW_MS);
    });
    const orderRevenue = round2(orders.reduce((s, o) => s + o.total, 0));
    const base = round2(orderRevenue + counted.reduce((s, v) => s + (v.amount ?? 0), 0));
    return { orders, visits, orderRevenue, base };
  }

  periodStats(venueId: string, from: Date, to: Date): PeriodStats {
    const { orders, visits, orderRevenue, base } = this.commissionBase(venueId, from, to);
    const sum = (list: Visit[], f: (v: Visit) => number) => round2(list.reduce((s, v) => s + f(v), 0));
    const newOnes = visits.filter((v) => v.isNewGuest);
    return {
      orders: orders.length,
      orderRevenue,
      commissionBase: base,
      visits: visits.length,
      newGuests: newOnes.length,
      uniqueGuests: new Set(visits.map((v) => v.userId)).size,
      revenue: sum(visits, (v) => v.amount ?? 0),
      revenueNewGuests: sum(newOnes, (v) => v.amount ?? 0),
      cashbackCost: sum(visits, (v) => v.venueCost)
    };
  }

  hasMessage(venueId: string, kind: OutboxMessage['kind']) {
    return this.db.outbox.some((m) => m.venueId === venueId && m.kind === kind);
  }

  addMessage(m: OutboxMessage) {
    this.db.outbox.push(m);
    this.save();
  }

  outbox(status?: OutboxMessage['status']) {
    return this.db.outbox.filter((m) => !status || m.status === status);
  }

  message(id: string) {
    return this.db.outbox.find((m) => m.id === id);
  }

  updateMessage(id: string, patch: Partial<OutboxMessage>) {
    const m = this.message(id);
    if (m) Object.assign(m, patch);
    this.save();
    return m;
  }

  trialInfo(venueId: string) {
    const a = this.db.venueAccounts[venueId];
    return a ? { trialStart: a.trialStart, trialEnd: trialEnd(a).toISOString(), inTrial: inTrial(a, new Date()) } : null;
  }

  // --- objednávanie zo stola -------------------------------------------------------

  /** Menu podniku; kým si ho podnik neupraví, platí ukážkové menu (ak existuje). */
  menu(venueId: string): MenuItem[] {
    const own = this.db.menus[venueId];
    if (own) return [...own].sort((a, b) => a.sort - b.sort || a.category.localeCompare(b.category));
    return (DEMO_MENUS[venueId] ?? []).map((m, i) => ({ ...m, venueId, available: true, sort: i }));
  }

  private ownMenu(venueId: string): MenuItem[] {
    if (!this.db.menus[venueId]) this.db.menus[venueId] = this.menu(venueId);
    return this.db.menus[venueId];
  }

  /** Hromadné uloženie menu (napr. po importe z PDF). replace = nahradí celé menu. */
  addMenuItems(venueId: string, items: MenuItem[], replace: boolean) {
    const list = replace ? [] : this.ownMenu(venueId);
    const base = list.length;
    items.forEach((it, i) => list.push({ ...it, venueId, sort: base + i }));
    this.db.menus[venueId] = list;
    this.save();
    return list;
  }

  // --- samoobslužne zaregistrované podniky -------------------------------------------

  registerVenue(v: RegisteredVenue) {
    this.db.venues.push(v);
    this.db.menus[v.id] ??= [];
    this.save();
    return v;
  }

  addFeedback(f: Feedback) {
    // správy podnikov držíme najviac 2 roky (Datenschutz)
    const cutoff = Date.now() - 730 * 864e5;
    this.db.feedback = this.db.feedback.filter((x) => Date.parse(x.createdAt) >= cutoff);
    this.db.feedback.push(f);
    this.save();
    return f;
  }

  markFeedbackEmailed(id: string) {
    const f = this.db.feedback.find((x) => x.id === id);
    if (f) { f.emailed = true; this.save(); }
  }

  feedback(venueId?: string): Feedback[] {
    return this.db.feedback.filter((f) => !venueId || f.venueId === venueId).slice().reverse();
  }

  registeredVenues(): RegisteredVenue[] {
    return this.db.venues;
  }

  registeredVenue(id: string): RegisteredVenue | undefined {
    return this.db.venues.find((v) => v.id === id);
  }

  upsertMenuItem(item: MenuItem) {
    const list = this.ownMenu(item.venueId);
    const i = list.findIndex((m) => m.id === item.id);
    if (i >= 0) list[i] = item;
    else list.push({ ...item, sort: item.sort || list.length });
    this.save();
    return item;
  }

  deleteMenuItem(venueId: string, id: string) {
    const list = this.ownMenu(venueId);
    const before = list.length;
    this.db.menus[venueId] = list.filter((m) => m.id !== id);
    this.save();
    return this.db.menus[venueId].length < before;
  }

  prepMinutes(venueId: string): number | null {
    return this.db.prepMinutes[venueId] ?? null;
  }

  setPrepMinutes(venueId: string, minutes: number | null) {
    if (minutes === null) delete this.db.prepMinutes[venueId];
    else this.db.prepMinutes[venueId] = minutes;
    this.save();
  }

  tables(venueId: string): Table[] {
    return this.db.tables[venueId] ?? [];
  }

  /** Nastaví stoly podniku; existujúce stoly si nechajú svoj kód (vytlačené QR platia ďalej). */
  setTables(venueId: string, labels: string[]) {
    const old = new Map(this.tables(venueId).map((t) => [t.label, t.code]));
    this.db.tables[venueId] = labels.map((label) => ({ label, code: old.get(label) ?? newTableCode() }));
    this.save();
    return this.db.tables[venueId];
  }

  findTable(venueId: string, label: string) {
    return this.tables(venueId).find((t) => t.label === label);
  }

  openOrdersOfUser(userId: string) {
    return this.userOrders(userId).filter((o) => OPEN_STATUSES.includes(o.status));
  }

  addOrder(o: Omit<Order, 'number'>): Order {
    const today = new Date().toISOString().slice(0, 10);
    // objednávky pribúdajú chronologicky – stačí prejsť dnešné od konca
    let n = 0;
    for (let i = this.db.orders.length - 1; i >= 0 && this.db.orders[i].createdAt >= today; i--) if (this.db.orders[i].venueId === o.venueId) n++;
    const order = { ...o, number: (n % 999) + 1 };
    this.db.orders.push(order);
    if (this.idx) { const l = this.idx.ordersByUser.get(order.userId); if (l) l.push(order); else this.idx.ordersByUser.set(order.userId, [order]); }
    this.pruneOrders();
    this.save();
    return order;
  }

  order(id: string) {
    return this.db.orders.find((o) => o.id === id);
  }

  setOrderStatus(id: string, status: OrderStatus) {
    const o = this.order(id);
    if (!o) return null;
    o.status = status;
    if (status === 'served' && !o.xpAwarded) {
      o.xpAwarded = true;
      this.logXp(o.userId, XP.order, 'order', new Date());
    }
    o.updatedAt = new Date().toISOString();
    this.save();
    return o;
  }

  ordersOfUser(userId: string, sinceMs = Date.now() - 864e5) {
    return this.userOrders(userId).filter((o) => Date.parse(o.createdAt) >= sinceMs).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /** Otvorené objednávky podniku + dnes vybavené (pre prehľad obsluhy) */
  venueOrders(venueId: string) {
    const dayAgo = Date.now() - 864e5;
    return this.db.orders
      .filter((o) => o.venueId === venueId && (OPEN_STATUSES.includes(o.status) || Date.parse(o.updatedAt) >= dayAgo))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /** Objednávky staršie ako 90 dní sa mažú (súlad so zásadami ochrany údajov) */
  private pruneOrders() {
    const limit = Date.now() - ORDER_RETENTION_DAYS * 864e5;
    if (!this.db.orders.length || Date.parse(this.db.orders[0].createdAt) >= limit) return;
    this.db.orders = this.db.orders.filter((o) => Date.parse(o.createdAt) >= limit);
    this.idx = null;
  }

  // --- personál, tipy ---------------------------------------------------------------

  staffFor(venueId: string) {
    return this.db.staff.filter((s) => s.venueId === venueId);
  }

  addStaff(s: Staff) {
    this.db.staff = this.db.staff.filter((x) => !(x.venueId === s.venueId && x.name === s.name));
    this.db.staff.push(s);
    this.save();
  }

  addStempel(log: StempelLog) {
    this.db.stempelLogs.unshift(log);
    this.save();
  }

  stempelLogs(venueId: string, limit = 50) {
    return this.db.stempelLogs.filter((l) => l.venueId === venueId).slice(0, limit);
  }

  addTip(userId: string, text: string) {
    this.db.venueTips.push({ userId, text, createdAt: new Date().toISOString() });
    this.save();
  }
}
