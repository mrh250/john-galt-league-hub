import React, { useEffect, useMemo, useState } from 'react';
import { Award, Crown, Flame, KeyRound, Skull, Swords, Trophy, UserCheck } from 'lucide-react';
import { DraftPick, SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries, buildHeadToHeadMatrix } from '../../utils/statsHelpers';

interface Props {
  seasons: SeasonDocument[];
  myFranchiseId?: string | null;
}

function playerIdentity(pick: DraftPick): string {
  if (pick.playerId) return `id:${pick.playerId}`;
  return `name:${String(pick.playerName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')}`;
}

export const FranchiseSpotlightView: React.FC<Props> = ({ seasons, myFranchiseId }) => {
  const summaries = useMemo(
    () => [...buildAllTimeSummaries(seasons)].sort((a, b) => b.fpm - a.fpm),
    [seasons]
  );
  const h2h = useMemo(() => buildHeadToHeadMatrix(seasons), [seasons]);

  const [selectedId, setSelectedId] = useState<string>(myFranchiseId || summaries[0]?.franchiseId || '');

  useEffect(() => {
    if (myFranchiseId) {
      setSelectedId(myFranchiseId);
    }
  }, [myFranchiseId]);
  const active = summaries.find((s) => s.franchiseId === selectedId) || summaries[0];

  const profile = useMemo(() => {
    if (!active) return null;

    // Season-by-season log
    const seasonRows = [...seasons]
      .sort((a, b) => b.season - a.season)
      .map((s) => {
        const team = s.teams.find((t) => t.franchiseId === active.franchiseId);
        return team ? { season: s.season, numTeams: s.numTeams || s.teams.length, team } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Best & worst H2H opponent
    let favoriteOpp: { name: string; w: number; l: number; diff: number } | null = null;
    let nemesisOpp: { name: string; w: number; l: number; diff: number } | null = null;

    for (const opp of summaries) {
      if (opp.franchiseId === active.franchiseId) continue;
      const rec = h2h[active.franchiseId]?.[opp.franchiseId] || { w: 0, l: 0, t: 0 };
      if (rec.w + rec.l + rec.t === 0) continue;
      const diff = rec.w - rec.l;
      if (!favoriteOpp || diff > favoriteOpp.diff) {
        favoriteOpp = { name: opp.managerName, w: rec.w, l: rec.l, diff };
      }
      if (!nemesisOpp || diff < nemesisOpp.diff) {
        nemesisOpp = { name: opp.managerName, w: rec.w, l: rec.l, diff };
      }
    }

    // Rookie keeper history for this franchise
    const chronological = [...seasons].sort((a, b) => a.season - b.season);
    const origins = new Map<
      string,
      { playerName: string; position: string; originSeason: number; round: number; keptYears: number[] }
    >();

    for (const s of chronological) {
      for (const p of s.draftPicks) {
        if ((p.franchiseId || p.teamKey) !== active.franchiseId) continue;
        const pid = playerIdentity(p);
        const existing = origins.get(pid);
        if (existing && existing.originSeason < s.season && existing.round === p.round) {
          existing.keptYears.push(s.season);
        } else if (p.isRookie && !existing) {
          origins.set(pid, {
            playerName: p.playerName,
            position: p.position || '—',
            originSeason: s.season,
            round: p.round,
            keptYears: [],
          });
        }
      }
    }

    const keeperTree = Array.from(origins.values())
      .filter((k) => k.keptYears.length > 0)
      .sort((a, b) => b.keptYears.length - a.keptYears.length || a.originSeason - b.originSeason);

    return { seasonRows, favoriteOpp, nemesisOpp, keeperTree };
  }, [active, seasons, summaries, h2h]);

  if (!active || !profile) {
    return <p className="text-zinc-400">No franchise data available.</p>;
  }

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <UserCheck className="h-3.5 w-3.5 text-amber-400" />
              Franchise Dossier • {active.seasonsPlayed} Seasons
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              {active.managerName}
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Latest Squad: <span className="font-semibold text-zinc-200">{active.latestTeamName}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {summaries.map((s) => (
              <button
                key={s.franchiseId}
                onClick={() => setSelectedId(s.franchiseId)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  s.franchiseId === active.franchiseId
                    ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                    : 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {s.managerName}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="broadcast-kpi border-emerald-500/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>Career FPM</span>
              <Crown className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {active.fpm.toFixed(2)}
            </div>
            <div className="mt-1 font-mono text-xs text-zinc-400">
              Avg Finish #{active.avgFinish.toFixed(2)} • Best #{active.bestFinish}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Trophy Case</span>
              <Trophy className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {active.championships} {active.championships === 1 ? 'Title' : 'Titles'}
            </div>
            <div className="mt-1 font-mono text-xs text-amber-300">
              Podiums: {active.podiums.first}G / {active.podiums.second}S / {active.podiums.third}B
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Career Record</span>
              <Award className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {active.totalWins}-{active.totalLosses}
              {active.totalTies > 0 ? `-${active.totalTies}` : ''}
            </div>
            <div className="mt-1 font-mono text-xs text-sky-300">
              {(active.winPct * 100).toFixed(1)}% Win • {(active.allPlayWinPct * 100).toFixed(1)}%
              All-Play
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Total Scoring &amp; Luck</span>
              <Flame className="h-4 w-4 text-orange-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {active.totalPointsFor.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            </div>
            <div
              className={`mt-1 font-mono text-xs ${
                active.cumulativeLuck >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              Net Luck: {active.cumulativeLuck >= 0 ? '+' : ''}
              {active.cumulativeLuck.toFixed(2)} W
            </div>
          </div>
        </div>
      </section>

      {/* Rivalry Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="broadcast-card flex items-center justify-between p-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <Swords className="h-3.5 w-3.5" /> Favorite Opponent
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-white">
              {profile.favoriteOpp?.name || '—'}
            </div>
          </div>
          {profile.favoriteOpp && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 font-mono text-sm font-bold text-emerald-300">
              {profile.favoriteOpp.w}-{profile.favoriteOpp.l}
            </div>
          )}
        </div>

        <div className="broadcast-card flex items-center justify-between p-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-400">
              <Skull className="h-3.5 w-3.5" /> Biggest Nemesis
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-white">
              {profile.nemesisOpp?.name || '—'}
            </div>
          </div>
          {profile.nemesisOpp && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-1.5 font-mono text-sm font-bold text-rose-300">
              {profile.nemesisOpp.w}-{profile.nemesisOpp.l}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Season-by-Season Log */}
        <div className="broadcast-card overflow-x-auto xl:col-span-2">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Season-by-Season History
            </h3>
          </div>
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Year</th>
                <th className="px-4 py-3 text-left">Team Name</th>
                <th className="px-4 py-3 text-center">Finish</th>
                <th className="px-4 py-3 text-right">Record</th>
                <th className="px-4 py-3 text-right">PF</th>
                <th className="px-4 py-3 text-right">All-Play</th>
                <th className="px-4 py-3 text-right">Luck</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {profile.seasonRows.map(({ season, numTeams, team }) => (
                <tr key={season} className="hover:bg-emerald-500/5">
                  <td className="px-4 py-2.5 font-mono font-bold text-zinc-300">{season}</td>
                  <td className="px-4 py-2.5 font-semibold text-white">{team.teamName}</td>
                  <td className="px-4 py-2.5 text-center font-mono text-xs">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 font-bold ${
                        team.rank === 1
                          ? 'bg-amber-400/20 text-amber-300'
                          : team.rank === 2
                          ? 'bg-zinc-300/20 text-zinc-200'
                          : team.rank === 3
                          ? 'bg-orange-500/20 text-orange-300'
                          : team.rank === numTeams
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'text-zinc-300'
                      }`}
                    >
                      #{team.rank}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-zinc-200">
                    {team.wins}-{team.losses}
                    {team.ties > 0 ? `-${team.ties}` : ''}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-emerald-400">
                    {team.pointsFor.toFixed(1)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-sky-300">
                    {(team.allPlayWinPct * 100).toFixed(1)}%
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono ${
                      team.luckIndex >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {team.luckIndex >= 0 ? '+' : ''}
                    {team.luckIndex.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Franchise Rookie Keeper Tree */}
        <div className="broadcast-card overflow-x-auto">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wide text-white">
              <KeyRound className="h-4 w-4 text-amber-400" />
              Rookie Keeper Tree
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {profile.keeperTree.map((k) => (
              <div key={`${k.playerName}-${k.originSeason}`} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{k.playerName}</span>
                  <span className="font-mono text-xs font-bold text-amber-300">
                    Kept {k.keptYears.length}×
                  </span>
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {k.position} • Drafted {k.originSeason} (Rd {k.round})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {k.keptYears.map((y) => (
                    <span
                      key={y}
                      className="rounded border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200"
                    >
                      {y}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {profile.keeperTree.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-zinc-500">
                No multi-year rookie keepers recorded for this franchise.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
