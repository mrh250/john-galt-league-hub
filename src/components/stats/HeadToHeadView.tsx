import React, { useMemo } from 'react';
import { Flame, Shield, Swords } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries, buildHeadToHeadMatrix } from '../../utils/statsHelpers';

interface Props {
  seasons: SeasonDocument[];
}

export const HeadToHeadView: React.FC<Props> = ({ seasons }) => {
  const summaries = useMemo(
    () => [...buildAllTimeSummaries(seasons)].sort((a, b) => b.fpm - a.fpm),
    [seasons]
  );
  const h2h = useMemo(() => buildHeadToHeadMatrix(seasons), [seasons]);

  const highlights = useMemo(() => {
    if (summaries.length < 2) return null;
    let mostDominant: { winner: string; loser: string; w: number; l: number; diff: number } | null =
      null;
    let mostPlayed: { a: string; b: string; w: number; l: number; games: number } | null = null;
    let bestWinningRate: { manager: string; pct: number; record: string } | null = null;

    for (const row of summaries) {
      let totalW = 0;
      let totalL = 0;
      let totalT = 0;
      for (const col of summaries) {
        if (row.franchiseId === col.franchiseId) continue;
        const rec = h2h[row.franchiseId]?.[col.franchiseId] || { w: 0, l: 0, t: 0 };
        totalW += rec.w;
        totalL += rec.l;
        totalT += rec.t;

        const diff = rec.w - rec.l;
        if (!mostDominant || diff > mostDominant.diff) {
          mostDominant = {
            winner: row.managerName,
            loser: col.managerName,
            w: rec.w,
            l: rec.l,
            diff,
          };
        }
        const games = rec.w + rec.l + rec.t;
        if (
          row.franchiseId < col.franchiseId &&
          (!mostPlayed || games > mostPlayed.games)
        ) {
          mostPlayed = {
            a: row.managerName,
            b: col.managerName,
            w: rec.w,
            l: rec.l,
            games,
          };
        }
      }
      const games = totalW + totalL + totalT;
      if (games > 0) {
        const pct = (totalW + 0.5 * totalT) / games;
        if (!bestWinningRate || pct > bestWinningRate.pct) {
          bestWinningRate = {
            manager: row.managerName,
            pct,
            record: `${totalW}-${totalL}${totalT > 0 ? `-${totalT}` : ''}`,
          };
        }
      }
    }

    return { mostDominant, mostPlayed, bestWinningRate };
  }, [summaries, h2h]);

  return (
    <div className="space-y-6">
      {/* Magazine Showcase Hero */}
      <section className="broadcast-hero">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
            <Swords className="h-3.5 w-3.5" />
            All-Time Matchup Ledger
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Head-to-Head Rivalry Matrix
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Every regular-season matchup between franchises. Read across each row to see that
            manager&apos;s career record against each column opponent.
          </p>
        </div>

        {highlights && (
          <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
            {highlights.mostDominant && (
              <div className="broadcast-kpi border-emerald-500/25">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <span>Most One-Sided Rivalry</span>
                  <Flame className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-2xl font-extrabold text-white">
                  {highlights.mostDominant.winner} over {highlights.mostDominant.loser}
                </div>
                <div className="mt-1 font-mono text-xs text-emerald-400">
                  {highlights.mostDominant.w}-{highlights.mostDominant.l} (+
                  {highlights.mostDominant.diff} net wins)
                </div>
              </div>
            )}

            {highlights.mostPlayed && (
              <div className="broadcast-kpi">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <span>Most-Played Matchup</span>
                  <Swords className="h-4 w-4 text-sky-400" />
                </div>
                <div className="mt-2 font-display text-2xl font-extrabold text-white">
                  {highlights.mostPlayed.a} vs {highlights.mostPlayed.b}
                </div>
                <div className="mt-1 font-mono text-xs text-zinc-300">
                  {highlights.mostPlayed.games} meetings ({highlights.mostPlayed.w}-
                  {highlights.mostPlayed.l})
                </div>
              </div>
            )}

            {highlights.bestWinningRate && (
              <div className="broadcast-kpi">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <span>Top H2H Win Rate</span>
                  <Shield className="h-4 w-4 text-amber-400" />
                </div>
                <div className="mt-2 font-display text-2xl font-extrabold text-white">
                  {highlights.bestWinningRate.manager}
                </div>
                <div className="mt-1 font-mono text-xs text-amber-300">
                  {(highlights.bestWinningRate.pct * 100).toFixed(1)}% (
                  {highlights.bestWinningRate.record})
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Rivalry Matrix Table */}
      <div className="broadcast-card overflow-x-auto">
        <table className="min-w-full divide-y divide-white/10 text-xs">
          <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="sticky left-0 z-10 bg-[#0c1017] px-4 py-3 text-left">Manager</th>
              {summaries.map((col) => (
                <th key={col.franchiseId} className="whitespace-nowrap px-3 py-3 text-center">
                  {col.managerName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {summaries.map((row) => (
              <tr key={row.franchiseId} className="hover:bg-white/[0.02]">
                <td className="sticky left-0 z-10 whitespace-nowrap bg-[#10151d]/95 px-4 py-2.5 font-semibold text-zinc-100 backdrop-blur">
                  {row.managerName}
                </td>
                {summaries.map((col) => {
                  if (row.franchiseId === col.franchiseId) {
                    return (
                      <td
                        key={col.franchiseId}
                        className="bg-[#090c10]/80 px-3 py-2.5 text-center text-zinc-700"
                      >
                        —
                      </td>
                    );
                  }
                  const rec = h2h[row.franchiseId]?.[col.franchiseId] || { w: 0, l: 0, t: 0 };
                  const cellTone =
                    rec.w > rec.l
                      ? 'bg-emerald-500/10 font-semibold text-emerald-300'
                      : rec.l > rec.w
                      ? 'bg-rose-500/10 text-rose-300'
                      : 'text-zinc-400';
                  return (
                    <td
                      key={col.franchiseId}
                      className={`whitespace-nowrap border-l border-white/[0.04] px-3 py-2.5 text-center font-mono tabular-nums ${cellTone}`}
                    >
                      {rec.w}-{rec.l}
                      {rec.t > 0 ? `-${rec.t}` : ''}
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
