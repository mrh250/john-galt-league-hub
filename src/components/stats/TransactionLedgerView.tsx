import React, { useMemo } from 'react';
import { ArrowLeftRight, Repeat, ShoppingBag, Zap } from 'lucide-react';
import { SeasonDocument } from '../../types/league';

interface Props {
  seasons: SeasonDocument[];
}

export const TransactionLedgerView: React.FC<Props> = ({ seasons }) => {
  const { gmRows, tradePairs, mostActive, waiverKing, tradeShark } = useMemo(() => {
    const gmMap = new Map<
      string,
      {
        franchiseId: string;
        managerName: string;
        seasonsPlayed: number;
        adds: number;
        drops: number;
        trades: number;
      }
    >();
    const pairMap = new Map<string, { a: string; b: string; count: number }>();

    const chronological = [...seasons].sort((a, b) => a.season - b.season);

    for (const s of chronological) {
      const teamToFranchise = new Map<string, { id: string; manager: string }>();
      for (const t of s.teams) {
        teamToFranchise.set(t.teamKey, { id: t.franchiseId, manager: t.managerName });
        const cur = gmMap.get(t.franchiseId) || {
          franchiseId: t.franchiseId,
          managerName: t.managerName,
          seasonsPlayed: 0,
          adds: 0,
          drops: 0,
          trades: 0,
        };
        cur.managerName = t.managerName;
        cur.seasonsPlayed += 1;
        gmMap.set(t.franchiseId, cur);
      }

      for (const tx of s.transactions) {
        if (tx.type === 'trade') {
          const involved = new Set<string>();
          for (const p of tx.players) {
            const src = p.sourceTeamKey ? teamToFranchise.get(p.sourceTeamKey) : undefined;
            const dst = p.destinationTeamKey
              ? teamToFranchise.get(p.destinationTeamKey)
              : undefined;
            if (src) involved.add(src.id);
            if (dst) involved.add(dst.id);
          }
          const ids = Array.from(involved).sort();
          for (const id of ids) {
            const entry = gmMap.get(id);
            if (entry) entry.trades += 1;
          }
          if (ids.length === 2) {
            const pairKey = `${ids[0]}|${ids[1]}`;
            const existing = pairMap.get(pairKey) || {
              a: gmMap.get(ids[0])?.managerName || ids[0],
              b: gmMap.get(ids[1])?.managerName || ids[1],
              count: 0,
            };
            existing.count += 1;
            pairMap.set(pairKey, existing);
          }
        } else {
          const addedTeams = new Set<string>();
          const droppedTeams = new Set<string>();
          for (const p of tx.players) {
            if (p.actionType === 'add' && p.destinationTeamKey) {
              const info = teamToFranchise.get(p.destinationTeamKey);
              if (info) addedTeams.add(info.id);
            }
            if (p.actionType === 'drop' && p.sourceTeamKey) {
              const info = teamToFranchise.get(p.sourceTeamKey);
              if (info) droppedTeams.add(info.id);
            }
          }
          for (const id of addedTeams) {
            const entry = gmMap.get(id);
            if (entry) entry.adds += 1;
          }
          for (const id of droppedTeams) {
            const entry = gmMap.get(id);
            if (entry) entry.drops += 1;
          }
        }
      }
    }

    const rows = Array.from(gmMap.values())
      .map((r) => ({
        ...r,
        totalMoves: r.adds + r.drops + r.trades,
        perSeason: r.seasonsPlayed > 0 ? (r.adds + r.drops + r.trades) / r.seasonsPlayed : 0,
      }))
      .sort((a, b) => b.totalMoves - a.totalMoves);

    const pairs = Array.from(pairMap.values()).sort((a, b) => b.count - a.count);

    return {
      gmRows: rows,
      tradePairs: pairs,
      mostActive: rows[0] || null,
      waiverKing: [...rows].sort((a, b) => b.adds - a.adds)[0] || null,
      tradeShark: [...rows].sort((a, b) => b.trades - a.trades)[0] || null,
    };
  }, [seasons]);

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Front Office Activity
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Waiver Wire &amp; Trade Ledger
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Cumulative waiver adds, roster drops, blockbuster trades, and the most frequent trade
            partners across {seasons.length} seasons.
          </p>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          <div className="broadcast-kpi border-emerald-500/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>Most Active GM</span>
              <Zap className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {mostActive?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-emerald-400">
              {mostActive
                ? `${mostActive.totalMoves.toLocaleString()} Total Moves (${mostActive.perSeason.toFixed(1)}/yr)`
                : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Waiver Wire King</span>
              <ShoppingBag className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {waiverKing?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-sky-300">
              {waiverKing ? `${waiverKing.adds.toLocaleString()} Career Adds` : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Trade Shark</span>
              <Repeat className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {tradeShark?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-amber-300">
              {tradeShark ? `${tradeShark.trades} Completed Trades` : '—'}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="broadcast-card overflow-x-auto xl:col-span-2">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              GM Activity Leaderboard
            </h3>
          </div>
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Franchise</th>
                <th className="px-4 py-3 text-right text-emerald-400">Total Moves</th>
                <th className="px-4 py-3 text-right">Adds</th>
                <th className="px-4 py-3 text-right">Drops</th>
                <th className="px-4 py-3 text-right text-amber-300">Trades</th>
                <th className="px-4 py-3 text-right">Moves / Yr</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {gmRows.map((r, idx) => (
                <tr
                  key={r.franchiseId}
                  className={`transition hover:bg-emerald-500/5 ${
                    idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-white">{r.managerName}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                    {r.totalMoves.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-200">
                    {r.adds.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                    {r.drops.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-amber-300">
                    {r.trades}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-300">
                    {r.perSeason.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="broadcast-card overflow-x-auto">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Most Frequent Trade Partners
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {tradePairs.slice(0, 14).map((pair, idx) => (
              <div
                key={`${pair.a}-${pair.b}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs text-zinc-500">#{idx + 1}</span>
                  <span className="font-semibold text-zinc-200">
                    {pair.a} <span className="text-zinc-500">↔</span> {pair.b}
                  </span>
                </div>
                <span className="rounded bg-amber-400/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                  {pair.count} {pair.count === 1 ? 'trade' : 'trades'}
                </span>
              </div>
            ))}
            {tradePairs.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-zinc-500">
                No completed trades recorded in synced transaction logs.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
