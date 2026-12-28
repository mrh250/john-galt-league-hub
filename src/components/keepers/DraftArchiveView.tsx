import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Crown,
  KeyRound,
  LayoutGrid,
  List,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { DraftPick, SeasonDocument } from '../../types/league';

interface Props {
  seasons: SeasonDocument[];
}

type ViewMode = 'board' | 'log';
type SpecialFilter = 'all' | 'rookies' | 'rookie-keepers';

interface RookieOrigin {
  season: number;
  round: number;
  keptYears: number[];
}

interface KeeperAnnotation {
  /** Present when this pick is a Rookie Keeper retained from an earlier draft */
  isRookieKeeper: boolean;
  originSeason?: number;
  /** Present on the original rookie draft pick if kept in later seasons */
  futureKeptYears: number[];
}

const POSITION_STYLES: Record<string, string> = {
  QB: 'border-rose-500/35 bg-rose-500/10 text-rose-200',
  RB: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
  WR: 'border-sky-500/35 bg-sky-500/10 text-sky-200',
  TE: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
  K: 'border-purple-500/35 bg-purple-500/10 text-purple-200',
  DEF: 'border-zinc-500/35 bg-zinc-500/15 text-zinc-200',
};

const POSITION_BADGE: Record<string, string> = {
  QB: 'bg-rose-500/20 text-rose-300',
  RB: 'bg-emerald-500/20 text-emerald-300',
  WR: 'bg-sky-500/20 text-sky-300',
  TE: 'bg-amber-500/20 text-amber-300',
  K: 'bg-purple-500/20 text-purple-300',
  DEF: 'bg-zinc-500/25 text-zinc-300',
};

function playerIdentity(pick: DraftPick): string {
  if (pick.playerId) return `id:${pick.playerId}`;
  return `name:${String(pick.playerName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')}`;
}

export const DraftArchiveView: React.FC<Props> = ({ seasons }) => {
  const sortedSeasons = useMemo(
    () => [...seasons].sort((a, b) => b.season - a.season),
    [seasons]
  );

  const [selectedYear, setSelectedYear] = useState<number>(sortedSeasons[0]?.season || 2026);
  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');
  const [specialFilter, setSpecialFilter] = useState<SpecialFilter>('all');

  /**
   * Walk all seasons chronologically to identify:
   * 1. Future-year picks where a franchise re-drafted their own rookie in the same round (Rookie Keeper)
   * 2. Original rookie draft picks that went on to be kept in future years
   */
  const keeperAnnotations = useMemo(() => {
    const chronological = [...seasons].sort((a, b) => a.season - b.season);
    const origins = new Map<string, RookieOrigin>();
    const bySeasonPick = new Map<string, KeeperAnnotation>();

    for (const seasonDoc of chronological) {
      for (const pick of seasonDoc.draftPicks) {
        const franchise = pick.franchiseId || pick.teamKey;
        const key = `${franchise}|${playerIdentity(pick)}`;
        const pickKey = `${seasonDoc.season}|${pick.pick}`;
        const existing = origins.get(key);

        if (existing && existing.season < seasonDoc.season && existing.round === pick.round) {
          existing.keptYears.push(seasonDoc.season);
          bySeasonPick.set(pickKey, {
            isRookieKeeper: true,
            originSeason: existing.season,
            futureKeptYears: [],
          });
        } else if (pick.isRookie && !existing) {
          origins.set(key, {
            season: seasonDoc.season,
            round: pick.round,
            keptYears: [],
          });
        }
      }
    }

    // Back-annotate the original rookie draft picks with their future kept years
    for (const seasonDoc of chronological) {
      for (const pick of seasonDoc.draftPicks) {
        if (!pick.isRookie) continue;
        const franchise = pick.franchiseId || pick.teamKey;
        const key = `${franchise}|${playerIdentity(pick)}`;
        const origin = origins.get(key);
        if (origin && origin.season === seasonDoc.season && origin.keptYears.length > 0) {
          const pickKey = `${seasonDoc.season}|${pick.pick}`;
          bySeasonPick.set(pickKey, {
            isRookieKeeper: false,
            futureKeptYears: [...origin.keptYears],
          });
        }
      }
    }

    return bySeasonPick;
  }, [seasons]);

  const current = useMemo(
    () => sortedSeasons.find((s) => s.season === selectedYear) || sortedSeasons[0],
    [sortedSeasons, selectedYear]
  );

  const teamLookup = useMemo(() => {
    const byKey = new Map<string, { managerName: string; teamName: string; franchiseId: string }>();
    const byFranchise = new Map<string, { managerName: string; teamName: string }>();
    if (!current) return { byKey, byFranchise };
    for (const t of current.teams) {
      byKey.set(t.teamKey, {
        managerName: t.managerName,
        teamName: t.teamName,
        franchiseId: t.franchiseId,
      });
      byFranchise.set(t.franchiseId, {
        managerName: t.managerName,
        teamName: t.teamName,
      });
    }
    return { byKey, byFranchise };
  }, [current]);

  const resolveManager = (pick: DraftPick) => {
    const viaKey = teamLookup.byKey.get(pick.teamKey);
    if (viaKey) return viaKey.managerName;
    const viaFranchise = teamLookup.byFranchise.get(pick.franchiseId);
    if (viaFranchise) return viaFranchise.managerName;
    return pick.franchiseId || 'Unknown';
  };

  const getAnnotation = (pick: DraftPick): KeeperAnnotation => {
    if (!current) return { isRookieKeeper: false, futureKeptYears: [] };
    return (
      keeperAnnotations.get(`${current.season}|${pick.pick}`) || {
        isRookieKeeper: false,
        futureKeptYears: [],
      }
    );
  };

  const picksSorted = useMemo(() => {
    if (!current) return [];
    return [...current.draftPicks].sort((a, b) => a.pick - b.pick);
  }, [current]);

  const matchesFilter = (p: DraftPick) => {
    const ann = getAnnotation(p);
    const q = searchQuery.trim().toLowerCase();
    if (specialFilter === 'rookies' && !p.isRookie) return false;
    if (specialFilter === 'rookie-keepers' && !ann.isRookieKeeper) return false;
    if (positionFilter !== 'ALL' && (p.position || '').toUpperCase() !== positionFilter) {
      return false;
    }
    if (q) {
      const mgr = resolveManager(p).toLowerCase();
      const player = (p.playerName || '').toLowerCase();
      const nfl = (p.nflTeam || '').toLowerCase();
      if (!player.includes(q) && !mgr.includes(q) && !nfl.includes(q)) return false;
    }
    return true;
  };

  const filteredPicks = useMemo(
    () => picksSorted.filter((p) => matchesFilter(p)),
    [picksSorted, specialFilter, positionFilter, searchQuery, teamLookup, keeperAnnotations, current]
  );

  const draftOrderColumns = useMemo(() => {
    const roundOne = picksSorted.filter((p) => p.round === 1);
    if (roundOne.length > 0) {
      const seen = new Set<string>();
      const cols: Array<{ id: string; label: string }> = [];
      for (const p of roundOne) {
        const id = p.franchiseId || p.teamKey;
        if (!seen.has(id)) {
          seen.add(id);
          cols.push({ id, label: resolveManager(p) });
        }
      }
      return cols;
    }
    return (current?.teams || []).map((t) => ({ id: t.franchiseId, label: t.managerName }));
  }, [picksSorted, current, teamLookup]);

  const rounds = useMemo(() => {
    const set = new Set<number>();
    for (const p of picksSorted) set.add(p.round);
    return Array.from(set).sort((a, b) => a - b);
  }, [picksSorted]);

  const boardLookup = useMemo(() => {
    const map = new Map<string, DraftPick[]>();
    for (const p of picksSorted) {
      const colId = p.franchiseId || p.teamKey;
      const key = `${p.round}:${colId}`;
      const existing = map.get(key) || [];
      existing.push(p);
      map.set(key, existing);
    }
    return map;
  }, [picksSorted]);

  const firstOverall = picksSorted[0];
  const rookies = useMemo(() => picksSorted.filter((p) => p.isRookie), [picksSorted]);
  const rookieKeepers = useMemo(
    () => picksSorted.filter((p) => getAnnotation(p).isRookieKeeper),
    [picksSorted, keeperAnnotations, current]
  );

  if (!current) {
    return <p className="text-zinc-400">No seasons synced yet.</p>;
  }

  const hasActiveFilter = Boolean(
    searchQuery.trim() || positionFilter !== 'ALL' || specialFilter !== 'all'
  );

  return (
    <div className="space-y-6">
      {/* Magazine Showcase Hero */}
      <section className="broadcast-hero">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <ClipboardList className="h-3.5 w-3.5 text-amber-400" />
              Historical Draft Room • {current.season}
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              {current.season} Draft Archive
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Browse every draft pick from past seasons, with gold{' '}
              <span className="font-semibold text-amber-300">RK KEPT</span> tags highlighting
              players retained as Rookie Keepers from earlier drafts.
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

        {/* Highlight KPI Cards */}
        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          <div className="broadcast-kpi border-amber-400/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <span>1.01 Overall Pick</span>
              <Crown className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 truncate font-display text-2xl font-extrabold text-white">
              {firstOverall ? firstOverall.playerName : 'No Draft Data'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              {firstOverall ? (
                <>
                  <span className="font-semibold text-zinc-200">
                    {resolveManager(firstOverall)}
                  </span>{' '}
                  • {firstOverall.position}
                  {firstOverall.nflTeam ? ` (${firstOverall.nflTeam})` : ''}
                </>
              ) : (
                'Sync draft results to populate'
              )}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Draft Format</span>
              <Users className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-extrabold text-white">
              {picksSorted.length} Total Picks
            </div>
            <div className="mt-1 font-mono text-xs text-zinc-400">
              {rounds.length} Rounds • {current.numTeams || current.teams.length} Franchises
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Rookies &amp; Rookie Keepers</span>
              <KeyRound className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-extrabold text-white">
              {rookieKeepers.length} Kept • {rookies.length} Drafted
            </div>
            <div className="mt-1 text-xs text-amber-300/90">
              {rookieKeepers.length > 0
                ? `${rookieKeepers.length} rookie keeper${rookieKeepers.length === 1 ? '' : 's'} retained in ${current.season}`
                : `${rookies.length} new rookies drafted in ${current.season}`}
            </div>
          </div>
        </div>
      </section>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#10151d]/90 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search player or manager..."
              className="w-56 rounded-lg border border-white/10 bg-[#090c10] py-1.5 pl-8 pr-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map((pos) => (
              <button
                key={pos}
                onClick={() => setPositionFilter(pos)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  positionFilter === pos
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

          <button
            onClick={() =>
              setSpecialFilter((prev) => (prev === 'rookies' ? 'all' : 'rookies'))
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
              specialFilter === 'rookies'
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            Rookies
          </button>

          <button
            onClick={() =>
              setSpecialFilter((prev) => (prev === 'rookie-keepers' ? 'all' : 'rookie-keepers'))
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
              specialFilter === 'rookie-keepers'
                ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            <KeyRound className="h-3 w-3" />
            Rookie Keepers
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#090c10] p-1 text-xs">
          <button
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition ${
              viewMode === 'board'
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Draft Board
          </button>
          <button
            onClick={() => setViewMode('log')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition ${
              viewMode === 'log'
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Pick Log
          </button>
        </div>
      </div>

      {/* Main Content */}
      {picksSorted.length === 0 ? (
        <div className="broadcast-card p-10 text-center text-sm text-zinc-400">
          No draft picks found for the {current.season} season.
        </div>
      ) : viewMode === 'board' ? (
        <div className="broadcast-card overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-xs">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="sticky left-0 z-10 bg-[#0c1017] px-3 py-3 text-center">Rd</th>
                {draftOrderColumns.map((col, idx) => (
                  <th
                    key={col.id}
                    className="min-w-[148px] whitespace-nowrap border-l border-white/5 px-3 py-3 text-left"
                  >
                    <span className="mr-1.5 font-mono text-[10px] text-zinc-500">#{idx + 1}</span>
                    <span className="text-zinc-200">{col.label}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rounds.map((rd) => (
                <tr key={rd} className="hover:bg-white/[0.015]">
                  <td className="sticky left-0 z-10 bg-[#10151d]/95 px-3 py-2.5 text-center font-mono font-bold text-zinc-300 backdrop-blur">
                    {rd === 2 ? (
                      <span
                        title="Round 2 Veteran Keeper Slot"
                        className="inline-flex rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300"
                      >
                        R2
                      </span>
                    ) : (
                      `R${rd}`
                    )}
                  </td>
                  {draftOrderColumns.map((col) => {
                    const cellPicks = boardLookup.get(`${rd}:${col.id}`) || [];
                    return (
                      <td key={col.id} className="border-l border-white/5 p-1.5 align-top">
                        {cellPicks.length === 0 ? (
                          <div className="px-2 py-2 text-center text-zinc-700">—</div>
                        ) : (
                          <div className="space-y-1">
                            {cellPicks.map((p) => {
                              const posKey = (p.position || '').toUpperCase();
                              const matched = matchesFilter(p);
                              const ann = getAnnotation(p);
                              const cardClass =
                                POSITION_STYLES[posKey] ||
                                'border-white/10 bg-white/[0.04] text-zinc-200';
                              const keeperRing = ann.isRookieKeeper
                                ? 'ring-1 ring-amber-400/70 shadow-sm shadow-amber-500/15'
                                : '';
                              const tooltip = ann.isRookieKeeper
                                ? `Kept as Rookie Keeper (originally drafted Rd ${p.round} in ${ann.originSeason})`
                                : ann.futureKeptYears.length > 0
                                ? `Drafted as Rookie — kept in ${ann.futureKeptYears.join(', ')}`
                                : undefined;

                              return (
                                <div
                                  key={p.pick}
                                  title={tooltip}
                                  className={`rounded-lg border p-2 transition ${cardClass} ${keeperRing} ${
                                    hasActiveFilter && !matched ? 'opacity-20' : 'opacity-100'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 text-[10px] opacity-90">
                                    <span className="font-mono font-semibold">#{p.pick}</span>
                                    <div className="flex items-center gap-1">
                                      {ann.isRookieKeeper ? (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/25 px-1 py-0.2 font-bold text-amber-200">
                                          <KeyRound className="h-2.5 w-2.5" />
                                          RK KEPT
                                        </span>
                                      ) : p.isRookie ? (
                                        <span className="rounded bg-sky-400/25 px-1 py-0.2 font-bold text-sky-200">
                                          ROOKIE
                                          {ann.futureKeptYears.length > 0
                                            ? ` • ×${ann.futureKeptYears.length}`
                                            : ''}
                                        </span>
                                      ) : null}
                                      <span className="font-bold">{posKey || '—'}</span>
                                    </div>
                                  </div>
                                  <div className="mt-1 truncate font-semibold text-white">
                                    {p.playerName}
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] opacity-75">
                                    <span>{p.nflTeam || '—'}</span>
                                    {ann.isRookieKeeper && ann.originSeason && (
                                      <span className="font-mono text-amber-300">
                                        from &apos;{String(ann.originSeason).slice(-2)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="broadcast-card overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Pick</th>
                <th className="px-4 py-3 text-left">Round</th>
                <th className="px-4 py-3 text-left">Player</th>
                <th className="px-4 py-3 text-left">Pos</th>
                <th className="px-4 py-3 text-left">NFL Team</th>
                <th className="px-4 py-3 text-left">Franchise</th>
                <th className="px-4 py-3 text-right">Keeper / Rookie Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredPicks.map((p, idx) => {
                const posKey = (p.position || '').toUpperCase();
                const ann = getAnnotation(p);
                return (
                  <tr
                    key={p.pick}
                    className={`transition hover:bg-emerald-500/5 ${
                      idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                    }`}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs font-bold text-zinc-400">
                      #{p.pick}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-zinc-300">
                      Rd {p.round}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-white">{p.playerName}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                          POSITION_BADGE[posKey] || 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {posKey || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-zinc-400">
                      {p.nflTeam || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-200">{resolveManager(p)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {ann.isRookieKeeper ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                          <KeyRound className="h-3 w-3" />
                          Rookie Keeper ({ann.originSeason})
                        </span>
                      ) : p.isRookie ? (
                        <span
                          title={
                            ann.futureKeptYears.length > 0
                              ? `Later kept in ${ann.futureKeptYears.join(', ')}`
                              : undefined
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-300"
                        >
                          <Sparkles className="h-3 w-3" />
                          Rookie
                          {ann.futureKeptYears.length > 0
                            ? ` • Kept ${ann.futureKeptYears.length}×`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-zinc-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredPicks.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-zinc-500">
                    No draft picks match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};