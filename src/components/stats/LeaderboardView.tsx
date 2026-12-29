import React, { useMemo, useState } from 'react';
import { Award, Crown, Flame, TrendingUp, Trophy } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries } from '../../utils/statsHelpers';
import { AnimatedNumber } from '../AnimatedNumber';

interface Props {
  seasons: SeasonDocument[];
}

type SortKey = 'fpm' | 'championships' | 'winPct' | 'allPlayWinPct' | 'totalPointsFor';

export const LeaderboardView: React.FC<Props> = ({ seasons }) => {
  const [sortBy, setSortBy] = useState<SortKey>('fpm');
  const summariesRaw = useMemo(() => buildAllTimeSummaries(seasons), [seasons]);
  const yearsCount = seasons.length;

  const summaries = useMemo(() => {
    return [...summariesRaw].sort((a, b) => b[sortBy] - a[sortBy] || b.fpm - a.fpm);
  }, [summariesRaw, sortBy]);

  const maxFpm = useMemo(() => Math.max(1, ...summariesRaw.map((s) => s.fpm)), [summariesRaw]);
  const maxWinPct = useMemo(() => Math.max(0.01, ...summariesRaw.map((s) => s.winPct)), [summariesRaw]);

  const highlights = useMemo(() => {
    if (summariesRaw.length === 0) return null;
    const fpmLeader = [...summariesRaw].sort((a, b) => b.fpm - a.fpm)[0];
    const maxTitles = Math.max(...summariesRaw.map((s) => s.championships));
    const titleLeaders = summariesRaw
      .filter((s) => s.championships === maxTitles)
      .map((s) => s.managerName);
    const allPlayLeader = [...summariesRaw].sort((a, b) => b.allPlayWinPct - a.allPlayWinPct)[0];
    const pfLeader = [...summariesRaw].sort((a, b) => b.totalPointsFor - a.totalPointsFor)[0];
    return { fpmLeader, maxTitles, titleLeaders, allPlayLeader, pfLeader };
  }, [summariesRaw]);

  const rankBadge = (idx: number) => {
    if (idx === 0) {
      return (
        <span className="champ-aura-pulse inline-flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/60 bg-amber-400/25 font-mono text-xs font-bold text-amber-200">
          1
        </span>
      );
    }
    if (idx === 1) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-300/40 bg-zinc-300/15 font-mono text-xs font-bold text-zinc-200">
          2
        </span>
      );
    }
    if (idx === 2) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-orange-500/40 bg-orange-500/15 font-mono text-xs font-bold text-orange-300">
          3
        </span>
      );
    }
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center font-mono text-xs text-zinc-500">
        {idx + 1}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Magazine Showcase Hero */}
      <section className="broadcast-hero">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              All-Time Record Book • {yearsCount} Seasons
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Franchise Leaderboard
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Career franchise rankings weighted by{' '}
              <span className="font-semibold text-emerald-300">Finish Points Metric (FPM)</span>,
              podium finishes, scoring volume, and schedule-adjusted All-Play dominance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#090c10]/80 p-1.5 text-xs">
            <span className="px-2 font-semibold uppercase tracking-wider text-zinc-500">Sort</span>
            {(
              [
                ['fpm', 'FPM'],
                ['championships', 'Titles'],
                ['winPct', 'Win %'],
                ['allPlayWinPct', 'All-Play %'],
                ['totalPointsFor', 'Total PF'],
              ] as Array<[SortKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSortBy(key)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  sortBy === key
                    ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                    : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Highlight KPI Cards */}
        {highlights && (
          <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="broadcast-kpi champ-gold-shimmer border-amber-400/35">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>All-Time FPM Leader</span>
                <Crown className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {highlights.fpmLeader.managerName}
              </div>
              <div className="mt-1 font-mono text-xs text-zinc-400">
                <span className="font-bold text-emerald-400">
                  <AnimatedNumber value={highlights.fpmLeader.fpm} decimals={2} suffix=" FPM" />
                </span>{' '}
                • Avg #{highlights.fpmLeader.avgFinish.toFixed(2)}
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <span>Most Championships</span>
                <Award className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 truncate font-display text-3xl font-extrabold text-white">
                {highlights.titleLeaders.join(', ')}
              </div>
              <div className="mt-1 font-mono text-xs text-amber-300">
                {highlights.maxTitles} {highlights.maxTitles === 1 ? 'Title' : 'Titles'}
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <span>All-Play Dominance</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {highlights.allPlayLeader.managerName}
              </div>
              <div className="mt-1 font-mono text-xs text-sky-300">
                {(highlights.allPlayLeader.allPlayWinPct * 100).toFixed(1)}% All-Play Win Rate
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <span>All-Time Scoring King</span>
                <Flame className="h-4 w-4 text-orange-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {highlights.pfLeader.managerName}
              </div>
              <div className="mt-1 font-mono text-xs text-zinc-300">
                {highlights.pfLeader.totalPointsFor.toLocaleString(undefined, {
                  maximumFractionDigits: 1,
                })}{' '}
                Total PF
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Main Leaderboard Table */}
      <div className="broadcast-card overflow-x-auto">
        <table className="min-w-full divide-y divide-white/10 text-sm">
          <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3.5 text-left">Franchise</th>
              <th
                className="cursor-help px-4 py-3.5 text-right text-emerald-400"
                title="Finish Points Metric: average finish points per season (1st = N pts, last = 1 pt)"
              >
                FPM
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Average final league standing across all seasons played (lower is better)"
              >
                Avg Finish
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Career podium finishes: 1st / 2nd / 3rd place"
              >
                1st / 2nd / 3rd
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Cumulative regular-season Wins, Losses, and Ties"
              >
                All-Time W-L
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Regular-season winning percentage"
              >
                Win %
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Win rate if you played every other team every week"
              >
                All-Play %
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Cumulative regular-season Points For"
              >
                Total PF
              </th>
              <th
                className="cursor-help px-4 py-3.5 text-right"
                title="Actual Wins minus Expected All-Play Wins"
              >
                Net Luck
              </th>
            </tr>
          </thead>
          <tbody key={sortBy} className="divide-y divide-white/5">
            {summaries.map((f, idx) => (
              <tr
                key={f.franchiseId}
                style={{ '--stagger-index': idx } as React.CSSProperties}
                className={`animate-card-stagger transition hover:bg-emerald-500/10 ${
                  idx === 0
                    ? 'bg-amber-400/[0.05]'
                    : idx % 2 === 1
                      ? 'bg-white/[0.015]'
                      : ''
                }`}
              >
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    {rankBadge(idx)}
                    <div>
                      <div className="font-semibold text-white">{f.managerName}</div>
                      <div className="text-xs text-zinc-400">
                        {f.latestTeamName} • {f.seasonsPlayed} yrs
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                  <div className="flex flex-col items-end gap-1">
                    <span className="inline-flex rounded-md bg-emerald-500/10 px-2 py-0.5 text-base font-bold text-emerald-400 ring-1 ring-emerald-500/20">
                      {f.fpm.toFixed(2)}
                    </span>
                    <div className="h-1 w-20 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        style={
                          {
                            width: `${Math.max(8, Math.round((f.fpm / maxFpm) * 100))}%`,
                            '--stagger-index': idx,
                          } as React.CSSProperties
                        }
                        className="animate-rank-bar h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400"
                      />
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-200">
                  {f.avgFinish.toFixed(2)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                  <span className="font-bold text-amber-300">{f.podiums.first}</span>
                  <span className="text-zinc-600"> / </span>
                  <span className="text-zinc-200">{f.podiums.second}</span>
                  <span className="text-zinc-600"> / </span>
                  <span className="text-orange-300">{f.podiums.third}</span>
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-200">
                  {f.totalWins}-{f.totalLosses}
                  {f.totalTies > 0 ? `-${f.totalTies}` : ''}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-200">
                  <div className="flex flex-col items-end gap-1">
                    <span>{(f.winPct * 100).toFixed(1)}%</span>
                    <div className="h-1 w-16 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        style={
                          {
                            width: `${Math.max(8, Math.round((f.winPct / maxWinPct) * 100))}%`,
                            '--stagger-index': idx,
                          } as React.CSSProperties
                        }
                        className="animate-rank-bar h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
                      />
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-sky-300">
                  {(f.allPlayWinPct * 100).toFixed(1)}%
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-zinc-200">
                  {f.totalPointsFor.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </td>
                <td
                  className={`px-4 py-3.5 text-right font-mono tabular-nums ${
                    f.cumulativeLuck > 0
                      ? 'text-emerald-400'
                      : f.cumulativeLuck < 0
                      ? 'text-rose-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {f.cumulativeLuck >= 0 ? '+' : ''}
                  {f.cumulativeLuck.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-zinc-500">
        Franchise handoffs are merged via{' '}
        <code className="text-zinc-400">public/data/franchise-lineage.json</code>.
      </p>
    </div>
  );
};
