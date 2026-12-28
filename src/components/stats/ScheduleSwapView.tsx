import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Shuffle, Sparkles } from 'lucide-react';
import { SeasonDocument } from '../../types/league';

interface Props {
  seasons: SeasonDocument[];
}

interface SimRecord {
  w: number;
  l: number;
  t: number;
  diffFromActual: number;
}

export const ScheduleSwapView: React.FC<Props> = ({ seasons }) => {
  const sortedSeasons = useMemo(
    () => [...seasons].sort((a, b) => b.season - a.season),
    [seasons]
  );
  const [selectedYear, setSelectedYear] = useState<number>(sortedSeasons[0]?.season || 2026);
  const current = sortedSeasons.find((s) => s.season === selectedYear) || sortedSeasons[0];

  const simulation = useMemo(() => {
    if (!current) return null;

    const teams = [...current.teams].sort((a, b) => a.rank - b.rank);
    const regMatchups = current.matchups.filter((m) => !m.isPlayoffs && !m.isConsolation);

    // Map teamId -> week -> { pts, oppId, oppPts }
    const scheduleMap = new Map<
      string,
      Map<number, { pts: number; oppId: string; oppPts: number }>
    >();
    for (const t of teams) scheduleMap.set(t.franchiseId, new Map());

    for (const m of regMatchups) {
      const fA = m.teamAFranchiseId || m.teamAKey;
      const fB = m.teamBFranchiseId || m.teamBKey;
      scheduleMap.get(fA)?.set(m.week, { pts: m.teamAPoints, oppId: fB, oppPts: m.teamBPoints });
      scheduleMap.get(fB)?.set(m.week, { pts: m.teamBPoints, oppId: fA, oppPts: m.teamAPoints });
    }

    const matrix: Record<string, Record<string, SimRecord>> = {};
    let biggestUpgrade: { team: string; sched: string; actual: string; sim: string; diff: number } | null =
      null;
    let biggestDowngrade: { team: string; sched: string; actual: string; sim: string; diff: number } | null =
      null;
    let bestPossible: { team: string; sched: string; w: number; l: number } | null = null;

    for (const teamA of teams) {
      matrix[teamA.franchiseId] = {};
      const weeksA = scheduleMap.get(teamA.franchiseId) || new Map();

      for (const schedB of teams) {
        const weeksB = scheduleMap.get(schedB.franchiseId) || new Map();
        let w = 0;
        let l = 0;
        let t = 0;

        for (const [week, gameA] of weeksA.entries()) {
          const gameB = weeksB.get(week);
          if (!gameB) continue;
          // If schedB played teamA that week, teamA faces schedB's actual score
          const oppScore = gameB.oppId === teamA.franchiseId ? gameB.pts : gameB.oppPts;
          if (gameA.pts > oppScore) w += 1;
          else if (gameA.pts < oppScore) l += 1;
          else t += 1;
        }

        const diff = w - teamA.wins;
        matrix[teamA.franchiseId][schedB.franchiseId] = { w, l, t, diffFromActual: diff };

        if (teamA.franchiseId !== schedB.franchiseId) {
          if (!biggestUpgrade || diff > biggestUpgrade.diff) {
            biggestUpgrade = {
              team: teamA.managerName,
              sched: schedB.managerName,
              actual: `${teamA.wins}-${teamA.losses}`,
              sim: `${w}-${l}`,
              diff,
            };
          }
          if (!biggestDowngrade || diff < biggestDowngrade.diff) {
            biggestDowngrade = {
              team: teamA.managerName,
              sched: schedB.managerName,
              actual: `${teamA.wins}-${teamA.losses}`,
              sim: `${w}-${l}`,
              diff,
            };
          }
        }
        if (!bestPossible || w > bestPossible.w) {
          bestPossible = {
            team: teamA.managerName,
            sched: schedB.managerName,
            w,
            l,
          };
        }
      }
    }

    return { teams, matrix, biggestUpgrade, biggestDowngrade, bestPossible };
  }, [current]);

  if (!current || !simulation) {
    return <p className="text-zinc-400">No matchup data available for schedule simulation.</p>;
  }

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
              <Shuffle className="h-3.5 w-3.5" />
              What-If Engine • {current.season}
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              {current.season} Schedule Swap Simulator
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              See what every team&apos;s regular-season record would have been if they had played
              another manager&apos;s weekly schedule. Rows = Team&apos;s scores; Columns = Schedule
              played.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {sortedSeasons.map((s) => (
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

        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          {simulation.biggestUpgrade && (
            <div className="broadcast-kpi border-emerald-500/25">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <span>Biggest Schedule Upgrade</span>
                <ArrowUpRight className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-white">
                {simulation.biggestUpgrade.team} on {simulation.biggestUpgrade.sched}&apos;s sched
              </div>
              <div className="mt-1 font-mono text-xs text-emerald-400">
                {simulation.biggestUpgrade.actual} → {simulation.biggestUpgrade.sim} (+
                {simulation.biggestUpgrade.diff} W)
              </div>
            </div>
          )}

          {simulation.biggestDowngrade && (
            <div className="broadcast-kpi border-rose-500/25">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <span>Biggest Schedule Drop</span>
                <ArrowDownRight className="h-4 w-4 text-rose-400" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-white">
                {simulation.biggestDowngrade.team} on {simulation.biggestDowngrade.sched}&apos;s
                sched
              </div>
              <div className="mt-1 font-mono text-xs text-rose-400">
                {simulation.biggestDowngrade.actual} → {simulation.biggestDowngrade.sim} (
                {simulation.biggestDowngrade.diff} W)
              </div>
            </div>
          )}

          {simulation.bestPossible && (
            <div className="broadcast-kpi border-amber-400/25">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>Best Possible Record</span>
                <Sparkles className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-white">
                {simulation.bestPossible.team} ({simulation.bestPossible.w}-
                {simulation.bestPossible.l})
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                Playing {simulation.bestPossible.sched}&apos;s schedule
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="broadcast-card overflow-x-auto">
        <table className="min-w-full divide-y divide-white/10 text-xs">
          <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="sticky left-0 z-10 bg-[#0c1017] px-4 py-3 text-left">
                Team ↓ / Sched →
              </th>
              {simulation.teams.map((col) => (
                <th key={col.franchiseId} className="whitespace-nowrap px-3 py-3 text-center">
                  {col.managerName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {simulation.teams.map((row) => (
              <tr key={row.franchiseId} className="hover:bg-white/[0.02]">
                <td className="sticky left-0 z-10 whitespace-nowrap bg-[#10151d]/95 px-4 py-2.5 font-semibold text-zinc-100 backdrop-blur">
                  {row.managerName}
                </td>
                {simulation.teams.map((col) => {
                  const rec = simulation.matrix[row.franchiseId]?.[col.franchiseId];
                  const isActual = row.franchiseId === col.franchiseId;
                  if (!rec) return <td key={col.franchiseId} className="px-3 py-2.5 text-center">—</td>;

                  const cellClass = isActual
                    ? 'bg-amber-400/15 font-bold text-amber-200 ring-1 ring-inset ring-amber-400/40'
                    : rec.diffFromActual > 0
                    ? 'bg-emerald-500/10 text-emerald-300'
                    : rec.diffFromActual < 0
                    ? 'bg-rose-500/10 text-rose-300'
                    : 'text-zinc-400';

                  return (
                    <td
                      key={col.franchiseId}
                      title={
                        isActual
                          ? `${row.managerName}'s actual ${current.season} record`
                          : `${row.managerName} playing ${col.managerName}'s schedule (${rec.diffFromActual >= 0 ? '+' : ''}${rec.diffFromActual} W)`
                      }
                      className={`whitespace-nowrap border-l border-white/[0.04] px-3 py-2.5 text-center font-mono tabular-nums ${cellClass}`}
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
