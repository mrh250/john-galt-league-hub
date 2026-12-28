import React, { useMemo, useState } from 'react';
import { Calendar, Crown, Flame, ShieldAlert, TrendingUp, Trophy } from 'lucide-react';
import { SeasonDocument } from '../types/league';

interface Props {
  seasons: SeasonDocument[];
}

export const SeasonArchiveView: React.FC<Props> = ({ seasons }) => {
  const sorted = useMemo(() => [...seasons].sort((a, b) => b.season - a.season), [seasons]);
  const [selectedYear, setSelectedYear] = useState<number>(sorted[0]?.season || 2026);

  const current = sorted.find((s) => s.season === selectedYear) || sorted[0];
  if (!current) {
    return <p className="text-zinc-400">No seasons synced yet.</p>;
  }

  const teamsSorted = [...current.teams].sort((a, b) => a.rank - b.rank);
  const topScorer = [...current.teams].sort((a, b) => b.pointsFor - a.pointsFor)[0];
  const luckiest = [...current.teams].sort((a, b) => b.luckIndex - a.luckIndex)[0];
  const unluckiest = [...current.teams].sort((a, b) => a.luckIndex - b.luckIndex)[0];

  const rankBadge = (rank: number, isChampion: boolean) => {
    if (isChampion || rank === 1) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300 shadow-sm shadow-amber-500/20">
          <Trophy className="h-3 w-3" /> 1st
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-300/40 bg-zinc-300/15 font-mono text-xs font-bold text-zinc-200">
          2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-orange-500/40 bg-orange-500/15 font-mono text-xs font-bold text-orange-300">
          3
        </span>
      );
    }
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center font-mono text-xs text-zinc-400">
        #{rank}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Magazine Showcase Hero */}
      <section className="broadcast-hero">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <Calendar className="h-3.5 w-3.5 text-amber-400" />
              Season Record Book • {current.season}
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              {current.season} Season Archive
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Final standings, All-Play win percentage, Strength of Schedule, and schedule Luck
              Index across {current.teams.length} franchises.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {sorted.map((s) => (
              <button
                key={s.season}
                onClick={() => setSelectedYear(s.season)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
                  s.season === current.season
                    ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                    : 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {s.season}
              </button>
            ))}
          </div>
        </div>

        {/* Highlight KPI Cards */}
        <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="broadcast-kpi border-amber-400/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span>{current.season} Champion</span>
              <Crown className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 truncate font-display text-3xl font-extrabold text-white">
              {teamsSorted[0]?.managerName}
            </div>
            <div className="mt-1 truncate text-xs text-zinc-400">
              {teamsSorted[0]?.teamName} •{' '}
              <span className="font-mono text-amber-300">
                {teamsSorted[0]?.wins}-{teamsSorted[0]?.losses}
              </span>
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Points Leader</span>
              <Flame className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 truncate font-display text-3xl font-extrabold text-white">
              {topScorer?.managerName}
            </div>
            <div className="mt-1 font-mono text-xs text-emerald-300">
              {topScorer?.pointsFor.toFixed(1)} PF • High Wk {topScorer?.highWeekScore.toFixed(1)}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Schedule Luck Extremes</span>
              <TrendingUp className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 space-y-1 text-xs text-zinc-300">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">
                  Luckiest: <strong className="text-emerald-400">{luckiest?.managerName}</strong>
                </span>
                <span className="font-mono font-bold text-emerald-400">
                  {luckiest?.luckIndex >= 0 ? '+' : ''}
                  {luckiest?.luckIndex.toFixed(2)} W
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">
                  Unluckiest: <strong className="text-rose-400">{unluckiest?.managerName}</strong>
                </span>
                <span className="font-mono font-bold text-rose-400">
                  {unluckiest?.luckIndex >= 0 ? '+' : ''}
                  {unluckiest?.luckIndex.toFixed(2)} W
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Standings Table */}
      <div className="broadcast-card overflow-x-auto">
        <table className="min-w-full divide-y divide-white/10 text-sm">
          <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3.5 text-left">Rank</th>
              <th className="px-4 py-3.5 text-left">Franchise / Team</th>
              <th className="px-4 py-3.5 text-right">Record</th>
              <th className="px-4 py-3.5 text-right text-emerald-400">PF</th>
              <th className="px-4 py-3.5 text-right">PA</th>
              <th className="px-4 py-3.5 text-right">All-Play</th>
              <th className="px-4 py-3.5 text-right">Luck</th>
              <th className="px-4 py-3.5 text-right">SOS (Opp/Wk)</th>
              <th className="px-4 py-3.5 text-right">High / Low</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {teamsSorted.map((t, idx) => (
              <tr
                key={t.teamKey}
                className={`transition hover:bg-emerald-500/5 ${
                  idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                }`}
              >
                <td className="px-4 py-3.5">{rankBadge(t.rank, t.isChampion)}</td>
                <td className="px-4 py-3.5">
                  <div className="font-semibold text-white">{t.managerName}</div>
                  <div className="text-xs text-zinc-400">{t.teamName}</div>
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-200">
                  {t.wins}-{t.losses}
                  {t.ties > 0 ? `-${t.ties}` : ''}
                </td>
                <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-emerald-400">
                  {t.pointsFor.toFixed(1)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-300">
                  {t.pointsAgainst.toFixed(1)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-sky-300">
                  {(t.allPlayWinPct * 100).toFixed(1)}%
                  <span className="ml-1 text-xs text-zinc-500">
                    ({t.allPlayWins}-{t.allPlayLosses})
                  </span>
                </td>
                <td
                  className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                    t.luckIndex > 0.25
                      ? 'text-emerald-400'
                      : t.luckIndex < -0.25
                      ? 'text-rose-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {t.luckIndex >= 0 ? '+' : ''}
                  {t.luckIndex.toFixed(2)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-300">
                  {t.sosAvgOpponentPts.toFixed(1)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-400">
                  {t.highWeekScore.toFixed(1)} / {t.lowWeekScore.toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <ShieldAlert className="h-4 w-4" />
        <span>
          Luck Index = Actual Wins minus Expected Wins (All-Play Win % × Regular Season Games).
        </span>
      </div>
    </div>
  );
};
