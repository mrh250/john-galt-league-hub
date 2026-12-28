import React, { useMemo } from 'react';
import { CalendarRange, Crown, Medal, Trophy } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries } from '../../utils/statsHelpers';

interface Props {
  seasons: SeasonDocument[];
}

export const FinishMatrixView: React.FC<Props> = ({ seasons }) => {
  const summaries = useMemo(
    () => [...buildAllTimeSummaries(seasons)].sort((a, b) => b.fpm - a.fpm),
    [seasons]
  );

  const years = useMemo(
    () => [...seasons].map((s) => s.season).sort((a, b) => a - b),
    [seasons]
  );

  const highlights = useMemo(() => {
    if (summaries.length === 0 || years.length === 0) return null;
    const latestYear = years[years.length - 1];
    const reigningChamp = summaries.find((f) => f.finishBySeason[latestYear]?.rank === 1);
    const mostPodiums = [...summaries].sort(
      (a, b) =>
        b.podiums.first +
        b.podiums.second +
        b.podiums.third -
        (a.podiums.first + a.podiums.second + a.podiums.third)
    )[0];
    const podiumTotal =
      mostPodiums.podiums.first + mostPodiums.podiums.second + mostPodiums.podiums.third;
    return {
      latestYear,
      reigningChamp,
      mostPodiums,
      podiumTotal,
      span: years.length > 1 ? `${years[0]}–${latestYear}` : `${latestYear}`,
    };
  }, [summaries, years]);

  const finishBadgeClass = (rank: number, numTeams: number) => {
    if (rank === 1) {
      return 'bg-amber-400/20 text-amber-300 border border-amber-400/50 font-bold shadow-sm shadow-amber-500/20';
    }
    if (rank === 2) {
      return 'bg-zinc-200/15 text-zinc-100 border border-zinc-300/40 font-bold';
    }
    if (rank === 3) {
      return 'bg-orange-500/20 text-orange-300 border border-orange-500/40 font-bold';
    }
    if (rank === numTeams) {
      return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
    }
    return 'bg-white/[0.03] text-zinc-300 border border-white/5';
  };

  return (
    <div className="space-y-6">
      {/* Magazine Showcase Hero */}
      <section className="broadcast-hero">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <CalendarRange className="h-3.5 w-3.5" />
              Season-by-Season History
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Year-by-Year Finish Matrix
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Every franchise&apos;s final standing from {years[0]} through{' '}
              {years[years.length - 1]}, ordered by all-time FPM.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#090c10]/80 px-3 py-2 text-xs font-semibold">
            <span className="rounded border border-amber-400/50 bg-amber-400/20 px-2 py-0.5 text-amber-300">
              1st
            </span>
            <span className="rounded border border-zinc-300/40 bg-zinc-200/15 px-2 py-0.5 text-zinc-100">
              2nd
            </span>
            <span className="rounded border border-orange-500/40 bg-orange-500/20 px-2 py-0.5 text-orange-300">
              3rd
            </span>
            <span className="rounded border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-rose-300">
              Last
            </span>
          </div>
        </div>

        {highlights && (
          <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
            <div className="broadcast-kpi border-amber-400/25">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>Reigning Champion ({highlights.latestYear})</span>
                <Crown className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {highlights.reigningChamp?.managerName || '—'}
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                {highlights.reigningChamp?.latestTeamName || 'Season in progress'}
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <span>Most Podium Finishes</span>
                <Medal className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {highlights.mostPodiums.managerName}
              </div>
              <div className="mt-1 font-mono text-xs text-emerald-300">
                {highlights.podiumTotal} Top-3 Finishes ({highlights.mostPodiums.podiums.first}-
                {highlights.mostPodiums.podiums.second}-{highlights.mostPodiums.podiums.third})
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <span>League Era Tracked</span>
                <Trophy className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {highlights.span}
              </div>
              <div className="mt-1 font-mono text-xs text-zinc-400">
                {years.length} Completed Seasons • {summaries.length} Franchises
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Matrix Table */}
      <div className="broadcast-card overflow-x-auto">
        <table className="min-w-full divide-y divide-white/10 text-xs">
          <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="sticky left-0 z-10 bg-[#0c1017] px-4 py-3 text-left">Manager</th>
              <th className="px-3 py-3 text-right text-emerald-400">FPM</th>
              <th className="px-3 py-3 text-right">Avg</th>
              {years.map((y) => (
                <th key={y} className="px-2 py-3 text-center font-mono">
                  {y}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {summaries.map((f, idx) => (
              <tr
                key={f.franchiseId}
                className={`transition hover:bg-emerald-500/5 ${
                  idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                }`}
              >
                <td className="sticky left-0 z-10 whitespace-nowrap bg-[#10151d]/95 px-4 py-2.5 font-semibold text-zinc-100 backdrop-blur">
                  {f.managerName}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-400">
                  {f.fpm.toFixed(2)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-zinc-400">
                  {f.avgFinish.toFixed(2)}
                </td>
                {years.map((y) => {
                  const entry = f.finishBySeason[y];
                  if (!entry) {
                    return (
                      <td key={y} className="px-2 py-2.5 text-center text-zinc-700">
                        —
                      </td>
                    );
                  }
                  return (
                    <td key={y} className="px-1.5 py-2 text-center font-mono tabular-nums">
                      <span
                        className={`inline-flex h-7 w-8 items-center justify-center rounded-md ${finishBadgeClass(
                          entry.rank,
                          entry.numTeams
                        )}`}
                      >
                        {entry.rank}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
