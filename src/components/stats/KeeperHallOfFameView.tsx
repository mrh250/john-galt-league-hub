import React, { useMemo } from 'react';
import { Award, Crown, KeyRound, Sparkles } from 'lucide-react';
import { DraftPick, SeasonDocument } from '../../types/league';

interface Props {
  seasons: SeasonDocument[];
}

interface KeeperHit {
  key: string;
  playerName: string;
  position: string;
  franchiseId: string;
  managerName: string;
  originSeason: number;
  round: number;
  keptYears: number[];
}

function playerIdentity(pick: DraftPick): string {
  if (pick.playerId) return `id:${pick.playerId}`;
  return `name:${String(pick.playerName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')}`;
}

export const KeeperHallOfFameView: React.FC<Props> = ({ seasons }) => {
  const { hallOfFame, franchiseScouting, longestHeld, deepestSteal, topScout } = useMemo(() => {
    const chronological = [...seasons].sort((a, b) => a.season - b.season);
    const managerByFranchise = new Map<string, string>();
    for (const s of chronological) {
      for (const t of s.teams) {
        managerByFranchise.set(t.franchiseId, t.managerName);
      }
    }

    const origins = new Map<string, KeeperHit>();
    const rookiesDraftedByFranchise = new Map<string, number>();

    for (const s of chronological) {
      for (const pick of s.draftPicks) {
        const franchise = pick.franchiseId || pick.teamKey;
        const key = `${franchise}|${playerIdentity(pick)}`;
        const existing = origins.get(key);

        if (existing && existing.originSeason < s.season && existing.round === pick.round) {
          existing.keptYears.push(s.season);
        } else if (pick.isRookie && !existing) {
          rookiesDraftedByFranchise.set(
            franchise,
            (rookiesDraftedByFranchise.get(franchise) || 0) + 1
          );
          origins.set(key, {
            key,
            playerName: pick.playerName,
            position: pick.position || '—',
            franchiseId: franchise,
            managerName: managerByFranchise.get(franchise) || franchise,
            originSeason: s.season,
            round: pick.round,
            keptYears: [],
          });
        }
      }
    }

    const keptHits = Array.from(origins.values())
      .filter((h) => h.keptYears.length > 0)
      .sort(
        (a, b) =>
          b.keptYears.length - a.keptYears.length ||
          b.round - a.round ||
          a.originSeason - b.originSeason
      );

    // Build franchise scouting summary
    const scoutMap = new Map<
      string,
      {
        franchiseId: string;
        managerName: string;
        rookiesDrafted: number;
        uniqueKeepers: number;
        totalKeptSeasons: number;
        roundSum: number;
      }
    >();

    for (const [fId, mgr] of managerByFranchise) {
      scoutMap.set(fId, {
        franchiseId: fId,
        managerName: mgr,
        rookiesDrafted: rookiesDraftedByFranchise.get(fId) || 0,
        uniqueKeepers: 0,
        totalKeptSeasons: 0,
        roundSum: 0,
      });
    }

    for (const hit of keptHits) {
      const entry = scoutMap.get(hit.franchiseId) || {
        franchiseId: hit.franchiseId,
        managerName: hit.managerName,
        rookiesDrafted: rookiesDraftedByFranchise.get(hit.franchiseId) || 0,
        uniqueKeepers: 0,
        totalKeptSeasons: 0,
        roundSum: 0,
      };
      entry.uniqueKeepers += 1;
      entry.totalKeptSeasons += hit.keptYears.length;
      entry.roundSum += hit.round;
      scoutMap.set(hit.franchiseId, entry);
    }

    const scouting = Array.from(scoutMap.values()).sort(
      (a, b) => b.totalKeptSeasons - a.totalKeptSeasons || b.uniqueKeepers - a.uniqueKeepers
    );

    const longest = keptHits[0] || null;
    const deepest =
      [...keptHits]
        .filter((h) => h.keptYears.length >= 2)
        .sort((a, b) => b.round - a.round || b.keptYears.length - a.keptYears.length)[0] ||
      [...keptHits].sort((a, b) => b.round - a.round)[0] ||
      null;

    return {
      hallOfFame: keptHits,
      franchiseScouting: scouting,
      longestHeld: longest,
      deepestSteal: deepest,
      topScout: scouting[0] || null,
    };
  }, [seasons]);

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <KeyRound className="h-3.5 w-3.5" />
            Rookie Keeper Legends
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Keeper Hall of Fame
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            The greatest draft-and-hold rookie keeper hits in league history—every player drafted as
            a rookie and retained in their original round across future seasons.
          </p>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          <div className="broadcast-kpi border-amber-400/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span>Longest-Held Rookie Keeper</span>
              <Crown className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 truncate font-display text-3xl font-extrabold text-white">
              {longestHeld ? longestHeld.playerName : '—'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              {longestHeld
                ? `${longestHeld.managerName} • Rd ${longestHeld.round} (${longestHeld.originSeason}) • Kept ${longestHeld.keptYears.length}×`
                : 'No rookie keepers detected'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Deepest Late-Round Steal</span>
              <Sparkles className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 truncate font-display text-3xl font-extrabold text-white">
              {deepestSteal ? deepestSteal.playerName : '—'}
            </div>
            <div className="mt-1 text-xs text-emerald-300">
              {deepestSteal
                ? `Round ${deepestSteal.round} (${deepestSteal.originSeason}) • ${deepestSteal.managerName} • Kept ${deepestSteal.keptYears.length}×`
                : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Top Rookie Scout</span>
              <Award className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {topScout ? topScout.managerName : '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-sky-300">
              {topScout
                ? `${topScout.totalKeptSeasons} Keeper-Seasons (${topScout.uniqueKeepers} players)`
                : '—'}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Main Hall of Fame Table */}
        <div className="broadcast-card overflow-x-auto xl:col-span-2">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              All-Time Retained Rookie Keepers ({hallOfFame.length})
            </h3>
          </div>
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Player</th>
                <th className="px-4 py-3 text-left">Franchise</th>
                <th className="px-4 py-3 text-center">Drafted</th>
                <th className="px-4 py-3 text-center text-amber-300">Kept</th>
                <th className="px-4 py-3 text-left">Years Retained</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {hallOfFame.map((hit, idx) => (
                <tr
                  key={hit.key}
                  className={`transition hover:bg-emerald-500/5 ${
                    idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-zinc-500">#{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{hit.playerName}</div>
                    <div className="font-mono text-[11px] text-zinc-400">{hit.position}</div>
                  </td>
                  <td className="px-4 py-3 text-zinc-200">{hit.managerName}</td>
                  <td className="px-4 py-3 text-center font-mono text-xs text-zinc-300">
                    {hit.originSeason} • Rd {hit.round}
                  </td>
                  <td className="px-4 py-3 text-center font-mono font-bold text-amber-300">
                    {hit.keptYears.length}×
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {hit.keptYears.map((y) => (
                        <span
                          key={y}
                          className="rounded border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200"
                        >
                          {y}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {hallOfFame.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-zinc-500">
                    No multi-year rookie keepers found yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Franchise Scouting Table */}
        <div className="broadcast-card overflow-x-auto">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Franchise Rookie Scouting
            </h3>
          </div>
          <table className="min-w-full divide-y divide-white/10 text-xs">
            <thead className="bg-[#0c1017] text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-3 py-3 text-left">Manager</th>
                <th className="px-3 py-3 text-right">Drafted</th>
                <th className="px-3 py-3 text-right">Hit</th>
                <th className="px-3 py-3 text-right text-emerald-400">Kept Yrs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {franchiseScouting.map((f) => (
                <tr key={f.franchiseId} className="hover:bg-white/[0.02]">
                  <td className="px-3 py-2.5 font-semibold text-zinc-100">{f.managerName}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-zinc-400">
                    {f.rookiesDrafted}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-zinc-200">
                    {f.uniqueKeepers}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-400">
                    {f.totalKeptSeasons}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
