import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { evaluateKeepersClient } from '../../utils/keeperEvaluator';
import { supabase } from '../../lib/supabase';

interface Props {
  seasons: SeasonDocument[];
  manualRookieOverrides: Record<string, boolean>;
  userEmail: string;
  userDisplayName: string;
}

interface KeeperSubmissionRow {
  id: string;
  target_season: number;
  franchise_id: string;
  manager_name: string;
  veteran_player_name: string | null;
  rookie_keepers: Array<{ playerName: string; round: number; position: string }>;
  submitted_by_email: string;
  updated_at: string;
}

export const KeeperSubmissionsView: React.FC<Props> = ({
  seasons,
  manualRookieOverrides,
  userEmail,
  userDisplayName,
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

  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string>(
    profiles[0]?.franchiseId || ''
  );
  const [selectedVet, setSelectedVet] = useState<string>('');
  const [selectedRookies, setSelectedRookies] = useState<Record<string, boolean>>({});
  const [submissions, setSubmissions] = useState<KeeperSubmissionRow[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeProfile =
    profiles.find((p) => p.franchiseId === selectedFranchiseId) || profiles[0];

  const loadSubmissions = async () => {
    if (!supabase) return;
    setLoading(true);
    setTableMissing(false);
    const { data, error } = await supabase
      .from('keeper_submissions')
      .select('*')
      .eq('target_season', targetSeason)
      .order('updated_at', { ascending: false });

    if (error) {
      if (error.code === '42P01' || error.message.toLowerCase().includes('does not exist')) {
        setTableMissing(true);
      } else {
        setErrorMsg(error.message);
      }
    } else if (data) {
      setSubmissions(data as KeeperSubmissionRow[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSubmissions();
  }, [targetSeason]);

  // Pre-fill existing submission when switching franchise
  useEffect(() => {
    if (!activeProfile) return;
    const existing = submissions.find((s) => s.franchise_id === activeProfile.franchiseId);
    if (existing) {
      setSelectedVet(existing.veteran_player_name || '');
      const map: Record<string, boolean> = {};
      for (const r of existing.rookie_keepers || []) {
        map[r.playerName] = true;
      }
      setSelectedRookies(map);
    } else {
      setSelectedVet('');
      setSelectedRookies({});
    }
  }, [activeProfile?.franchiseId, submissions]);

  const toggleRookie = (playerName: string) => {
    setSelectedRookies((prev) => ({ ...prev, [playerName]: !prev[playerName] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !activeProfile) return;
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const chosenRookies = activeProfile.rookieRights
      .filter((r) => selectedRookies[r.playerName])
      .map((r) => ({
        playerName: r.playerName,
        round: r.draftedRound,
        position: r.position,
      }));

    const { error } = await supabase.from('keeper_submissions').upsert(
      {
        target_season: targetSeason,
        franchise_id: activeProfile.franchiseId,
        manager_name: activeProfile.managerName,
        veteran_player_name: selectedVet || null,
        rookie_keepers: chosenRookies,
        submitted_by_email: userEmail || userDisplayName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'target_season,franchise_id' }
    );

    if (error) {
      setErrorMsg(error.message);
    } else {
      setStatusMsg(`Official ${targetSeason} keepers saved for ${activeProfile.managerName}.`);
      await loadSubmissions();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Official Draft Day Declarations â€¢ {targetSeason}
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Keeper Submission Portal
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Lock in your <strong>Round 2 Veteran Keeper</strong> and any{' '}
              <strong>Eligible Rookie Keepers</strong> for the {targetSeason} draft. Submissions
              stay sealed until reveal day.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
              revealed
                ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {revealed ? 'Hide Picks (Sealed Mode)' : 'Commissioner Reveal All'}
          </button>
        </div>
      </section>

      {tableMissing && (
        <div className="broadcast-card border-amber-400/35 bg-amber-500/10 p-5 text-sm text-amber-200">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            One-Time Supabase Table Setup Needed
          </div>
          <p className="mt-2 text-xs leading-relaxed text-amber-100/90">
            Open your Supabase dashboard â†’ <strong>SQL Editor</strong> and run the included{' '}
            <code className="rounded bg-black/40 px-1.5 py-0.5">
              supabase/keeper_submissions.sql
            </code>{' '}
            script to create the <code className="rounded bg-black/40 px-1.5 py-0.5">keeper_submissions</code>{' '}
            table, then refresh this page.
          </p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="broadcast-card space-y-5 p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              Submit {targetSeason} Keepers
            </h3>
            <select
              value={activeProfile?.franchiseId || ''}
              onChange={(e) => setSelectedFranchiseId(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-emerald-500"
            >
              {profiles.map((p) => (
                <option key={p.franchiseId} value={p.franchiseId} className="bg-[#090c10]">
                  {p.managerName} ({p.teamName})
                </option>
              ))}
            </select>
          </div>

          {activeProfile && (
            <>
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-amber-300">
                  1. Round 2 Veteran Keeper (Choose up to 1)
                </label>
                <select
                  value={selectedVet}
                  onChange={(e) => setSelectedVet(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#090c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                >
                  <option value="" className="bg-[#090c10]">
                    â€” No Veteran Keeper (Keep Round 2 Pick) â€”
                  </option>
                  {activeProfile.veteranCandidates.map((v) => (
                    <option key={v.playerId} value={v.playerName} className="bg-[#090c10]">
                      {v.playerName} ({v.position} â€¢ {v.nflTeam}) â€” Round 2
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-emerald-300">
                  2. Eligible Rookie Keepers (Retained in Original Draft Round)
                </label>
                {activeProfile.rookieRights.length === 0 ? (
                  <p className="rounded-xl border border-white/5 bg-[#090c10]/60 p-4 text-xs text-zinc-500">
                    No active rookie keeper rights on this roster.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeProfile.rookieRights.map((r) => {
                      const checked = Boolean(selectedRookies[r.playerName]);
                      return (
                        <button
                          key={r.playerId}
                          type="button"
                          onClick={() => toggleRookie(r.playerName)}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                            checked
                              ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                              : 'border-white/10 bg-[#090c10]/70 text-zinc-300 hover:border-white/25'
                          }`}
                        >
                          <div>
                            <div className="font-semibold">{r.playerName}</div>
                            <div className="text-xs text-zinc-400">
                              {r.position} â€¢ Drafted {r.draftedSeason}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                            <KeyRound className="h-3 w-3" />
                            Rd {r.draftedRound}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {errorMsg}
                </div>
              )}
              {statusMsg && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                  {statusMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={saving || tableMissing}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-display text-lg font-extrabold uppercase tracking-wider text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {saving ? 'Saving...' : `Lock In ${activeProfile.managerName}'s Keepers`}
              </button>
            </>
          )}
        </form>

        {/* Submission Status Board */}
        <div className="broadcast-card overflow-hidden">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              League Submissions ({submissions.length}/{profiles.length})
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {loading ? (
              <div className="p-6 text-center text-xs text-zinc-500">Loading submissions...</div>
            ) : (
              profiles.map((p) => {
                const sub = submissions.find((s) => s.franchise_id === p.franchiseId);
                const isOwn = sub?.submitted_by_email === userEmail;
                return (
                  <div key={p.franchiseId} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{p.managerName}</span>
                      {sub ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Submitted
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-500">Pending</span>
                      )}
                    </div>
                    {sub && (
                      <div className="mt-1.5 text-xs text-zinc-400">
                        {revealed || isOwn ? (
                          <div className="space-y-1">
                            <div>
                              <span className="text-amber-300">VET (Rd 2):</span>{' '}
                              {sub.veteran_player_name || 'None'}
                            </div>
                            {sub.rookie_keepers && sub.rookie_keepers.length > 0 && (
                              <div>
                                <span className="text-emerald-300">Rookies:</span>{' '}
                                {sub.rookie_keepers
                                  .map((r) => `${r.playerName} (Rd ${r.round})`)
                                  .join(', ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 text-zinc-500">
                            <Lock className="h-3 w-3" /> Sealed until reveal day
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

