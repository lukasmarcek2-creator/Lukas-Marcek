import { PS } from '../partnerStrings';
import { SaveAccount } from './SaveAccount';
import React, { useEffect, useState } from 'react';
import { Flame, Gift, Map, Share2, Users } from 'lucide-react';
import { api } from '../api';
import type { Language } from '../data';
import { L } from '../meStrings';


interface Me {
  referralCode: string;
  hasReferrer: boolean;
  streakWeeks: number;
  streakThisWeek?: boolean;
  streakFreezeAvailable?: boolean;
  streakCovered?: boolean;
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

/** Ukazovateľ postupu k ďalšej odmene */
function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const w = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <div className="h-2 rounded-full bg-card2 overflow-hidden" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className="h-full brand-grad rounded-full transition-all duration-700" style={{ width: `${w}%` }} />
    </div>
  );
}

/** Zdieľanie karty „Môj mesiac“ – volá sa aj z oslavy po overení návštevy. */
export async function shareMonthCard(lang: Language) {
  const t = L[lang];
  const m: Month = await api('/api/me/month');
  const blob = await drawMonthCard(m, t.month);
  await shareOrDownload(blob, `Snackpot – ${t.month}: +${(m.cashback + m.bonuses).toFixed(2)} € 🍽️ snackpot.eu`, `snackpot-${m.month}.png`);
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
      await shareMonthCard(lang);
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

  const card = 'bg-card p-5 rounded-3xl border border-line space-y-3';
  const milestones = me ? Object.keys(me.bonusRules.discovery).map(Number) : [];
  const nextMilestone = me ? milestones.find((n) => n > me.venuesVisited) : undefined;

  return (
    <div className="space-y-3">
      <div className={card}>
        <h3 className="font-extrabold text-gold flex items-center gap-2"><Users className="w-4 h-4" /> {t.invite}</h3>
        <p className="text-xs text-muted">{t.inviteDesc(me?.bonusRules.referral ?? 3)}</p>
        <div className="flex items-center justify-between bg-card2 rounded-2xl px-3 py-2">
          <span className="text-xs text-muted">{t.yourCode}</span>
          <span className="font-mono font-black text-lg tracking-widest brand-text">{me?.referralCode ?? '······'}</span>
        </div>
        <button
          onClick={() => me && shareOrDownload(null, t.inviteText(me.referralCode), '')}
          className="w-full h-12 press rounded-2xl brand-grad text-ink font-black text-base flex items-center justify-center gap-2"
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
              className="flex-1 bg-card2 border border-line rounded-2xl px-3 py-2 text-xs font-mono text-white"
            />
            <button onClick={applyCode} disabled={code.length !== 6} className="press px-4 rounded-2xl bg-money text-ink font-bold text-sm disabled:opacity-40">
              {t.apply}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={card}>
          <h3 className="font-extrabold text-orange-400 flex items-center gap-1.5 text-sm"><Flame className="w-4 h-4" /> {t.streak}</h3>
          <div className="text-2xl font-black text-white">{me?.streakWeeks ?? 0} <span className="text-xs text-muted">{t.weeks(me?.streakWeeks ?? 0)}</span></div>
          <Progress label={t.streak} value={(me?.streakWeeks ?? 0) % (me?.bonusRules.streakEveryWeeks ?? 4)} max={me?.bonusRules.streakEveryWeeks ?? 4} />
          {me && (
            <p className={`text-xs font-bold ${me.streakThisWeek ? 'text-money' : me.streakWeeks > 0 ? 'text-gold' : 'text-muted'}`}>
              {me.streakThisWeek ? t.streakSafe : me.streakCovered ? t.streakCovered : me.streakWeeks > 0 ? t.streakRisk(me.streakWeeks) : t.streakStart}
            </p>
          )}
          {me && (
            <p className={`text-xs ${me.streakFreezeAvailable ? 'text-white' : 'text-muted'}`}>
              <span className="block font-bold">{me.streakFreezeAvailable ? t.freezeOk : t.freezeUsed}</span>
              <span className="block text-muted">{t.freezeInfo}</span>
            </p>
          )}
          <p className="text-xs text-muted">{t.streakDesc(me?.bonusRules.streakEveryWeeks ?? 4, me?.bonusRules.streak ?? 2)}</p>
        </div>
        <div className={card}>
          <h3 className="font-extrabold text-money flex items-center gap-1.5 text-sm"><Map className="w-4 h-4" /> {t.discover}</h3>
          <div className="text-2xl font-black text-white">
            {me?.venuesVisited ?? 0}
            {nextMilestone && <span className="text-xs text-muted"> / {nextMilestone}</span>}
          </div>
          <Progress label={t.discover} value={me?.venuesVisited ?? 0} max={nextMilestone ?? me?.venuesVisited ?? 1} />
          <p className="text-xs text-muted">
            {t.discoverDesc}{' '}
            {milestones.map((n) => `${n} ${t.venues} +${me!.bonusRules.discovery[n]} €`).join(' · ')}
          </p>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-extrabold text-gold flex items-center gap-2"><Share2 className="w-4 h-4" /> {t.month}</h3>
        <p className="text-xs text-muted">{t.monthDesc}</p>
        <button onClick={shareMonth} className="w-full h-12 press rounded-2xl brand-grad text-ink font-black text-base">
          {t.monthShare}
        </button>
      </div>

      <form onSubmit={sendTip} className={card}>
        <h3 className="font-extrabold text-purple-300 flex items-center gap-2"><Gift className="w-4 h-4" /> {t.tip}</h3>
        <p className="text-xs text-muted">{t.tipDesc}</p>
        <input
          value={tip}
          onChange={(e) => setTip(e.target.value)}
          placeholder={t.tipPh}
          className="w-full bg-card2 border border-line rounded-2xl px-3 py-2 text-xs text-white"
        />
        <button type="submit" className="w-full h-12 press rounded-2xl bg-purple-400 text-ink font-black text-base">{t.tipBtn}</button>
      </form>

      <SaveAccount lang={lang} />

      <a href="./?partner" className="press flex items-center justify-center min-h-12 rounded-2xl border border-line text-muted font-bold">{PS[lang].forVenues} →</a>
    </div>
  );
}
