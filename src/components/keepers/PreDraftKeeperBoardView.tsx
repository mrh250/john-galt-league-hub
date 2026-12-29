import React, { useEffect, useMemo, useState } from 'react';
import { KeyRound, LayoutGrid, ShieldCheck, Sparkles } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { evaluateKeepersClient } from '../../utils/keeperEvaluator';
import { supabase } from '../../lib/supabase';

interface Props {
  seasons: SeasonDocument[];
  manualRookieOverrides: Record<string, boolean>;
}

interface RevealedSubmission {
  franchise_id: string;
  veteran_player_name: string | null;
  rookie_keepers: Array<{ playerName: string; round: number; position: string }>;
}

const ROUNDS = Array.from({ length: 16 }, (_, i) => i + 1);

export const PreDraftKeeperBoardView: React.FC<Props> = ({
  seasons,
  manualRookieOverrides,
}) => {
  const latestSeason = useMemo(
    () => [...seasons].sort((a, b) => b.season - a.season)[0]?.season || 2026,
    [seasons]
  );
  const targetSeason = latestSeason + 1;

  const profiles = useMemo(
    () => evaluateKeepersClient(seasons, manualRookieOverrides),
    [seasons, manualRookieOverrides]
  );

  const [officialSubs, setOfficialSubs] = useState<RevealedSubmission[]>([]);
  const [isRevealed, setIsRevealed] = useState(false);
  const [mode, setMode] = useState<'projected' | 'official'>('projected');

  useEffect(() => {
    const loadOfficial = async () => {
      if (!supabase) return;
      const [settingsRes, subsRes] = await Promise.all([
        supabase
          .from('keeper_portal_settings')
          .select('is_revealed')
          .eq('target_season', targetSeason)
          .maybeSingle(),
        supabase
          .from('keeper_submissions')
          .select('franchise_id, veteran_player_name, rookie_keepers')
          .eq('target_season', targetSeason),
      ]);

      const rev = Boolean(settingsRes.data?.is_revealed);
      setIsRevealed(rev);
      if (rev && subsRes.data && subsRes.data.length > 0) {
        setOfficialSubs(subsRes.data as RevealedSubmission[]);
        setMode('official');
      }
    };
    loadOfficial();
  }, [targetSeason]);

  // Build slotted keeper map: `${franchiseId}:${round}` -> label[]
  const { slotMap, keptNames, unkeptPool } = useMemo(() => {
    const map = new Map<string, Array<{ name: string; type: 'VET' | 'RK'; pos: string }>>();
    const kept = new Set<string>();

    for (const p of profiles) {
      const sub = mode === 'official'
        ? officialSubs.find((s) => s.franchise_id === p.franchiseId)
        : undefined;

      if (mode === 'official' && sub) {
        if (sub.veteran_player_name) {
          const vetObj = p.veteranCandidates.find((v) => v.playerName === sub.veteran_player_name);
          const key = `${p.franchiseId}:2`;
          map.set(key, [
            ...(map.get(key) || []),
            { name: sub.veteran_player_name, type: 'VET', pos: vetObj?.position || 'VET' },
          ]);
          kept.add(sub.veteran_player_name.toLowerCase());
        }
        for (const rk of sub.rookie_keepers || []) {
          const key = `${p.franchiseId}:${rk.round}`;
          map.set(key, [
            ...(map.get(key) || []),
            { name: rk.playerName, type: 'RK', pos: rk.position || 'RK' },
          ]);
          kept.add(rk.playerName.toLowerCase());
        }
      } else {
        // Projected mode: slot #1 veteran candidate in Rd 2 + all eligible rookie rights in their original rounds
        if (p.veteranCandidates[0]) {
          const v = p.veteranCandidates[0];
          const key = `${p.franchiseId}:2`;
          map.set(key, [...(map.get(key) || []), { name: v.playerName, type: 'VET', pos: v.position }]);
          kept.add(v.playerName.toLowerCase());
        }
        for (const rk of p.rookieRights) {
          const key = `${p.franchiseId}:${rk.draftedRound}`;
          map.set(key, [...(map.get(key) || []), { name: rk.playerName, type: 'RK', pos: rk.position }]);
          kept.add(rk.playerName.toLowerCase());
        }
      }
    }

    // Build unkept players returning to draft pool
    const pool: Array<{ name: string; position: string; nflTeam: string; prevManager: string }> = [];
    for (const p of profiles) {
      for (const v of p.veteranCandidates) {
        if (!kept.has(v.playerName.toLowerCase())) {
          pool.push({
            name: v.playerName,
            position: v.position,
            nflTeam: v.nflTeam,
            prevManager: p.managerName,
          });
        }
      }
    }

    return { slotMap: map, keptNames: kept, unkeptPool: pool };
  }, [profiles, officialSubs, mode]);

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
              Draft Room Prep • {targetSeason}
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Pre-Draft Keeper Board
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Round-by-round visual preview of pre-slotted{' '}
              <strong className="text-amber-300">Round 2 Veterans</strong> and{' '}
              <strong className="text-emerald-300">Rookie Keepers</strong>, plus players returning
              to the {targetSeason} draft pool.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#090c10]/80 p-1">
            <button
              type="button"
              onClick={() => setMode('projected')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                mode === 'projected'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Projected Keepers
            </button>
            <button
              type="button"
              disabled={!isRevealed}
              onClick={() => setMode('official')}
              title={isRevealed ? 'Show official revealed keepers' : 'Unlocks after Reveal Day'}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition disabled:opacity-40 ${
                mode === 'official'
                  ? 'bg-amber-400 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Official Revealed
            </button>
          </div>
        </div>
      </section>

      {/* Round-by-Round Keeper Grid */}
      <div className="broadcast-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              {targetSeason} Slotted Keeper Grid ({keptNames.size} Keepers)
            </h3>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400/80" /> Round 2 VET
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400/80" /> Rookie Keeper
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#111824] text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-3 py-2.5">Rd</th>
                {profiles.map((p) => (
                  <th key={p.franchiseId} className="min-w-[125px] px-2.5 py-2.5 text-white">
                    {p.managerName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {ROUNDS.map((round) => (
                <tr key={round} className={round === 2 ? 'bg-amber-400/[0.04]' : ''}>
                  <td className="px-3 py-2 font-mono font-bold text-zinc-400">
                    R{round}
                    {round === 2 && (
                      <span className="ml-1 text-[9px] text-amber-300">VET</span>
                    )}
                  </td>
                  {profiles.map((p) => {
                    const slotted = slotMap.get(`${p.franchiseId}:${round}`) || [];
                    return (
                      <td key={p.franchiseId} className="px-2 py-1.5 align-top">
                        {slotted.length === 0 ? (
                          <span className="text-[10px] text-zinc-600">Open Pick</span>
                        ) : (
                          <div className="space-y-1">
                            {slotted.map((item, idx) => (
                              <div
                                key={idx}
                                className={`rounded-md border px-2 py-1 font-semibold ${
                                  item.type === 'VET'
                                    ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                }`}
                              >
                                <div className="truncate">{item.name}</div>
                                <div className="flex items-center gap-1 font-mono text-[9px] opacity-80">
                                  <KeyRound className="h-2.5 w-2.5" />
                                  {item.type} • {item.pos}
                                </div>
                              </div>
                            ))}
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
      </div>

      {/* Unkept Players Returning to Draft Pool */}
      <div className="broadcast-card p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-400" />
          <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
            Players Returning to the {targetSeason} Draft Pool ({unkeptPool.length})
          </h3>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          End-of-season {latestSeason} roster players not currently slotted as keepers above.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {unkeptPool.slice(0, 32).map((pl, idx) => (
            <div
              key={`${pl.name}-${idx}`}
              className="flex items-center justify-between rounded-lg border border-white/5 bg-[#090c10]/70 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="truncate font-semibold text-zinc-200">{pl.name}</div>
                <div className="truncate text-[10px] text-zinc-500">
                  Last on {pl.prevManager}
                </div>
              </div>
              <span className="ml-2 shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {pl.position}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
