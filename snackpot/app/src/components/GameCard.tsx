// Liga, denná truhlica, týždenné úlohy a rebríček. Iba XP – žiadne peniaze, nič neblokuje.
import { useEffect, useState } from 'react';
import { Gift, Trophy } from 'lucide-react';
import { api } from '../api';
import type { Language } from '../data';
import { GS, nickName } from '../gameStrings';
import { haptic } from '../ui';
import { OG } from '../orderStrings';
import { Sheet } from './Sheet';

type LeagueId = 'bronze' | 'silver' | 'gold' | 'diamond';
interface Game {
  totalXp: number;
  weekXp: number;
  league: { id: LeagueId; next: number | null };
  chest: { available: boolean; streak: number };
  quests: { id: 'order' | 'venues' | 'chest'; goal: number; xp: number; progress: number; claimed: boolean }[];
  hideRank: boolean;
}
interface Row { rank: number; nick: [number, number, number]; xp: number; me: boolean }

const LEAGUE_ICON: Record<LeagueId, string> = { bronze: '🥉', silver: '🥈', gold: '🥇', diamond: '💎' };

export function GameCard({ lang, onStatus }: { lang: Language; onStatus: (s: { type: 'ok' | 'err'; text: string }) => void }) {
  const g = GS[lang];
  const [game, setGame] = useState<Game | null>(null);
  const [opened, setOpened] = useState<{ xp: number; streak: number } | null>(null);
  const [board, setBoard] = useState<{ top: Row[]; me: Row | null } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/api/game').then(setGame).catch(() => {}); }, []);
  if (!game) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { onStatus({ type: 'err', text: (e as Error).message }); }
    setBusy(false);
  };
  const openChest = () => run(async () => {
    const d = await api('/api/game/chest', {});
    setOpened({ xp: d.xp, streak: d.streak }); setGame(d.game); haptic([15, 30, 15]);
  });
  const claim = (id: string) => run(async () => {
    const d = await api(`/api/game/quests/${id}/claim`, {});
    setGame(d.game); haptic(20); onStatus({ type: 'ok', text: `+${d.xp} XP` });
  });
  const openBoard = () => run(async () => setBoard(await api('/api/game/leaderboard')));
  const toggleRank = () => {
    const hide = !game.hideRank;
    setGame({ ...game, hideRank: hide }); // hneď ukázať zmenu, server potvrdí
    run(async () => {
      try {
        const d = await api('/api/game/rank-visibility', { hide });
        setGame((g) => (g ? { ...g, hideRank: d.hideRank } : g));
        setBoard(await api('/api/game/leaderboard'));
      } catch (e) {
        setGame((g) => (g ? { ...g, hideRank: !hide } : g));
        throw e;
      }
    });
  };

  const { league } = game;
  const from = { bronze: 0, silver: 200, gold: 500, diamond: 1000 }[league.id];
  const pct = league.next ? Math.round(((game.weekXp - from) / (league.next - from)) * 100) : 100;

  return (
    <section aria-labelledby="game-title" className="bg-card rounded-3xl border border-line p-4 space-y-4">
      <div className="flex items-center gap-3">
        <div className="text-4xl" aria-hidden>{LEAGUE_ICON[league.id]}</div>
        <div className="flex-1 min-w-0">
          <h2 id="game-title" className="text-xs font-bold uppercase tracking-widest text-muted">{g.title}</h2>
          <p className="font-black text-lg">{g.league[league.id]} · <span className="tabular-nums">{game.weekXp} XP</span></p>
        </div>
        <button onClick={openBoard} disabled={busy} aria-label={g.board} title={g.board} className="press w-11 h-11 rounded-full bg-card2 grid place-items-center"><Trophy className="w-5 h-5 text-gold" /></button>
      </div>
      <div>
        <div className="h-2 rounded-full bg-card2 overflow-hidden" role="progressbar" aria-label={league.next ? g.toNext(league.next - game.weekXp) : g.topLeague} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="h-full brand-grad" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted">{league.next ? g.toNext(league.next - game.weekXp) : g.topLeague}</p>
      </div>

      {game.chest.available ? (
        <button onClick={openChest} disabled={busy} className="press w-full h-14 rounded-2xl brand-grad text-ink font-black text-lg flex items-center justify-center gap-2">
          <Gift className="w-6 h-6" /> {g.chest}
        </button>
      ) : (
        <p role="status" className={`rounded-2xl p-3 text-center font-bold ${opened ? 'bg-gold/15 text-gold anim-rise' : 'bg-card2 text-muted'}`}>
          {opened ? `🎁 ${g.chestGot(opened.xp, opened.streak)}` : g.chestTomorrow(game.chest.streak)}
        </p>
      )}

      <div>
        <h3 className="font-black">{g.quests}</h3>
        <ul className="mt-2 space-y-2">
          {game.quests.map((q) => {
            const done = q.progress >= q.goal;
            return (
              <li key={q.id} className="flex items-center gap-3 rounded-2xl bg-card2 p-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold">{g.quest[q.id]}</p>
                  <p className="text-xs text-muted tabular-nums">{q.progress}/{q.goal} · +{q.xp} XP</p>
                </div>
                {q.claimed ? <span className="text-sm font-bold text-gold">✓ {g.claimed}</span>
                  : <button onClick={() => claim(q.id)} disabled={!done || busy} className="press h-11 px-4 rounded-full bg-white text-ink text-sm font-black disabled:bg-card disabled:text-muted">{g.claim}</button>}
              </li>
            );
          })}
        </ul>
      </div>
      <p className="text-xs text-muted">{g.xpInfo}</p>

      {board && (
        <Sheet onClose={() => setBoard(null)} labelledBy="board-title" closeLabel={OG(lang).close}>
          <div className="p-5">
            <h2 id="board-title" className="text-2xl font-black">{g.board}</h2>
            {board.top.length === 0 ? <p className="mt-3 text-muted">{g.boardEmpty}</p> : (
              <ol className="mt-3 space-y-1">
                {[...board.top, ...(board.me ? [board.me] : [])].map((r) => (
                  <li key={r.rank} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${r.me ? 'bg-gold/15 text-gold font-black' : ''}`}>
                    <span className="w-8 text-right tabular-nums text-muted">{r.rank}.</span>
                    <span className="flex-1 min-w-0 truncate">{nickName(lang, r.nick)}{r.me ? ` (${g.you})` : ''}</span>
                    <span className="tabular-nums">{r.xp} XP</span>
                  </li>
                ))}
              </ol>
            )}
            <label className="mt-4 flex items-center gap-3 min-h-11">
              <input type="checkbox" checked={!game.hideRank} onChange={toggleRank} className="w-5 h-5 accent-[var(--color-gold)]" />
              <span className="text-sm">{g.showMe}</span>
            </label>
          </div>
        </Sheet>
      )}
    </section>
  );
}
