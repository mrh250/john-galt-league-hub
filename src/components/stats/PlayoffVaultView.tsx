import React, { useMemo } from 'react';
import { Crown, Medal, Shield, Trophy } from 'lucide-react';
import { SeasonDocument } from '../../types/league';

interface Props {
  seasons: SeasonDocument[];
}

export const PlayoffVaultView: React.FC<Props> = ({ seasons }) => {
  const { franchiseRows, championsByYear, dynastyLeader, bestPlayoffPct } = useMemo(() => {
    const map = new Map<
      string,
      {
        franchiseId: string;
        managerName: string;
        seasonsPlayed: number;
        playoffApps: number;
        playoffWins: number;
        playoffLosses: number;
        titles: number;
        seconds: number;
        thirds: number;
      }
    >();

    const chronological = [...seasons].sort((a, b) => a.season - b.season);

    for (const s of chronological) {
      const playoffParticipants = new Set<string>();
      for (const m of s.matchups) {
        if (m.isPlayoffs && !m.isConsolation) {
          playoffParticipants.add(m.teamAFranchiseId || m.teamAKey);
          playoffParticipants.add(m.teamBFranchiseId || m.teamBKey);
        }
      }

      for (const t of s.teams) {
        const entry = map.get(t.franchiseId) || {
          franchiseId: t.franchiseId,
          managerName: t.managerName,
          seasonsPlayed: 0,
          playoffApps: 0,
          playoffWins: 0,
          playoffLosses: 0,
          titles: 0,
          seconds: 0,
          thirds: 0,
        };
        entry.managerName = t.managerName;
        entry.seasonsPlayed += 1;
        if (t.rank === 1 || t.isChampion) entry.titles += 1;
        if (t.rank === 2) entry.seconds += 1;
        if (t.rank === 3) entry.thirds += 1;

        const madePlayoffs =
          playoffParticipants.size > 0 ? playoffParticipants.has(t.franchiseId) : t.rank <= 4;
        if (madePlayoffs) entry.playoffApps += 1;

        map.set(t.franchiseId, entry);
      }

      for (const m of s.matchups) {
        if (!m.isPlayoffs || m.isConsolation) continue;
        if (m.teamAPoints === m.teamBPoints) continue;
        const fA = m.teamAFranchiseId || m.teamAKey;
        const fB = m.teamBFranchiseId || m.teamBKey;
        const eA = map.get(fA);
        const eB = map.get(fB);
        if (m.teamAPoints > m.teamBPoints) {
          if (eA) eA.playoffWins += 1;
          if (eB) eB.playoffLosses += 1;
        } else {
          if (eB) eB.playoffWins += 1;
          if (eA) eA.playoffLosses += 1;
        }
      }
    }

    const rows = Array.from(map.values())
      .map((r) => {
        const playoffGames = r.playoffWins + r.playoffLosses;
        return {
          ...r,
          podiums: r.titles + r.seconds + r.thirds,
          playoffPct: playoffGames > 0 ? r.playoffWins / playoffGames : 0,
          playoffGames,
          appRate: r.seasonsPlayed > 0 ? r.playoffApps / r.seasonsPlayed : 0,
        };
      })
      .sort((a, b) => b.titles - a.titles || b.podiums - a.podiums || b.playoffWins - a.playoffWins);

    const timeline = [...seasons]
      .sort((a, b) => b.season - a.season)
      .map((s) => {
        const sorted = [...s.teams].sort((a, b) => a.rank - b.rank);
        return {
          season: s.season,
          first: sorted[0],
          second: sorted[1],
          third: sorted[2],
        };
      });

    const qualifiedPct = [...rows]
      .filter((r) => r.playoffGames >= 3)
      .sort((a, b) => b.playoffPct - a.playoffPct)[0];

    return {
      franchiseRows: rows,
      championsByYear: timeline,
      dynastyLeader: rows[0] || null,
      bestPlayoffPct: qualifiedPct || rows[0] || null,
    };
  }, [seasons]);

  const reigning = championsByYear[0];

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            Postseason History
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Playoff &amp; Championship Vault
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Every postseason appearance, playoff win rate, podium finish, and championship banner
            hanging in the rafters.
          </p>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          <div className="broadcast-kpi border-amber-400/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span>Reigning Champion ({reigning?.season})</span>
              <Crown className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {reigning?.first?.managerName || '—'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">{reigning?.first?.teamName || '—'}</div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Dynasty Leader</span>
              <Medal className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {dynastyLeader?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-amber-300">
              {dynastyLeader
                ? `${dynastyLeader.titles} Titles • ${dynastyLeader.podiums} Total Podiums`
                : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Best Postseason Win %</span>
              <Shield className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {bestPlayoffPct?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-sky-300">
              {bestPlayoffPct
                ? `${(bestPlayoffPct.playoffPct * 100).toFixed(1)}% (${bestPlayoffPct.playoffWins}-${bestPlayoffPct.playoffLosses})`
                : '—'}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Postseason Leaderboard */}
        <div className="broadcast-card overflow-x-auto xl:col-span-2">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              All-Time Postseason Standings
            </h3>
          </div>
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Franchise</th>
                <th className="px-4 py-3 text-center text-amber-300">Titles</th>
                <th className="px-4 py-3 text-center">2nd / 3rd</th>
                <th className="px-4 py-3 text-right">Playoff Apps</th>
                <th className="px-4 py-3 text-right">Playoff W-L</th>
                <th className="px-4 py-3 text-right">Win %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {franchiseRows.map((r, idx) => (
                <tr
                  key={r.franchiseId}
                  className={`transition hover:bg-emerald-500/5 ${
                    idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-white">{r.managerName}</td>
                  <td className="px-4 py-3 text-center font-mono text-base font-bold text-amber-300">
                    {r.titles}
                  </td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-zinc-300">
                    {r.seconds} / {r.thirds}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-zinc-200">
                    {r.playoffApps}/{r.seasonsPlayed}{' '}
                    <span className="text-zinc-500">({(r.appRate * 100).toFixed(0)}%)</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-zinc-200">
                    {r.playoffWins}-{r.playoffLosses}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                    {r.playoffGames > 0 ? `${(r.playoffPct * 100).toFixed(1)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Championship Banner Timeline */}
        <div className="broadcast-card overflow-x-auto">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Championship Banners
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {championsByYear.map((c) => (
              <div key={c.season} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="rounded bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                  {c.season}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-white">
                    {c.first?.managerName || '—'}
                  </div>
                  <div className="truncate text-[11px] text-zinc-400">
                    2nd: {c.second?.managerName || '—'} • 3rd: {c.third?.managerName || '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
