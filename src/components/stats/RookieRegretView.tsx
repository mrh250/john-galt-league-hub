import React, { useMemo, useState } from 'react';
import { Ghost, KeyRound, Search, XCircle } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { evaluateKeepersClient } from '../../utils/keeperEvaluator';

interface Props {
  seasons: SeasonDocument[];
  manualRookieOverrides: Record<string, boolean>;
}

interface LostRookieEntry {
  playerId: string;
  playerName: string;
  position: string;
  nflTeam: string;
  managerName: string;
  franchiseId: string;
  draftedSeason: number;
  draftedRound: number;
  disqualificationSeason: number;
  disqualificationReason: string;
  seasonsHeldCount: number;
}

export const RookieRegretView: React.FC<Props> = ({ seasons, manualRookieOverrides }) => {
  const [search, setSearch] = useState('');
  const [managerFilter, setManagerFilter] = useState('ALL');

  const lostRookies = useMemo<LostRookieEntry[]>(() => {
    const profiles = evaluateKeepersClient(seasons, manualRookieOverrides);
    const list: LostRookieEntry[] = [];

    for (const p of profiles) {
      for (const r of p.lostRookieRights) {
        list.push({
          playerId: r.playerId,
          playerName: r.playerName,
          position: r.position || '—',
          nflTeam: r.nflTeam || '—',
          managerName: p.managerName,
          franchiseId: p.franchiseId,
          draftedSeason: r.draftedSeason,
          draftedRound: r.draftedRound,
          disqualificationSeason: r.disqualificationSeason || r.draftedSeason,
          disqualificationReason: r.disqualificationReason || 'Dropped or traded',
          seasonsHeldCount: r.seasonsHeld.length,
        });
      }
    }

    // Highlight late-round steals forfeited first, then most recent
    return list.sort(
      (a, b) =>
        b.draftedRound - a.draftedRound ||
        b.disqualificationSeason - a.disqualificationSeason
    );
  }, [seasons, manualRookieOverrides]);

  const managers = useMemo(
    () => Array.from(new Set(lostRookies.map((r) => r.managerName))).sort(),
    [lostRookies]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lostRookies.filter((r) => {
      if (managerFilter !== 'ALL' && r.managerName !== managerFilter) return false;
      if (
        q &&
        !r.playerName.toLowerCase().includes(q) &&
        !r.managerName.toLowerCase().includes(q) &&
        !r.disqualificationReason.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [lostRookies, search, managerFilter]);

  const mostForfeits = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of lostRookies) {
      counts.set(r.managerName, (counts.get(r.managerName) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0] || null;
  }, [lostRookies]);

  const deepestForfeit = lostRookies[0] || null;

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-rose-300">
            <Ghost className="h-3.5 w-3.5" />
            Forfeited Rookie Keeper Rights
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            The One That Got Away
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Every drafted rookie whose indefinite original-round keeper rights were permanently
            forfeited by a drop, trade, or offseason cut.
          </p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="broadcast-kpi">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Total Forfeited Rookie Rights
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-white">
            {lostRookies.length}
          </div>
          <div className="mt-1 text-xs text-zinc-500">Across active franchises</div>
        </div>

        {mostForfeits && (
          <div className="broadcast-kpi border-rose-500/30">
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
              Most Impatient GM
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
              {mostForfeits[0]}
            </div>
            <div className="mt-1 font-mono text-xs text-rose-300">
              {mostForfeits[1]} rookie rights forfeited
            </div>
          </div>
        )}

        {deepestForfeit && (
          <div className="broadcast-kpi border-amber-400/30">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Deepest Late-Round Forfeit
            </div>
            <div className="mt-2 font-display text-2xl font-extrabold uppercase text-white">
              {deepestForfeit.playerName}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              Rd {deepestForfeit.draftedRound} ({deepestForfeit.draftedSeason}) •{' '}
              {deepestForfeit.managerName}
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="broadcast-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player, manager, or reason..."
            className="w-full rounded-lg border border-white/10 bg-[#090c10] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-emerald-500"
          />
        </div>
        <select
          value={managerFilter}
          onChange={(e) => setManagerFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#090c10] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
        >
          <option value="ALL">All Managers ({lostRookies.length})</option>
          {managers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="broadcast-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-[#111824] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Drafted By</th>
                <th className="px-4 py-3 text-center">Lost Slot</th>
                <th className="px-4 py-3">How Rights Were Lost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-zinc-500">
                    No forfeited rookie keeper rights match your filter.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 120).map((r, i) => (
                  <tr key={`${r.franchiseId}-${r.playerId}-${i}`} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-white">{r.playerName}</div>
                      <div className="text-[11px] text-zinc-500">
                        {r.position} • {r.nflTeam} • Drafted {r.draftedSeason}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-zinc-200">{r.managerName}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                        <KeyRound className="h-3 w-3" /> Rd {r.draftedRound}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-rose-300/90">
                      <span className="inline-flex items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                        {r.disqualificationReason}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
