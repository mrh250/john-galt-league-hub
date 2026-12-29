import React, { useMemo, useState } from 'react';
import { Flame, Medal, Swords, Trophy } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries } from '../../utils/statsHelpers';
import { AnimatedNumber } from '../AnimatedNumber';

interface Props {
  seasons: SeasonDocument[];
  myFranchiseId?: string | null;
}

interface MatchRecord {
  season: number;
  week: number;
  isPlayoffs: boolean;
  ptsA: number;
  ptsB: number;
  winner: 'A' | 'B' | 'T';
  margin: number;
}

export const TaleOfTheTapeView: React.FC<Props> = ({ seasons, myFranchiseId }) => {
  const summaries = useMemo(
    () => [...buildAllTimeSummaries(seasons)].sort((a, b) => a.managerName.localeCompare(b.managerName)),
    [seasons]
  );

  const defaultA = myFranchiseId && summaries.some((s) => s.franchiseId === myFranchiseId)
    ? myFranchiseId
    : summaries[0]?.franchiseId || '';
  const defaultB = summaries.find((s) => s.franchiseId !== defaultA)?.franchiseId || '';

  const [idA, setIdA] = useState<string>(defaultA);
  const [idB, setIdB] = useState<string>(defaultB);

  const teamA = summaries.find((s) => s.franchiseId === idA) || summaries[0];
  const teamB = summaries.find((s) => s.franchiseId === idB) || summaries[1] || summaries[0];

  const matchupStats = useMemo(() => {
    if (!teamA || !teamB || teamA.franchiseId === teamB.franchiseId) return null;

    const games: MatchRecord[] = [];
    for (const s of [...seasons].sort((a, b) => a.season - b.season)) {
      for (const m of s.matchups) {
        if (m.isConsolation) continue;
        const aIsA = m.teamAFranchiseId === teamA.franchiseId && m.teamBFranchiseId === teamB.franchiseId;
        const aIsB = m.teamBFranchiseId === teamA.franchiseId && m.teamAFranchiseId === teamB.franchiseId;
        if (!aIsA && !aIsB) continue;

        const ptsA = aIsA ? m.teamAPoints : m.teamBPoints;
        const ptsB = aIsA ? m.teamBPoints : m.teamAPoints;
        if (ptsA === 0 && ptsB === 0) continue;

        const winner: 'A' | 'B' | 'T' = ptsA > ptsB ? 'A' : ptsB > ptsA ? 'B' : 'T';
        games.push({
          season: s.season,
          week: m.week,
          isPlayoffs: m.isPlayoffs,
          ptsA,
          ptsB,
          winner,
          margin: Math.abs(ptsA - ptsB),
        });
      }
    }

    games.sort((x, y) => x.season - y.season || x.week - y.week);

    let winsA = 0;
    let winsB = 0;
    let ties = 0;
    let playoffA = 0;
    let playoffB = 0;
    let totalPtsA = 0;
    let totalPtsB = 0;
    let biggestA: MatchRecord | null = null;
    let biggestB: MatchRecord | null = null;

    for (const g of games) {
      totalPtsA += g.ptsA;
      totalPtsB += g.ptsB;
      if (g.winner === 'A') {
        winsA++;
        if (g.isPlayoffs) playoffA++;
        if (!biggestA || g.margin > biggestA.margin) biggestA = g;
      } else if (g.winner === 'B') {
        winsB++;
        if (g.isPlayoffs) playoffB++;
        if (!biggestB || g.margin > biggestB.margin) biggestB = g;
      } else {
        ties++;
      }
    }

    // Current win streak
    let streakOwner: 'A' | 'B' | null = null;
    let streakLen = 0;
    for (let i = games.length - 1; i >= 0; i--) {
      const w = games[i].winner;
      if (w === 'T') break;
      if (!streakOwner) {
        streakOwner = w;
        streakLen = 1;
      } else if (w === streakOwner) {
        streakLen++;
      } else {
        break;
      }
    }

    const lastFive = [...games].reverse().slice(0, 8);

    return {
      totalGames: games.length,
      winsA,
      winsB,
      ties,
      playoffA,
      playoffB,
      totalPtsA,
      totalPtsB,
      biggestA,
      biggestB,
      streakOwner,
      streakLen,
      lastFive,
    };
  }, [seasons, teamA, teamB]);

  if (!teamA || !teamB) {
    return <p className="text-zinc-400">Not enough franchises to compare.</p>;
  }

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-sky-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
              <Swords className="h-3.5 w-3.5 text-amber-400" />
              Head-to-Head Rivalry Breakdown
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Tale of the Tape
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Pick any two managers for a side-by-side boxing card—all-time series record, playoff
              meetings, active win streak, and biggest blowouts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={teamA.franchiseId}
              onChange={(e) => setIdA(e.target.value)}
              className="rounded-xl border border-emerald-400/40 bg-[#090c10] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-emerald-400"
            >
              {summaries.map((s) => (
                <option key={s.franchiseId} value={s.franchiseId} className="bg-[#090c10]">
                  {s.managerName}
                </option>
              ))}
            </select>
            <span className="font-display text-lg font-extrabold uppercase text-amber-400">VS</span>
            <select
              value={teamB.franchiseId}
              onChange={(e) => setIdB(e.target.value)}
              className="rounded-xl border border-sky-400/40 bg-[#090c10] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-sky-400"
            >
              {summaries.map((s) => (
                <option key={s.franchiseId} value={s.franchiseId} className="bg-[#090c10]">
                  {s.managerName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {teamA.franchiseId === teamB.franchiseId ? (
        <div className="broadcast-card p-8 text-center text-sm text-zinc-400">
          Pick two different managers above to compare their head-to-head rivalry.
        </div>
      ) : matchupStats ? (
        <>
          {/* Boxing Card Banner */}
          <div
            key={`${teamA.franchiseId}-${teamB.franchiseId}`}
            className="grid gap-4 md:grid-cols-3"
          >
            <div className="animate-slam-left broadcast-card broadcast-card-lift border-emerald-500/30 p-5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Corner A
              </div>
              <div className="mt-1 font-display text-3xl font-extrabold uppercase text-white">
                {teamA.managerName}
              </div>
              <div className="text-xs text-zinc-400">{teamA.latestTeamName}</div>
              <div className="mt-4 flex justify-center gap-4 font-mono text-xs text-zinc-300">
                <span>FPM {teamA.fpm.toFixed(2)}</span>
                <span>•</span>
                <span>{teamA.championships} Titles</span>
              </div>
            </div>

            <div className="animate-slam-center broadcast-card flex flex-col items-center justify-center border-amber-400/35 bg-gradient-to-b from-amber-500/10 to-[#0d121a]/90 p-5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                All-Time Series ({matchupStats.totalGames} Games)
              </div>
              <div className="mt-2 font-mono text-4xl font-extrabold tracking-tight text-white">
                <AnimatedNumber value={matchupStats.winsA} className="text-emerald-400" />
                <span className="mx-2 text-zinc-600">-</span>
                <AnimatedNumber value={matchupStats.winsB} className="text-sky-400" />
                {matchupStats.ties > 0 && (
                  <span className="ml-2 text-lg text-zinc-400">({matchupStats.ties}T)</span>
                )}
              </div>
              {matchupStats.winsA + matchupStats.winsB > 0 && (
                <div className="mt-3 h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-zinc-800/90 ring-1 ring-white/10">
                  <div className="flex h-full w-full">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-700 ease-out"
                      style={{
                        width: `${Math.round(
                          (matchupStats.winsA / (matchupStats.winsA + matchupStats.winsB)) * 100
                        )}%`,
                      }}
                    />
                    <div className="h-full flex-1 bg-gradient-to-r from-sky-500 to-sky-400 transition-all duration-700 ease-out" />
                  </div>
                </div>
              )}
              {matchupStats.streakOwner && (
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/5 px-3 py-1 text-[11px] font-semibold text-amber-300">
                  <Flame className="h-3.5 w-3.5" />
                  {matchupStats.streakOwner === 'A' ? teamA.managerName : teamB.managerName} won{' '}
                  {matchupStats.streakLen} straight
                </div>
              )}
            </div>

            <div className="animate-slam-right broadcast-card broadcast-card-lift border-sky-500/30 p-5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-widest text-sky-400">
                Corner B
              </div>
              <div className="mt-1 font-display text-3xl font-extrabold uppercase text-white">
                {teamB.managerName}
              </div>
              <div className="text-xs text-zinc-400">{teamB.latestTeamName}</div>
              <div className="mt-4 flex justify-center gap-4 font-mono text-xs text-zinc-300">
                <span>FPM {teamB.fpm.toFixed(2)}</span>
                <span>•</span>
                <span>{teamB.championships} Titles</span>
              </div>
            </div>
          </div>

          {/* KPI Stat Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="broadcast-kpi">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <Trophy className="h-3.5 w-3.5 text-amber-400" /> Playoff Meetings
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                <AnimatedNumber value={matchupStats.playoffA} /> - <AnimatedNumber value={matchupStats.playoffB} />
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {teamA.managerName} vs {teamB.managerName}
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <Medal className="h-3.5 w-3.5 text-emerald-400" /> Avg Points / Game
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                {matchupStats.totalGames > 0
                  ? `${(matchupStats.totalPtsA / matchupStats.totalGames).toFixed(1)} vs ${(matchupStats.totalPtsB / matchupStats.totalGames).toFixed(1)}`
                  : '—'}
              </div>
              <div className="mt-1 text-xs text-zinc-500">Head-to-head scoring average</div>
            </div>

            <div className="broadcast-kpi">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {teamA.managerName}&apos;s Biggest Blowout
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                {matchupStats.biggestA ? <AnimatedNumber value={matchupStats.biggestA.margin} decimals={1} prefix="+" /> : '—'}
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {matchupStats.biggestA
                  ? `${matchupStats.biggestA.season} Wk ${matchupStats.biggestA.week} (${matchupStats.biggestA.ptsA.toFixed(1)}–${matchupStats.biggestA.ptsB.toFixed(1)})`
                  : 'No wins yet'}
              </div>
            </div>

            <div className="broadcast-kpi">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                {teamB.managerName}&apos;s Biggest Blowout
              </div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-white">
                {matchupStats.biggestB ? <AnimatedNumber value={matchupStats.biggestB.margin} decimals={1} prefix="+" /> : '—'}
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {matchupStats.biggestB
                  ? `${matchupStats.biggestB.season} Wk ${matchupStats.biggestB.week} (${matchupStats.biggestB.ptsB.toFixed(1)}–${matchupStats.biggestB.ptsA.toFixed(1)})`
                  : 'No wins yet'}
              </div>
            </div>
          </div>

          {/* Recent Meetings Log */}
          <div className="broadcast-card overflow-hidden">
            <div className="border-b border-white/10 px-4 py-3">
              <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                Most Recent Meetings
              </h3>
            </div>
            {matchupStats.lastFive.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500">
                No recorded matchups between these two franchises.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 bg-[#111824] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-2.5">Season / Week</th>
                      <th className="px-4 py-2.5 text-right">{teamA.managerName}</th>
                      <th className="px-4 py-2.5 text-right">{teamB.managerName}</th>
                      <th className="px-4 py-2.5">Winner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {matchupStats.lastFive.map((g, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5 font-mono text-xs text-zinc-300">
                          {g.season} • Wk {g.week}
                          {g.isPlayoffs && (
                            <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                              Playoffs
                            </span>
                          )}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-bold ${
                            g.winner === 'A' ? 'text-emerald-400' : 'text-zinc-400'
                          }`}
                        >
                          {g.ptsA.toFixed(1)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono font-bold ${
                            g.winner === 'B' ? 'text-sky-400' : 'text-zinc-400'
                          }`}
                        >
                          {g.ptsB.toFixed(1)}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-semibold text-white">
                          {g.winner === 'A'
                            ? teamA.managerName
                            : g.winner === 'B'
                              ? teamB.managerName
                              : 'Tie'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
