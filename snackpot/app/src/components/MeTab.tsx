import React, { useEffect, useState } from 'react';
import { Flame, Gift, Map, Share2, Users } from 'lucide-react';
import { api } from '../api';
import type { Language } from '../data';

const L = {
  sk: {
    invite: 'Pozvi kamaráta', inviteDesc: (b: number) => `Keď kamarát prvýkrát overí návštevu, obaja dostanete ${b} €.`,
    yourCode: 'Tvoj kód', share: 'Zdieľať pozvánku', haveCode: 'Máš kód od kamaráta?', apply: 'Použiť', applied: 'Kód kamaráta je uložený. Bonus príde po tvojej prvej overenej návšteve.',
    streak: 'Séria', streakDesc: (n: number, b: number) => `Aspoň 1 návšteva každý týždeň. Každé ${n} týždne +${b} €.`, weeks: 'týždňov',
    discover: 'Gastro bingo', discoverDesc: 'Objavuj nové podniky:', venues: 'podnikov',
    month: 'Môj mesiac', monthShare: 'Zdieľať kartu', monthDesc: 'Pochváľ sa, koľko ti jedlo vrátilo.',
    tip: 'Nenašiel si svoj podnik?', tipDesc: 'Navrhni ho. Keď sa stane partnerom, získaš 10 € kredit.', tipBtn: 'Odoslať tip', tipPh: 'Názov podniku a mesto…', tipOk: 'Ďakujeme, tip sme prijali!',
    inviteText: (c: string) => `Jem vonku a dostávam peniaze späť cez Snackpot. Zadaj môj kód ${c} a po prvej návšteve dostaneme obaja bonus!`
  },
  de: {
    invite: 'Freund:in einladen', inviteDesc: (b: number) => `Wenn dein:e Freund:in den ersten Besuch bestätigt, bekommt ihr beide ${b} €.`,
    yourCode: 'Dein Code', share: 'Einladung teilen', haveCode: 'Code von Freund:in?', apply: 'Einlösen', applied: 'Code gespeichert. Der Bonus kommt nach deinem ersten bestätigten Besuch.',
    streak: 'Serie', streakDesc: (n: number, b: number) => `Mindestens 1 Besuch pro Woche. Alle ${n} Wochen +${b} €.`, weeks: 'Wochen',
    discover: 'Gastro-Bingo', discoverDesc: 'Entdecke neue Lokale:', venues: 'Lokale',
    month: 'Mein Monat', monthShare: 'Karte teilen', monthDesc: 'Zeig, wie viel dir dein Essen zurückgebracht hat.',
    tip: 'Dein Lokal fehlt?', tipDesc: 'Schlag es vor. Wird es Partner, bekommst du 10 € Guthaben.', tipBtn: 'Tipp senden', tipPh: 'Name des Lokals und Ort…', tipOk: 'Danke, Tipp erhalten!',
    inviteText: (c: string) => `Ich esse auswärts und bekomme mit Snackpot Geld zurück. Gib meinen Code ${c} ein – nach dem ersten Besuch gibt's für uns beide einen Bonus!`
  },
  en: {
    invite: 'Invite a friend', inviteDesc: (b: number) => `When your friend verifies their first visit, you both get €${b}.`,
    yourCode: 'Your code', share: 'Share invite', haveCode: 'Got a friend’s code?', apply: 'Apply', applied: 'Code saved. The bonus arrives after your first verified visit.',
    streak: 'Streak', streakDesc: (n: number, b: number) => `At least 1 visit every week. Every ${n} weeks +€${b}.`, weeks: 'weeks',
    discover: 'Food bingo', discoverDesc: 'Discover new places:', venues: 'places',
    month: 'My month', monthShare: 'Share card', monthDesc: 'Show off how much your food paid you back.',
    tip: 'Missing your favourite place?', tipDesc: 'Suggest it. Once it becomes a partner you get €10 credit.', tipBtn: 'Send tip', tipPh: 'Venue name and city…', tipOk: 'Thanks, tip received!',
    inviteText: (c: string) => `I eat out and get money back with Snackpot. Enter my code ${c} – after the first visit we both get a bonus!`
  }
};

interface Me {
  referralCode: string;
  hasReferrer: boolean;
  streakWeeks: number;
  venuesVisited: number;
  bonusRules: { referral: number; streakEveryWeeks: number; streak: number; discovery: Record<string, number> };
}

interface Month {
  month: string;
  visits: number;
  venues: number;
  cashback: number;
  bonuses: number;
  streakWeeks: number;
}

/** Nakreslí zdieľateľnú kartu „Môj mesiac“ (1080×1920 – formát Story / TikTok). */
async function drawMonthCard(m: Month, title: string): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f5a300';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#3a2700';
  g.textAlign = 'center';
  g.font = '900 96px system-ui, sans-serif';
  g.fillText('SNACKPOT', 540, 260);
  g.font = '600 56px system-ui, sans-serif';
  g.fillText(`${title} · ${m.month}`, 540, 380);
  g.font = '900 220px system-ui, sans-serif';
  g.fillText(`+${(m.cashback + m.bonuses).toFixed(2)} €`, 540, 900);
  g.font = '600 64px system-ui, sans-serif';
  g.fillText(`🍽️ ${m.visits} × · 📍 ${m.venues} · 🔥 ${m.streakWeeks}`, 540, 1100);
  g.fillStyle = '#fffaf2';
  g.font = '700 60px system-ui, sans-serif';
  g.fillText('snackpot.eu', 540, 1720);
  return new Promise((r) => c.toBlob((b) => r(b!), 'image/png'));
}

async function shareOrDownload(blob: Blob | null, text: string, filename: string) {
  const files = blob ? [new File([blob], filename, { type: 'image/png' })] : [];
  try {
    if (navigator.share && (!files.length || navigator.canShare?.({ files }))) {
      await navigator.share({ text, ...(files.length ? { files } : {}) });
      return;
    }
  } catch {
    return; // používateľ zdieľanie zrušil
  }
  if (blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  } else {
    await navigator.clipboard?.writeText(text);
  }
}

export function MeTab({ lang, onStatus }: { lang: Language; onStatus: (s: { type: 'ok' | 'err'; text: string }) => void }) {
  const t = L[lang];
  const [me, setMe] = useState<Me | null>(null);
  const [code, setCode] = useState('');
  const [tip, setTip] = useState('');

  const load = () => api('/api/me').then(setMe).catch(() => {});
  useEffect(() => { load(); }, []);

  const applyCode = async () => {
    try {
      await api('/api/referral', { code });
      onStatus({ type: 'ok', text: t.applied });
      setCode('');
      load();
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const shareMonth = async () => {
    try {
      const m: Month = await api('/api/me/month');
      const blob = await drawMonthCard(m, t.month);
      await shareOrDownload(blob, `Snackpot – ${t.month}: +${(m.cashback + m.bonuses).toFixed(2)} € 🍽️ snackpot.eu`, `snackpot-${m.month}.png`);
    } catch (e) {
      onStatus({ type: 'err', text: (e as Error).message });
    }
  };

  const sendTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tip.trim()) return;
    try {
      await api('/api/venue-tip', { text: tip });
      onStatus({ type: 'ok', text: t.tipOk });
      setTip('');
    } catch (err) {
      onStatus({ type: 'err', text: (err as Error).message });
    }
  };

  const card = 'bg-slate-800/60 p-4 rounded-xl border border-slate-700 space-y-2';
  const milestones = me ? Object.keys(me.bonusRules.discovery).map(Number) : [];
  const nextMilestone = me ? milestones.find((n) => n > me.venuesVisited) : undefined;

  return (
    <div className="space-y-3">
      <div className={card}>
        <h3 className="font-extrabold text-amber-400 flex items-center gap-2"><Users className="w-4 h-4" /> {t.invite}</h3>
        <p className="text-xs text-slate-300">{t.inviteDesc(me?.bonusRules.referral ?? 3)}</p>
        <div className="flex items-center justify-between bg-slate-950 rounded-lg px-3 py-2">
          <span className="text-[11px] text-slate-400">{t.yourCode}</span>
          <span className="font-mono font-black text-lg tracking-widest text-teal-300">{me?.referralCode ?? '······'}</span>
        </div>
        <button
          onClick={() => me && shareOrDownload(null, t.inviteText(me.referralCode), '')}
          className="w-full py-2.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs uppercase flex items-center justify-center gap-2"
        >
          <Share2 className="w-4 h-4" /> {t.share}
        </button>
        {me && !me.hasReferrer && (
          <div className="flex gap-2 pt-1">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={t.haveCode}
              maxLength={6}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-white"
            />
            <button onClick={applyCode} disabled={code.length !== 6} className="px-3 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs disabled:opacity-40">
              {t.apply}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={card}>
          <h3 className="font-extrabold text-orange-400 flex items-center gap-1.5 text-sm"><Flame className="w-4 h-4" /> {t.streak}</h3>
          <div className="text-2xl font-black text-white">{me?.streakWeeks ?? 0} <span className="text-xs text-slate-400">{t.weeks}</span></div>
          <p className="text-[10px] text-slate-400">{t.streakDesc(me?.bonusRules.streakEveryWeeks ?? 4, me?.bonusRules.streak ?? 2)}</p>
        </div>
        <div className={card}>
          <h3 className="font-extrabold text-teal-400 flex items-center gap-1.5 text-sm"><Map className="w-4 h-4" /> {t.discover}</h3>
          <div className="text-2xl font-black text-white">
            {me?.venuesVisited ?? 0}
            {nextMilestone && <span className="text-xs text-slate-400"> / {nextMilestone}</span>}
          </div>
          <p className="text-[10px] text-slate-400">
            {t.discoverDesc}{' '}
            {milestones.map((n) => `${n} ${t.venues} +${me!.bonusRules.discovery[n]} €`).join(' · ')}
          </p>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-extrabold text-amber-400 flex items-center gap-2"><Share2 className="w-4 h-4" /> {t.month}</h3>
        <p className="text-xs text-slate-300">{t.monthDesc}</p>
        <button onClick={shareMonth} className="w-full py-2.5 rounded-lg bg-gradient-to-r from-amber-400 to-teal-400 text-slate-950 font-black text-xs uppercase">
          {t.monthShare}
        </button>
      </div>

      <form onSubmit={sendTip} className={card}>
        <h3 className="font-extrabold text-purple-300 flex items-center gap-2"><Gift className="w-4 h-4" /> {t.tip}</h3>
        <p className="text-xs text-slate-300">{t.tipDesc}</p>
        <input
          value={tip}
          onChange={(e) => setTip(e.target.value)}
          placeholder={t.tipPh}
          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
        />
        <button type="submit" className="w-full py-2.5 rounded-lg bg-purple-400 text-slate-950 font-black text-xs uppercase">{t.tipBtn}</button>
      </form>
    </div>
  );
}
