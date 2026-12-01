// Jednoduché trvalé úložisko v JSON súbore (prežije reštart servera).
// Na pilot s desiatkami podnikov stačí; pri väčšej prevádzke nahradiť
// Firestore / Postgres (rovnaké funkcie, iná implementácia).
import fs from 'node:fs';
import path from 'node:path';

export interface Visit {
  id: string;
  userId: string;
  venueId: string;
  receiptHash: string;
  amount?: number;
  reward: number;
  status: 'verified' | 'pending' | 'rejected';
  reason: string;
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

interface Db {
  users: Record<string, { wallet: number; pending: number; xp: number; createdAt: string }>;
  receiptHashes: Record<string, string>; // hash → visitId
  visits: Visit[];
  stempelLogs: StempelLog[];
  staff: Staff[];
  venueTips: { userId: string; text: string; createdAt: string }[];
}

const empty = (): Db => ({ users: {}, receiptHashes: {}, visits: [], stempelLogs: [], staff: [], venueTips: [] });

export class Store {
  private db: Db;
  constructor(private file: string) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = fs.existsSync(file) ? { ...empty(), ...JSON.parse(fs.readFileSync(file, 'utf8')) } : empty();
  }

  /** Zapíše atomicky (najprv do .tmp, potom premenuje), aby sa súbor pri páde nepoškodil. */
  private save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    fs.renameSync(tmp, this.file);
  }

  user(id: string) {
    if (!this.db.users[id]) {
      this.db.users[id] = { wallet: 0, pending: 0, xp: 0, createdAt: new Date().toISOString() };
      this.save();
    }
    return this.db.users[id];
  }

  isReceiptUsed(hash: string) {
    return Boolean(this.db.receiptHashes[hash]);
  }

  recordVisit(v: Visit) {
    // Zamietnuté pokusy blok neblokujú (dá sa skúsiť znova v správnom podniku).
    if (v.status !== 'rejected') this.db.receiptHashes[v.receiptHash] = v.id;
    this.db.visits.push(v);
    const u = this.user(v.userId);
    if (v.status === 'verified') {
      u.wallet = +(u.wallet + v.reward).toFixed(2);
      u.xp += 150;
    } else if (v.status === 'pending') {
      u.pending = +(u.pending + v.reward).toFixed(2);
    }
    this.save();
  }

  /** Admin: potvrdí alebo zamietne čakajúcu návštevu. */
  resolvePending(visitId: string, approve: boolean, note = '') {
    const v = this.db.visits.find((x) => x.id === visitId && x.status === 'pending');
    if (!v) return null;
    const u = this.user(v.userId);
    u.pending = +(u.pending - v.reward).toFixed(2);
    if (approve) {
      v.status = 'verified';
      u.wallet = +(u.wallet + v.reward).toFixed(2);
      u.xp += 150;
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
