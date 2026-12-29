import React, { useMemo } from 'react';
import { Award, Crown, Flame, Skull, Trophy } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { AnimatedNumber } from '../AnimatedNumber';
import { HoloTiltCard } from '../HoloTiltCard';

interface Props {
  seasons: SeasonDocument[];
}

export const TrophyCaseView: React.FC<Props> = ({ seasons }) => {
  const data = useMemo(() => {
    const sorted = [...seasons].sort((a, b) => b.season - a.season);

    const champions = sorted
      .map((s) => {
        const champ = s.teams.find((t) => t.rank === 1 || t.isChampion);
        const runnerUp = s.teams.find((t) => t.rank === 2);
        return champ ? { season: s.season, champ, runnerUp, numTeams: s.numTeams || s.teams.length } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const cellarDwellers = sorted
      .map((s) => {
        const maxRank = Math.max(...s.teams.map((t) => t.rank));
        const last = s.teams.find((t) => t.rank === maxRank);
        return last ? { season: s.season, team: last, maxRank } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Count titles & last-place finishes per manager
    const titleCounts = new Map<string, { manager: string; count: number; years: number[] }>();
    for (const c of champions) {
      const cur = titleCounts.get(c.champ.franchiseId) || {
        manager: c.champ.managerName,
        count: 0,
        years: [],
      };
      cur.count += 1;
      cur.years.push(c.season);
      titleCounts.set(c.champ.franchiseId, cur);
    }

    const shameCounts = new Map<string, { manager: string; count: number; years: number[] }>();
    for (const l of cellarDwellers) {
      const cur = shameCounts.get(l.team.franchiseId) || {
        manager: l.team.managerName,
        count: 0,
        years: [],
      };
      cur.count += 1;
      cur.years.push(l.season);
      shameCounts.set(l.team.franchiseId, cur);
    }

    // Lowest single-week score & worst single-season record
    let lowestWeek: { manager: string; teamName: string; season: number; score: number } | null = null;
    let worstSeason: { manager: string; teamName: string; season: number; wins: number; losses: number; pf: number } | null = null;

    for (const s of sorted) {
      for (const t of s.teams) {
        if (t.lowWeekScore > 0 && (!lowestWeek || t.lowWeekScore < lowestWeek.score)) {
          lowestWeek = {
            manager: t.managerName,
            teamName: t.teamName,
            season: s.season,
            score: t.lowWeekScore,
          };
        }
        const games = t.wins + t.losses + t.ties;
        if (games >= 8) {
          const pct = t.wins / games;
          const worstPct = worstSeason
            ? worstSeason.wins / Math.max(1, worstSeason.wins + worstSeason.losses)
            : 2;
          if (!worstSeason || pct < worstPct || (pct === worstPct && t.pointsFor < worstSeason.pf)) {
            worstSeason = {
              manager: t.managerName,
              teamName: t.teamName,
              season: s.season,
              wins: t.wins,
              losses: t.losses,
              pf: t.pointsFor,
            };
          }
        }
      }
    }

    return {
      champions,
      cellarDwellers,
      topChamps: Array.from(titleCounts.values()).sort((a, b) => b.count - a.count),
      topShame: Array.from(shameCounts.values()).sort((a, b) => b.count - a.count),
      lowestWeek,
      worstSeason,
    };
  }, [seasons]);

  return (
    <div className="space-y-8">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            Championship Banners &amp; Toilet Bowl Lore
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Trophy Case &amp; Wall of Shame
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Every championship banner hung in league history—paired with the Toilet Bowl cellar
            dwellers and infamous low-water marks nobody ever lives down.
          </p>
        </div>
      </section>

      {/* Championship Banners */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Crown className="h-5 w-5 text-amber-400" />
          <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            Championship Banner Rafters ({data.champions.length})
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.champions.map(({ season, champ, runnerUp }, idx) => (
            <HoloTiltCard
              key={season}
              style={{ '--stagger-index': idx } as React.CSSProperties}
              className="animate-card-stagger champ-gold-shimmer rounded-2xl border border-amber-400/35 bg-gradient-to-b from-amber-500/15 via-[#101620]/90 to-[#090c10]/95 p-5 shadow-xl shadow-black/60"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold uppercase tracking-widest text-amber-300">
                  {season} Champion
                </span>
                <Trophy className="h-5 w-5 text-amber-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-extrabold uppercase leading-none text-white">
                {champ.managerName}
              </div>
              <div className="mt-1 truncate text-xs font-medium text-amber-200/80">
                {champ.teamName}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-[11px] text-zinc-400">
                <span>
                  {champ.wins}-{champ.losses}
                  {champ.ties > 0 ? `-${champ.ties}` : ''}
                </span>
                <span>{champ.pointsFor.toFixed(1)} PF</span>
              </div>
              {runnerUp && (
                <div className="mt-1 text-[10px] text-zinc-500">
                  Runner-up: {runnerUp.managerName}
                </div>
              )}
            </HoloTiltCard>
          ))}
        </div>
      </section>

      {/* Wall of Shame */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Skull className="h-5 w-5 text-rose-400" />
          <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            The Wall of Shame (Last-Place Lore)
          </h3>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {data.topShame[0] && (
            <div className="broadcast-kpi border-rose-500/30">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <Skull className="h-4 w-4" />
                Most Last-Place Finishes
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
                {data.topShame[0].manager}
              </div>
              <div className="mt-1 font-mono text-xs text-rose-300">
                <AnimatedNumber value={data.topShame[0].count} />× Cellar Dweller ({data.topShame[0].years.join(', ')})
              </div>
            </div>
          )}

          {data.lowestWeek && (
            <div className="broadcast-kpi border-rose-500/30">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <Flame className="h-4 w-4" />
                All-Time Lowest Week
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
                <AnimatedNumber value={data.lowestWeek.score} decimals={1} suffix=" pts" />
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                {data.lowestWeek.manager} ({data.lowestWeek.season})
              </div>
            </div>
          )}

          {data.worstSeason && (
            <div className="broadcast-kpi border-rose-500/30">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                <Award className="h-4 w-4" />
                Worst Single-Season Record
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
                <AnimatedNumber value={data.worstSeason.wins} />-<AnimatedNumber value={data.worstSeason.losses} />
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                {data.worstSeason.manager} ({data.worstSeason.season} • {data.worstSeason.pf.toFixed(1)} PF)
              </div>
            </div>
          )}
        </div>

        <div className="broadcast-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-[#111824] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Season</th>
                  <th className="px-4 py-3">Last-Place Manager</th>
                  <th className="px-4 py-3">Team Name</th>
                  <th className="px-4 py-3 text-right">Record</th>
                  <th className="px-4 py-3 text-right">Points For</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.cellarDwellers.map(({ season, team, maxRank }) => (
                  <tr key={season} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-mono font-bold text-rose-300">
                      {season} (#{maxRank})
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-white">{team.managerName}</td>
                    <td className="px-4 py-2.5 text-zinc-400">{team.teamName}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-300">
                      {team.wins}-{team.losses}
                      {team.ties > 0 ? `-${team.ties}` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-400">
                      {team.pointsFor.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
