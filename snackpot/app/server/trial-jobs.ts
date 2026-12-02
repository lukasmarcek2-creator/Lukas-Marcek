// Automatické kontaktovanie podniku na konci skúšobnej doby.
//
// Každých 6 hodín: pre podniky, ktorým o ≤ 7 dní končí skúšobná doba, pripraví report
// „čo vám Snackpot priniesol“ a uloží ho do odchádzajúcej pošty.
//   - dobré výsledky → stav 'draft' → ak je zapnuté AUTO_SEND_TRIAL_REPORTS=true a nastavené SMTP_URL,
//     odošle sa automaticky; inak ho odošle admin jedným volaním
//   - slabé výsledky → stav 'review': nepredávame naslepo, najprv rozhodne človek
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { VENUES } from '../src/data';
import { REPORT_DAYS_BEFORE_END, buildTrialReport, renderTrialReportEmail, trialEnd } from './billing';
import type { OutboxMessage, Store } from './store';

export interface Mailer {
  send(m: { to: string; subject: string; text: string; html: string; replyTo?: string }): Promise<void>;
}

/** SMTP podľa SMTP_URL (napr. smtps://user:heslo@smtp.websupport.sk:465). Bez nej sa nič neodošle. */
export function smtpMailer(): Mailer | null {
  const url = process.env.SMTP_URL;
  if (!url) return null;
  const transport = nodemailer.createTransport(url);
  const from = process.env.MAIL_FROM || 'Snackpot <partner@snackpot.eu>';
  return {
    async send(m) {
      await transport.sendMail({ from, ...m, replyTo: m.replyTo || process.env.MAIL_REPLY_TO || undefined });
    }
  };
}

export const autoSendEnabled = () => process.env.AUTO_SEND_TRIAL_REPORTS === 'true';

export async function sendMessage(store: Store, m: OutboxMessage, mailer: Mailer | null) {
  if (!mailer) throw new Error('SMTP nie je nastavené (SMTP_URL).');
  try {
    await mailer.send({ to: m.to, subject: m.subject, text: m.text, html: m.html });
    return store.updateMessage(m.id, { status: 'sent', sentAt: new Date().toISOString() });
  } catch (err) {
    store.updateMessage(m.id, { status: 'failed', note: (err as Error).message });
    throw err;
  }
}

export async function runTrialJobs(store: Store, now = new Date(), mailer: Mailer | null = smtpMailer()) {
  const created: OutboxMessage[] = [];
  for (const account of store.venueAccounts()) {
    const end = trialEnd(account);
    const prepareFrom = new Date(end.getTime() - REPORT_DAYS_BEFORE_END * 864e5);
    if (now < prepareFrom || store.hasMessage(account.venueId, 'trial-report')) continue;
    const venue = VENUES.find((v) => v.id === account.venueId) ?? store.registeredVenue(account.venueId);
    if (!venue || !account.contactEmail) continue;

    const periodTo = now < end ? now : end;
    const stats = store.periodStats(account.venueId, new Date(account.trialStart), periodTo);
    const report = buildTrialReport(venue.name, account, stats, periodTo);
    const email = renderTrialReportEmail(report, account);
    const msg: OutboxMessage = {
      id: crypto.randomUUID(),
      venueId: account.venueId,
      kind: 'trial-report',
      to: account.contactEmail,
      ...email,
      status: report.needsReview ? 'review' : 'draft',
      note: report.reviewReason,
      createdAt: now.toISOString()
    };
    store.addMessage(msg);
    created.push(msg);
  }

  if (autoSendEnabled() && mailer) {
    for (const m of store.outbox('draft')) {
      try {
        await sendMessage(store, m, mailer);
      } catch (err) {
        console.error('Odoslanie reportu zlyhalo:', m.venueId, (err as Error).message);
      }
    }
  }
  return created;
}
