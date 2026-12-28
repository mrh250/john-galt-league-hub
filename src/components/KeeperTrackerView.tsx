import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  XCircle,
} from 'lucide-react';
import { SeasonDocument } from '../types/league';
import { evaluateKeepersClient } from '../utils/keeperEvaluator';

interface Props {
  seasons: SeasonDocument[];
  manualRookieOverrides: Record<string, boolean>;
  onToggleRookieOverride: (season: number, playerId: string, nextValue: boolean) => void;
  myFranchiseId?: string | null;
}

const DRAFT_ROUNDS = Array.from({ length: 16 }, (_, i) => i + 1);

export const KeeperTrackerView: React.FC<Props> = ({
  seasons,
  manualRookieOverrides,
  onToggleRookieOverride,
  myFranchiseId,
}) => {
  const profiles = useMemo(() => {
    const list = evaluateKeepersClient(seasons, manualRookieOverrides);
    if (!myFranchiseId) return list;
    return [...list].sort((a, b) => {
      if (a.franchiseId === myFranchiseId) return -1;
      if (b.franchiseId === myFranchiseId) return 1;
      return 0;
    });
  }, [seasons, manualRookieOverrides, myFranchiseId]);

  const latestSeasonYear = useMemo(
    () => (seasons.length > 0 ? Math.max(...seasons.map((s) => s.season)) : 2026),
    [seasons]
  );

  const [viewMode, setViewMode] = useState<'grid' | 'cards'>('grid');
  const [selectedVeteran, setSelectedVeteran] = useState<Record<string, string>>({});
  const [selectedRookies, setSelectedRookies] = useState<Record<string, string[]>>({});
  const [showRookieAudit, setShowRookieAudit] = useState(false);
  const [showAllForfeited, setShowAllForfeited] = useState(false);
  const [expandedForfeited, setExpandedForfeited] = useState<Record<string, boolean>>({});

  const toggleRookieSelection = (franchiseId: string, playerId: string) => {
    setSelectedRookies((prev) => {
      const current = prev[franchiseId] || [];
      return {
        ...prev,
        [franchiseId]: current.includes(playerId)
          ? current.filter((id) => id !== playerId)
          : [...current, playerId],
      };
    });
  };

  const toggleFranchiseForfeited = (franchiseId: string) => {
    setExpandedForfeited((prev) => ({
      ...prev,
      [franchiseId]: !prev[franchiseId],
    }));
  };

  const handleDownloadOverrides = () => {
    const blob = new Blob([JSON.stringify(manualRookieOverrides, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rookie-overrides.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const allDraftPicks = useMemo(() => {
    return [...seasons]
      .sort((a, b) => b.season - a.season)
      .flatMap((s) => s.draftPicks.map((p) => ({ ...p, season: s.season })));
  }, [seasons]);

  const totalEligibleRookies = profiles.reduce((sum, p) => sum + p.rookieRights.length, 0);
  const totalSelectedVets = Object.values(selectedVeteran).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Custom Keeper Tracker ({latestSeasonYear + 1} Draft)
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            <strong className="text-emerald-300">Round 2 (VET)</strong> is reserved for 1 veteran
            from the final {latestSeasonYear} roster.{' '}
            <strong className="text-sky-300">Rookie Keeper Rights</strong> stay locked in their
            original drafted round as long as the player was never traded or dropped.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Grid vs Cards View Switcher */}
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
            <button
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" /> Draft Grid
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                viewMode === 'cards'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Team Cards
            </button>
          </div>

          {viewMode === 'cards' && (
            <button
              onClick={() => setShowAllForfeited((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                showAllForfeited
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {showAllForfeited ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showAllForfeited ? 'Hide Forfeited' : 'Show Forfeited'}
            </button>
          )}

          <button
            onClick={() => setShowRookieAudit((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {showRookieAudit ? 'Hide Rookie Tags' : 'Edit Rookie Tags'}
          </button>
        </div>
      </div>

      {/* Optional Commissioner Rookie Tag Override Panel */}
      {showRookieAudit && (
        <div className="rounded-xl border border-sky-500/30 bg-slate-900/90 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-sky-300">
              Drafted Player Rookie Tag Overrides
            </div>
            <button
              onClick={handleDownloadOverrides}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/20 px-2.5 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-500/30"
            >
              <Download className="h-3.5 w-3.5" /> Save rookie-overrides.json
            </button>
          </div>
          <p className="mb-3 text-xs text-slate-400">
            Toggle any drafted player below to immediately recalculate rookie keeper eligibility and
            transaction audits.
          </p>
          <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-800">
            <table className="min-w-full divide-y divide-slate-800 text-xs">
              <thead className="bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-3 py-2 text-left">Season</th>
                  <th className="px-3 py-2 text-left">Round</th>
                  <th className="px-3 py-2 text-left">Player</th>
                  <th className="px-3 py-2 text-right">Rookie Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {allDraftPicks.map((p) => {
                  const key = `${p.season}:${p.playerId}`;
                  const isRookie =
                    key in manualRookieOverrides ? manualRookieOverrides[key] : p.isRookie;
                  return (
                    <tr key={`${p.season}-${p.pick}`}>
                      <td className="px-3 py-2 font-mono text-slate-300">{p.season}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">Rd {p.round}</td>
                      <td className="px-3 py-2 text-slate-100">
                        {p.playerName}{' '}
                        <span className="text-slate-500">
                          ({p.position} - {p.nflTeam})
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => onToggleRookieOverride(p.season, p.playerId, !isRookie)}
                          className={`rounded px-2.5 py-1 font-semibold ${
                            isRookie
                              ? 'border border-sky-500/40 bg-sky-500/20 text-sky-300'
                              : 'border border-slate-700 bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isRookie ? 'Rookie ✓' : 'Non-Rookie'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 1: League-Wide Round-by-Round Keeper Grid (mirrors "keepers for 26" sheet) */}
      {viewMode === 'grid' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Veteran Keeper (Rd 2)
              </span>
              <span className="inline-flex items-center gap-1.5 text-sky-300">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Multi-Year Rookie Keeper
              </span>
              <span className="inline-flex items-center gap-1.5 text-violet-300">
                <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> {latestSeasonYear} Rookie
              </span>
            </div>
            <div className="font-mono text-slate-400">
              {totalEligibleRookies} Eligible Rookie Rights • {totalSelectedVets} Vets Locked •{' '}
              {(
                (totalEligibleRookies + totalSelectedVets) /
                Math.max(1, profiles.length)
              ).toFixed(1)}{' '}
              Avg / Owner
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            <table className="min-w-full divide-y divide-slate-800 text-xs">
              <thead className="bg-slate-900 text-slate-300">
                <tr>
                  <th className="sticky left-0 z-10 w-16 bg-slate-900 px-3 py-3 text-center font-mono uppercase text-slate-400">
                    Rd
                  </th>
                  {profiles.map((prof) => (
                    <th
                      key={prof.franchiseId}
                      className="min-w-[145px] px-2.5 py-3 text-left align-bottom"
                    >
                      <div className="font-bold text-white">{prof.managerName}</div>
                      <div className="truncate text-[11px] font-normal text-slate-400">
                        {prof.teamName}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {DRAFT_ROUNDS.map((round) => {
                  const isVetRow = round === 2;
                  return (
                    <tr
                      key={round}
                      className={isVetRow ? 'bg-emerald-950/25' : 'hover:bg-slate-800/25'}
                    >
                      <td
                        className={`sticky left-0 z-10 px-3 py-2 text-center font-mono font-bold ${
                          isVetRow
                            ? 'bg-emerald-950/90 text-emerald-300'
                            : 'bg-slate-900/95 text-slate-400'
                        }`}
                      >
                        {isVetRow ? 'VET' : `[${round}]`}
                      </td>

                      {profiles.map((prof) => {
                        if (isVetRow) {
                          const vetId = selectedVeteran[prof.franchiseId] || '';
                          return (
                            <td key={prof.franchiseId} className="px-2 py-2 align-top">
                              <select
                                value={vetId}
                                onChange={(e) =>
                                  setSelectedVeteran((prev) => ({
                                    ...prev,
                                    [prof.franchiseId]: e.target.value,
                                  }))
                                }
                                className="w-full rounded-md border border-emerald-500/40 bg-slate-950 px-2 py-1.5 text-[11px] text-emerald-200 focus:border-emerald-400 focus:outline-none"
                              >
                                <option value="">— Select Vet —</option>
                                {prof.veteranCandidates.map((v) => (
                                  <option key={v.playerId} value={v.playerId}>
                                    {v.playerName} ({v.position})
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        }

                        const rookiesInRound = prof.rookieRights.filter(
                          (r) => r.draftedRound === round
                        );

                        return (
                          <td key={prof.franchiseId} className="px-2 py-1.5 align-top">
                            {rookiesInRound.length === 0 ? (
                              <span className="text-slate-700">·</span>
                            ) : (
                              <div className="space-y-1">
                                {rookiesInRound.map((r) => {
                                  const isNewRookie = r.draftedSeason === latestSeasonYear;
                                  return (
                                    <div
                                      key={r.playerId}
                                      title={`Drafted ${r.draftedSeason} (Pick #${r.draftedPick}) • Held: ${r.seasonsHeld.join(', ')}`}
                                      className={`rounded-md border px-2 py-1 leading-tight ${
                                        isNewRookie
                                          ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                                          : 'border-sky-500/35 bg-sky-500/15 text-sky-200'
                                      }`}
                                    >
                                      <div className="font-semibold text-white truncate">
                                        {r.playerName}
                                      </div>
                                      <div className="text-[10px] opacity-80">
                                        {r.position} • {r.nflTeam} • &apos;
                                        {String(r.draftedSeason).slice(-2)}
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
                  );
                })}

                {/* Footer Totals Row */}
                <tr className="bg-slate-900 font-semibold text-slate-200">
                  <td className="sticky left-0 z-10 bg-slate-900 px-3 py-2.5 text-center font-mono text-[11px] uppercase text-slate-400">
                    Total
                  </td>
                  {profiles.map((prof) => {
                    const vetCount = selectedVeteran[prof.franchiseId] ? 1 : 0;
                    const total = prof.rookieRights.length + vetCount;
                    return (
                      <td key={prof.franchiseId} className="px-2.5 py-2.5 font-mono text-xs">
                        <span className="text-emerald-400 font-bold">{total}</span>
                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                          ({prof.rookieRights.length}R + {vetCount}V)
                        </span>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: Detailed Per-Franchise Cards */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {profiles.map((prof) => {
            const vetId = selectedVeteran[prof.franchiseId] || '';
            const keptRookieIds = selectedRookies[prof.franchiseId] || [];
            const isForfeitedVisible =
              showAllForfeited || Boolean(expandedForfeited[prof.franchiseId]);

            const roundUsage = new Map<number, string[]>();
            if (vetId) {
              const vet = prof.veteranCandidates.find((v) => v.playerId === vetId);
              if (vet) roundUsage.set(2, [`${vet.playerName} (Vet)`]);
            }
            for (const rId of keptRookieIds) {
              const rk = prof.rookieRights.find((r) => r.playerId === rId);
              if (rk) {
                const list = roundUsage.get(rk.draftedRound) || [];
                list.push(`${rk.playerName} (Rookie)`);
                roundUsage.set(rk.draftedRound, list);
              }
            }
            const conflicts = Array.from(roundUsage.entries()).filter(
              ([, names]) => names.length > 1
            );

            return (
              <div
                key={prof.franchiseId}
                className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-lg font-bold text-white">{prof.teamName}</h3>
                    <p className="text-xs text-slate-400">
                      {prof.managerName} • Target Draft: {prof.targetSeason}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                    {prof.rookieRights.length} Active Rookie Rights
                  </span>
                </div>

                {conflicts.length > 0 && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <span className="font-semibold">Round Conflict Detected:</span>{' '}
                      {conflicts
                        .map(([rd, names]) => `Round ${rd} (${names.join(' & ')})`)
                        .join('; ')}
                    </div>
                  </div>
                )}

                <div className="mt-4">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    <Crown className="h-3.5 w-3.5" /> Veteran Keeper (Round 2 • Final Roster)
                  </label>
                  <select
                    value={vetId}
                    onChange={(e) =>
                      setSelectedVeteran((prev) => ({
                        ...prev,
                        [prof.franchiseId]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">-- Select 1 Veteran Keeper (Costs Round 2) --</option>
                    {prof.veteranCandidates.map((v) => (
                      <option key={v.playerId} value={v.playerId}>
                        {v.playerName} ({v.position} - {v.nflTeam}) — Rd 2
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> Eligible Rookie Keeper Rights
                  </div>
                  {prof.rookieRights.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-800 p-3 text-xs text-slate-500">
                      No active drafted-rookie keeper rights remaining.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {prof.rookieRights.map((r) => {
                        const checked = keptRookieIds.includes(r.playerId);
                        return (
                          <div
                            key={r.playerId}
                            onClick={() => toggleRookieSelection(prof.franchiseId, r.playerId)}
                            className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition ${
                              checked
                                ? 'border-sky-500 bg-sky-500/10'
                                : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <CheckCircle2
                                className={`h-4 w-4 ${checked ? 'text-sky-400' : 'text-slate-600'}`}
                              />
                              <div>
                                <div className="text-sm font-semibold text-white">
                                  {r.playerName}{' '}
                                  <span className="text-xs font-normal text-slate-400">
                                    {r.position} • {r.nflTeam}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-400">
                                  Drafted {r.draftedSeason} (Pick #{r.draftedPick}) • Held:{' '}
                                  {r.seasonsHeld.join(', ')}
                                </div>
                              </div>
                            </div>
                            <span className="rounded-md bg-sky-500/20 px-2.5 py-1 font-mono text-xs font-bold text-sky-300">
                              Rd {r.draftedRound}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {prof.lostRookieRights.length > 0 && (
                  <div className="mt-4 border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => toggleFranchiseForfeited(prof.franchiseId)}
                      className="flex w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-wider text-rose-400/90 hover:text-rose-300"
                    >
                      <span>Forfeited Rookie Rights ({prof.lostRookieRights.length})</span>
                      {isForfeitedVisible ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isForfeitedVisible && (
                      <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                        {prof.lostRookieRights.map((lost) => (
                          <div
                            key={`${lost.draftedSeason}-${lost.playerId}`}
                            className="flex items-center justify-between gap-2 rounded-md bg-rose-950/20 px-2.5 py-1.5 text-xs text-slate-400"
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                              <span className="truncate text-slate-300 line-through">
                                {lost.playerName}
                              </span>
                              <span className="shrink-0">
                                ({lost.draftedSeason} Rd {lost.draftedRound})
                              </span>
                            </span>
                            <span className="shrink-0 text-rose-300">
                              {lost.disqualificationReason}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
