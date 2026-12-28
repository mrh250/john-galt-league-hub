import React, { useMemo, useState } from 'react';
import { Award, Flame, Skull, Swords, Zap } from 'lucide-react';
import { SeasonDocument } from '../../types/league';

interface Props {
  seasons: SeasonDocument[];
}

interface WeeklyPerformance {
  season: number;
  week: number;
  managerName: string;
  teamName: string;
  points: number;
  opponentName: string;
  opponentPoints: number;
  margin: number;
  won: boolean;
  isPlayoffs: boolean;
}

type TableTab = 'explosions' | 'blowouts' | 'nailbiters' | 'tough-losses';

export const RecordBookView: React.FC<Props> = ({ seasons }) => {
  const [tableTab, setTableTab] = useState<TableTab>('explosions');

  const records = useMemo(() => {
    const performances: WeeklyPerformance[] = [];
    const games: Array<{
      season: number;
      week: number;
      winner: string;
      loser: string;
      winnerPts: number;
      loserPts: number;
      margin: number;
      isPlayoffs: boolean;
    }> = [];

    let bestSeasonPf: { manager: string; team: string; season: number; pf: number } | null = null;
    let bestWinStreak = { manager: '—', streak: 0, season: 0 };
    let worstLossStreak = { manager: '—', streak: 0, season: 0 };

    for (const s of seasons) {
      const teamByKey = new Map(s.teams.map((t) => [t.teamKey, t]));
      const teamByFranchise = new Map(s.teams.map((t) => [t.franchiseId, t]));

      for (const t of s.teams) {
        if (!bestSeasonPf || t.pointsFor > bestSeasonPf.pf) {
          bestSeasonPf = {
            manager: t.managerName,
            team: t.teamName,
            season: s.season,
            pf: t.pointsFor,
          };
        }
      }

      // Track streaks per franchise within the season
      const resultsByFranchise = new Map<string, Array<{ week: number; result: 'W' | 'L' | 'T'; manager: string }>>();

      for (const m of s.matchups) {
        if (m.teamAPoints <= 0 && m.teamBPoints <= 0) continue;
        const tA = teamByKey.get(m.teamAKey) || teamByFranchise.get(m.teamAFranchiseId);
        const tB = teamByKey.get(m.teamBKey) || teamByFranchise.get(m.teamBFranchiseId);
        const nameA = tA?.managerName || m.teamAFranchiseId;
        const nameB = tB?.managerName || m.teamBFranchiseId;

        performances.push({
          season: s.season,
          week: m.week,
          managerName: nameA,
          teamName: tA?.teamName || nameA,
          points: m.teamAPoints,
          opponentName: nameB,
          opponentPoints: m.teamBPoints,
          margin: m.teamAPoints - m.teamBPoints,
          won: m.teamAPoints > m.teamBPoints,
          isPlayoffs: m.isPlayoffs,
        });

        performances.push({
          season: s.season,
          week: m.week,
          managerName: nameB,
          teamName: tB?.teamName || nameB,
          points: m.teamBPoints,
          opponentName: nameA,
          opponentPoints: m.teamAPoints,
          margin: m.teamBPoints - m.teamAPoints,
          won: m.teamBPoints > m.teamAPoints,
          isPlayoffs: m.isPlayoffs,
        });

        if (m.teamAPoints !== m.teamBPoints) {
          const aWon = m.teamAPoints > m.teamBPoints;
          games.push({
            season: s.season,
            week: m.week,
            winner: aWon ? nameA : nameB,
            loser: aWon ? nameB : nameA,
            winnerPts: aWon ? m.teamAPoints : m.teamBPoints,
            loserPts: aWon ? m.teamBPoints : m.teamAPoints,
            margin: Math.abs(m.teamAPoints - m.teamBPoints),
            isPlayoffs: m.isPlayoffs,
          });
        }

        if (!m.isPlayoffs && !m.isConsolation) {
          const fA = m.teamAFranchiseId || m.teamAKey;
          const fB = m.teamBFranchiseId || m.teamBKey;
          const listA = resultsByFranchise.get(fA) || [];
          listA.push({
            week: m.week,
            result: m.teamAPoints > m.teamBPoints ? 'W' : m.teamAPoints < m.teamBPoints ? 'L' : 'T',
            manager: nameA,
          });
          resultsByFranchise.set(fA, listA);

          const listB = resultsByFranchise.get(fB) || [];
          listB.push({
            week: m.week,
            result: m.teamBPoints > m.teamAPoints ? 'W' : m.teamBPoints < m.teamAPoints ? 'L' : 'T',
            manager: nameB,
          });
          resultsByFranchise.set(fB, listB);
        }
      }

      for (const [, list] of resultsByFranchise) {
        list.sort((a, b) => a.week - b.week);
        let curW = 0;
        let curL = 0;
        for (const item of list) {
          if (item.result === 'W') {
            curW += 1;
            curL = 0;
            if (curW > bestWinStreak.streak) {
              bestWinStreak = { manager: item.manager, streak: curW, season: s.season };
            }
          } else if (item.result === 'L') {
            curL += 1;
            curW = 0;
            if (curL > worstLossStreak.streak) {
              worstLossStreak = { manager: item.manager, streak: curL, season: s.season };
            }
          } else {
            curW = 0;
            curL = 0;
          }
        }
      }
    }

    const topExplosions = [...performances].sort((a, b) => b.points - a.points).slice(0, 15);
    const lowestScore = [...performances]
      .filter((p) => p.points > 0)
      .sort((a, b) => a.points - b.points)[0];
    const biggestBlowouts = [...games].sort((a, b) => b.margin - a.margin).slice(0, 15);
    const closestNailbiters = [...games]
      .filter((g) => g.margin > 0)
      .sort((a, b) => a.margin - b.margin)
      .slice(0, 15);
    const toughLosses = [...performances]
      .filter((p) => !p.won && p.margin < 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, 15);

    return {
      topExplosions,
      lowestScore,
      biggestBlowouts,
      closestNailbiters,
      toughLosses,
      bestSeasonPf,
      bestWinStreak,
      worstLossStreak,
    };
  }, [seasons]);

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <Award className="h-3.5 w-3.5" />
            All-Time Extremes • {seasons.length} Seasons
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            League Record Book
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            The highest weekly explosions, most lopsided blowouts, razor-thin finishes, and most
            heartbreaking high-scoring losses in league history.
          </p>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="broadcast-kpi border-amber-400/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span>Single-Week Record</span>
              <Flame className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {records.topExplosions[0]?.points.toFixed(1) || '—'} pts
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              {records.topExplosions[0]
                ? `${records.topExplosions[0].managerName} • ${records.topExplosions[0].season} Wk ${records.topExplosions[0].week}`
                : 'No matchup data'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Best Season PF</span>
              <Zap className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {records.bestSeasonPf?.pf.toFixed(1) || '—'}
            </div>
            <div className="mt-1 text-xs text-emerald-300">
              {records.bestSeasonPf
                ? `${records.bestSeasonPf.manager} (${records.bestSeasonPf.season})`
                : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Longest Win Streak</span>
              <Swords className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {records.bestWinStreak.streak} Games
            </div>
            <div className="mt-1 text-xs text-sky-300">
              {records.bestWinStreak.manager} ({records.bestWinStreak.season})
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Lowest Weekly Score</span>
              <Skull className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {records.lowestScore?.points.toFixed(1) || '—'} pts
            </div>
            <div className="mt-1 text-xs text-rose-300">
              {records.lowestScore
                ? `${records.lowestScore.managerName} • ${records.lowestScore.season} Wk ${records.lowestScore.week}`
                : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Category Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['explosions', 'Top Weekly Scores'],
            ['blowouts', 'Biggest Blowouts'],
            ['nailbiters', 'Closest Nail-Biters'],
            ['tough-losses', 'Highest-Scoring Losses'],
          ] as Array<[TableTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTableTab(id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${
              tableTab === id
                ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                : 'border border-white/10 bg-[#10151d]/80 text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="broadcast-card overflow-x-auto">
        {tableTab === 'explosions' || tableTab === 'tough-losses' ? (
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3.5 text-left">#</th>
                <th className="px-4 py-3.5 text-left">Manager</th>
                <th className="px-4 py-3.5 text-left">Season / Week</th>
                <th className="px-4 py-3.5 text-right text-emerald-400">Score</th>
                <th className="px-4 py-3.5 text-left">Opponent</th>
                <th className="px-4 py-3.5 text-right">Opp Score</th>
                <th className="px-4 py-3.5 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(tableTab === 'explosions' ? records.topExplosions : records.toughLosses).map(
                (p, idx) => (
                  <tr
                    key={`${p.season}-${p.week}-${p.managerName}-${idx}`}
                    className={`transition hover:bg-emerald-500/5 ${
                      idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-zinc-500">#{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{p.managerName}</div>
                      <div className="text-xs text-zinc-400">{p.teamName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                      {p.season} • Wk {p.week}
                      {p.isPlayoffs && (
                        <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          PLAYOFFS
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-base font-bold tabular-nums text-emerald-400">
                      {p.points.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">{p.opponentName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                      {p.opponentPoints.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-bold">
                      <span className={p.won ? 'text-emerald-400' : 'text-rose-400'}>
                        {p.won ? 'WIN' : 'LOSS'} ({p.margin >= 0 ? '+' : ''}
                        {p.margin.toFixed(2)})
                      </span>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        ) : (
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3.5 text-left">#</th>
                <th className="px-4 py-3.5 text-left">Season / Week</th>
                <th className="px-4 py-3.5 text-left">Winner</th>
                <th className="px-4 py-3.5 text-right">Win Pts</th>
                <th className="px-4 py-3.5 text-left">Loser</th>
                <th className="px-4 py-3.5 text-right">Loss Pts</th>
                <th className="px-4 py-3.5 text-right text-amber-300">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(tableTab === 'blowouts' ? records.biggestBlowouts : records.closestNailbiters).map(
                (g, idx) => (
                  <tr
                    key={`${g.season}-${g.week}-${g.winner}-${idx}`}
                    className={`transition hover:bg-emerald-500/5 ${
                      idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-zinc-500">#{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                      {g.season} • Wk {g.week}
                      {g.isPlayoffs && (
                        <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          PLAYOFFS
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-300">{g.winner}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-200">
                      {g.winnerPts.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-rose-300">{g.loser}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                      {g.loserPts.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-base font-bold tabular-nums text-amber-300">
                      {g.margin.toFixed(2)}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
