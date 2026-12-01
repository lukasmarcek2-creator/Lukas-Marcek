// Cenník, skúšobná doba a report pre podnik na konci skúšobnej doby.
import { FEE_PER_VISIT } from './rewards';

export type PlanId = 'gastro' | 'team';
export const PLANS: Record<PlanId, { name: string; monthly: number }> = {
  gastro: { name: 'Gastro', monthly: 29 },
  team: { name: 'Gastro + Team', monthly: 49 }
};

/** Skúšobná doba: 3 mesiace bez fixného paušálu aj bez poplatku za návštevu. */
export const TRIAL_MONTHS = 3;
/** Report sa pripraví 7 dní pred koncom skúšobnej doby. */
export const REPORT_DAYS_BEFORE_END = 7;

export type ReportLang = 'sk' | 'de' | 'en';

export interface VenueAccount {
  venueId: string;
  plan: PlanId;
  trialStart: string; // ISO dátum podpisu / spustenia
  contactName: string;
  contactEmail: string;
  lang: ReportLang;
}

export function trialEnd(account: Pick<VenueAccount, 'trialStart'>): Date {
  const d = new Date(account.trialStart);
  d.setUTCMonth(d.getUTCMonth() + TRIAL_MONTHS);
  return d;
}

export function inTrial(account: VenueAccount | undefined, at: Date): boolean {
  return Boolean(account && at >= new Date(account.trialStart) && at < trialEnd(account));
}

export interface PeriodStats {
  visits: number;
  newGuests: number;
  uniqueGuests: number;
  revenue: number; // tržby od hostí Snackpotu
  revenueNewGuests: number; // tržby z prvých návštev nových hostí
  cashbackCost: number; // čo podnik vrátil hosťom
}

export interface TrialReport {
  venueName: string;
  periodFrom: string;
  periodTo: string;
  trialEnds: string;
  months: number;
  stats: PeriodStats;
  plan: { name: string; monthly: number };
  monthlyRevenue: number;
  monthlyVisits: number;
  monthlyFee: number; // paušál + odhad poplatkov za návštevy po skúšobnej dobe
  monthlyCashback: number;
  monthlyNet: number; // tržby − cashback − poplatok (pred nákladmi na suroviny a prácu)
  revenuePerFeeEuro: number;
  feeShareOfRevenue: number; // %
  /** Slabé výsledky → nepredávať, ale najprv to posúdi človek. */
  needsReview: boolean;
  reviewReason?: string;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function buildTrialReport(venueName: string, account: VenueAccount, stats: PeriodStats, periodTo: Date): TrialReport {
  const from = new Date(account.trialStart);
  const months = Math.max((periodTo.getTime() - from.getTime()) / (30.44 * 864e5), 0.25);
  const plan = PLANS[account.plan];
  const monthlyRevenue = r2(stats.revenue / months);
  const monthlyVisits = r2(stats.visits / months);
  const monthlyCashback = r2(stats.cashbackCost / months);
  const monthlyFee = r2(plan.monthly + monthlyVisits * FEE_PER_VISIT);
  const monthlyNet = r2(monthlyRevenue - monthlyCashback - monthlyFee);
  const revenuePerFeeEuro = monthlyFee > 0 ? r2(monthlyRevenue / monthlyFee) : 0;
  const feeShareOfRevenue = monthlyRevenue > 0 ? r2((monthlyFee / monthlyRevenue) * 100) : 0;

  let reviewReason: string | undefined;
  if (stats.newGuests < 5) reviewReason = 'Menej ako 5 nových hostí za skúšobnú dobu.';
  else if (revenuePerFeeEuro < 5) reviewReason = 'Tržby sú menej ako 5× vyššie než budúci poplatok.';

  return {
    venueName,
    periodFrom: from.toISOString().slice(0, 10),
    periodTo: periodTo.toISOString().slice(0, 10),
    trialEnds: trialEnd(account).toISOString().slice(0, 10),
    months: r2(months),
    stats,
    plan,
    monthlyRevenue,
    monthlyVisits,
    monthlyFee,
    monthlyCashback,
    monthlyNet,
    revenuePerFeeEuro,
    feeShareOfRevenue,
    needsReview: Boolean(reviewReason),
    reviewReason
  };
}

// --- e-mail ------------------------------------------------------------------------

const money = (n: number, lang: ReportLang) =>
  new Intl.NumberFormat(lang === 'de' ? 'de-AT' : lang === 'sk' ? 'sk-SK' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(n);
const date = (iso: string, lang: ReportLang) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString(lang === 'de' ? 'de-AT' : lang === 'sk' ? 'sk-SK' : 'en-IE');

const T = {
  sk: {
    subject: (v: string) => `${v}: čo vám Snackpot priniesol za skúšobnú dobu`,
    hello: (n: string) => `Dobrý deň${n ? ' ' + n : ''},`,
    intro: (from: string, to: string, end: string) =>
      `posielame prehľad za skúšobnú dobu (${from} – ${to}). Bezplatná skúšobná doba končí ${end}.`,
    rows: ['Overené návštevy', 'Noví hostia', 'Rôzni hostia', 'Tržby od hostí Snackpotu', 'z toho prvé návštevy nových hostí', 'Cashback vrátený hosťom'],
    after: 'Po skúšobnej dobe (mesačne, podľa doterajšieho priemeru)',
    afterRows: ['Tržby od hostí Snackpotu', 'Cashback hosťom', 'Poplatok Snackpot (paušál + 0,50 € za návštevu)', 'Zostane z tržieb'],
    compare: (x: string, p: string) => `Na každé 1 € poplatku pripadá ${x} tržieb – poplatok je ${p} z tržieb, ktoré vám Snackpot priniesol.`,
    plan: (n: string, m: string) => `Tarif: ${n}, ${m} mesačne + 0,50 € za overenú návštevu. Bez viazanosti, mesačne vypovedateľné.`,
    note: 'Pozn.: tržby nie sú zisk – od nich treba odpočítať suroviny a prácu. Najistejší prínos sú noví hostia, ktorí by inak neprišli.',
    cta: 'Ak chcete pokračovať, nemusíte nič robiť. Ak nie, stačí odpovedať na tento e-mail.',
    bye: 'S pozdravom\nTím Snackpot'
  },
  de: {
    subject: (v: string) => `${v}: Was Snackpot Ihnen in der Testphase gebracht hat`,
    hello: (n: string) => `Guten Tag${n ? ' ' + n : ''},`,
    intro: (from: string, to: string, end: string) =>
      `hier ist Ihre Übersicht für die Testphase (${from} – ${to}). Die kostenlose Testphase endet am ${end}.`,
    rows: ['Bestätigte Besuche', 'Neue Gäste', 'Verschiedene Gäste', 'Umsatz durch Snackpot-Gäste', 'davon Erstbesuche neuer Gäste', 'An Gäste zurückgegebenes Cashback'],
    after: 'Nach der Testphase (pro Monat, nach bisherigem Durchschnitt)',
    afterRows: ['Umsatz durch Snackpot-Gäste', 'Cashback an Gäste', 'Gebühr Snackpot (Pauschale + 0,50 € pro Besuch)', 'Bleibt vom Umsatz'],
    compare: (x: string, p: string) => `Auf jeden 1 € Gebühr kommen ${x} Umsatz – die Gebühr macht ${p} des Umsatzes aus, den Snackpot gebracht hat.`,
    plan: (n: string, m: string) => `Tarif: ${n}, ${m} pro Monat + 0,50 € pro bestätigtem Besuch. Ohne Bindung, monatlich kündbar.`,
    note: 'Hinweis: Umsatz ist nicht Gewinn – Wareneinsatz und Personal sind abzuziehen. Am sichersten zählen neue Gäste, die sonst nicht gekommen wären.',
    cta: 'Wenn Sie weitermachen möchten, müssen Sie nichts tun. Falls nicht, antworten Sie einfach auf diese E-Mail.',
    bye: 'Mit freundlichen Grüßen\nIhr Snackpot-Team'
  },
  en: {
    subject: (v: string) => `${v}: what Snackpot brought you during the trial`,
    hello: (n: string) => `Hello${n ? ' ' + n : ''},`,
    intro: (from: string, to: string, end: string) =>
      `here is your overview for the trial period (${from} – ${to}). The free trial ends on ${end}.`,
    rows: ['Verified visits', 'New guests', 'Unique guests', 'Revenue from Snackpot guests', 'of which first visits of new guests', 'Cashback returned to guests'],
    after: 'After the trial (per month, based on the average so far)',
    afterRows: ['Revenue from Snackpot guests', 'Cashback to guests', 'Snackpot fee (plan + €0.50 per visit)', 'Remaining from revenue'],
    compare: (x: string, p: string) => `For every €1 of fees there is ${x} of revenue – the fee is ${p} of the revenue Snackpot brought you.`,
    plan: (n: string, m: string) => `Plan: ${n}, ${m} per month + €0.50 per verified visit. No lock-in, cancel monthly.`,
    note: 'Note: revenue is not profit – ingredients and labour still need to be deducted. The safest gain are new guests who would not have come otherwise.',
    cta: 'If you want to continue, you do not need to do anything. If not, just reply to this email.',
    bye: 'Best regards\nThe Snackpot team'
  }
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function renderTrialReportEmail(rep: TrialReport, account: VenueAccount) {
  const lang = account.lang;
  const t = T[lang];
  const m = (n: number) => money(n, lang);
  const s = rep.stats;
  const rows: [string, string][] = [
    [t.rows[0], String(s.visits)],
    [t.rows[1], String(s.newGuests)],
    [t.rows[2], String(s.uniqueGuests)],
    [t.rows[3], m(s.revenue)],
    [t.rows[4], m(s.revenueNewGuests)],
    [t.rows[5], m(s.cashbackCost)]
  ];
  const after: [string, string][] = [
    [t.afterRows[0], m(rep.monthlyRevenue)],
    [t.afterRows[1], '− ' + m(rep.monthlyCashback)],
    [t.afterRows[2], '− ' + m(rep.monthlyFee)],
    [t.afterRows[3], m(rep.monthlyNet)]
  ];
  const compare = t.compare(m(rep.revenuePerFeeEuro), `${rep.feeShareOfRevenue.toLocaleString(lang)} %`);
  const plan = t.plan(rep.plan.name, m(rep.plan.monthly));
  const intro = t.intro(date(rep.periodFrom, lang), date(rep.periodTo, lang), date(rep.trialEnds, lang));

  const text = [
    t.hello(account.contactName), '', intro, '',
    ...rows.map(([k, v]) => `• ${k}: ${v}`), '',
    t.after + ':',
    ...after.map(([k, v]) => `• ${k}: ${v}`), '',
    compare, '', plan, '', t.note, '', t.cta, '', t.bye
  ].join('\n');

  const table = (r: [string, string][], boldLast = false) =>
    `<table style="border-collapse:collapse;width:100%;max-width:520px">${r
      .map(([k, v], i) => {
        const b = boldLast && i === r.length - 1 ? 'font-weight:700;border-top:2px solid #3a2700' : '';
        return `<tr><td style="padding:6px 8px;border-bottom:1px solid #eadfce;${b}">${esc(k)}</td><td style="padding:6px 8px;text-align:right;border-bottom:1px solid #eadfce;${b}">${esc(v)}</td></tr>`;
      })
      .join('')}</table>`;

  const html = `<!doctype html><html lang="${lang}"><body style="font-family:system-ui,sans-serif;color:#1d1a16;background:#fffaf2;padding:16px">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #eadfce;border-radius:12px;padding:20px">
<div style="font-weight:900;font-size:22px">Snack<span style="color:#f5a300">pot</span></div>
<p>${esc(t.hello(account.contactName))}</p><p>${esc(intro)}</p>
<h3 style="margin:18px 0 6px">${esc(rep.venueName)}</h3>${table(rows)}
<h3 style="margin:18px 0 6px">${esc(t.after)}</h3>${table(after, true)}
<p style="background:#f5a300;color:#3a2700;padding:12px;border-radius:8px;font-weight:700">${esc(compare)}</p>
<p>${esc(plan)}</p><p style="color:#6b6359;font-size:13px">${esc(t.note)}</p><p>${esc(t.cta)}</p>
<p style="white-space:pre-line">${esc(t.bye)}</p></div></body></html>`;

  return { subject: t.subject(rep.venueName), text, html };
}
