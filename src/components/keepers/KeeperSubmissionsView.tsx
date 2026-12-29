import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { evaluateKeepersClient } from '../../utils/keeperEvaluator';
import { supabase } from '../../lib/supabase';
import { fireBroadcastConfetti } from '../../utils/confetti';

interface Props {
  seasons: SeasonDocument[];
  manualRookieOverrides: Record<string, boolean>;
  userEmail: string;
  userDisplayName: string;
  myFranchiseId: string | null;
  isCommissioner: boolean;
  onRequestClaimTeam?: () => void;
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

interface SubmissionStatusRow {
  franchise_id: string;
  manager_name: string;
  updated_at: string;
}

export const KeeperSubmissionsView: React.FC<Props> = ({
  seasons,
  manualRookieOverrides,
  userEmail,
  userDisplayName,
  myFranchiseId,
  isCommissioner,
  onRequestClaimTeam,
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
    myFranchiseId || profiles[0]?.franchiseId || ''
  );
  const [selectedVet, setSelectedVet] = useState<string>('');
  const [selectedRookies, setSelectedRookies] = useState<Record<string, boolean>>({});
  const [submissions, setSubmissions] = useState<KeeperSubmissionRow[]>([]);
  const [statusList, setStatusList] = useState<SubmissionStatusRow[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [togglingSetting, setTogglingSetting] = useState<'open' | 'reveal' | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (myFranchiseId) {
      setSelectedFranchiseId(myFranchiseId);
    } else if (isCommissioner && !selectedFranchiseId && profiles[0]) {
      setSelectedFranchiseId(profiles[0].franchiseId);
    }
  }, [myFranchiseId, isCommissioner, profiles]);

  const activeProfile = useMemo(() => {
    if (!isCommissioner) {
      if (!myFranchiseId) return null;
      return profiles.find((p) => p.franchiseId === myFranchiseId) || null;
    }
    return profiles.find((p) => p.franchiseId === selectedFranchiseId) || profiles[0] || null;
  }, [isCommissioner, myFranchiseId, profiles, selectedFranchiseId]);

  const loadSubmissions = async () => {
    if (!supabase) return;
    setLoading(true);
    setTableMissing(false);
    setErrorMsg(null);

    const [subsRes, statusRes, settingsRes] = await Promise.all([
      supabase
        .from('keeper_submissions')
        .select('*')
        .eq('target_season', targetSeason)
        .order('updated_at', { ascending: false }),
      supabase.rpc('get_keeper_submission_status', { p_target_season: targetSeason }),
      supabase
        .from('keeper_portal_settings')
        .select('is_open, is_revealed')
        .eq('target_season', targetSeason)
        .maybeSingle(),
    ]);

    if (subsRes.error) {
      if (
        subsRes.error.code === '42P01' ||
        subsRes.error.message.toLowerCase().includes('does not exist')
      ) {
        setTableMissing(true);
      } else {
        setErrorMsg(subsRes.error.message);
      }
    } else if (subsRes.data) {
      setSubmissions(subsRes.data as KeeperSubmissionRow[]);
    }

    if (!statusRes.error && Array.isArray(statusRes.data)) {
      setStatusList(statusRes.data as SubmissionStatusRow[]);
    } else if (!subsRes.error && subsRes.data) {
      setStatusList(
        (subsRes.data as KeeperSubmissionRow[]).map((s) => ({
          franchise_id: s.franchise_id,
          manager_name: s.manager_name,
          updated_at: s.updated_at,
        }))
      );
    }

    if (!settingsRes.error && settingsRes.data) {
      setIsOpen(Boolean(settingsRes.data.is_open));
      setRevealed(Boolean(settingsRes.data.is_revealed));
    } else {
      setIsOpen(false);
      setRevealed(false);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadSubmissions();
  }, [targetSeason, myFranchiseId, isCommissioner]);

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

  const handleToggleOpen = async () => {
    if (!supabase || !isCommissioner) return;
    setTogglingSetting('open');
    setErrorMsg(null);
    const nextOpen = !isOpen;
    const { error } = await supabase.from('keeper_portal_settings').upsert(
      {
        target_season: targetSeason,
        is_open: nextOpen,
        is_revealed: revealed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'target_season' }
    );
    if (error) {
      setErrorMsg(error.message);
    } else {
      setIsOpen(nextOpen);
    }
    setTogglingSetting(null);
  };

  const handleToggleReveal = async () => {
    if (!supabase || !isCommissioner) return;
    setTogglingSetting('reveal');
    setErrorMsg(null);
    const nextReveal = !revealed;
    const { error } = await supabase.from('keeper_portal_settings').upsert(
      {
        target_season: targetSeason,
        is_open: isOpen,
        is_revealed: nextReveal,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'target_season' }
    );
    if (error) {
      setErrorMsg(error.message);
    } else {
      setRevealed(nextReveal);
      if (nextReveal) {
        fireBroadcastConfetti('champion');
      }
      await loadSubmissions();
    }
    setTogglingSetting(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !activeProfile) return;
    if (!isOpen) return;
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
      fireBroadcastConfetti('submit');
      await loadSubmissions();
    }
    setSaving(false);
  };

  const submittedFranchiseIds = useMemo(
    () => new Set(statusList.map((s) => s.franchise_id)),
    [statusList]
  );

  const lockedForCurrentUser = !isOpen;

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Official Draft Day Declarations • {targetSeason}
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Keeper Submission Portal
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Lock in your <strong>Round 2 Veteran Keeper</strong> and any{' '}
              <strong>Eligible Rookie Keepers</strong> for the {targetSeason} draft. Everyone can
              see who has turned in their picks, while the actual players stay sealed until the
              Commissioner triggers Reveal Day.
            </p>
          </div>

          {isCommissioner ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={togglingSetting !== null || tableMissing}
                onClick={handleToggleOpen}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition disabled:opacity-50 ${
                  isOpen
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                }`}
              >
                {isOpen ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {togglingSetting === 'open'
                  ? 'Updating...'
                  : isOpen
                    ? 'Portal Open (Click to Lock)'
                    : 'Portal Locked (Click to Open)'}
              </button>

              <button
                type="button"
                disabled={togglingSetting !== null || tableMissing}
                onClick={handleToggleReveal}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition disabled:opacity-50 ${
                  revealed
                    ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {togglingSetting === 'reveal'
                  ? 'Updating...'
                  : revealed
                    ? 'Re-Seal All Keepers'
                    : 'Reveal All'}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold uppercase tracking-wider ${
                  isOpen
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                }`}
              >
                {isOpen ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {isOpen ? 'Submissions Open' : 'Submissions Locked'}
              </div>
              {revealed && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Eye className="h-4 w-4" />
                  Picks Revealed
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {tableMissing && (
        <div className="broadcast-card border-amber-400/35 bg-amber-500/10 p-5 text-sm text-amber-200">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            One-Time Supabase Table Setup Needed
          </div>
          <p className="mt-2 text-xs leading-relaxed text-amber-100/90">
            Open your Supabase dashboard → <strong>SQL Editor</strong> and run the included{' '}
            <code className="rounded bg-black/40 px-1.5 py-0.5">
              supabase/keeper_window_lock.sql
            </code>{' '}
            script, then refresh this page.
          </p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Submission Form or Locked Notice */}
        <form onSubmit={handleSubmit} className="broadcast-card space-y-5 p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Submit {targetSeason} Keepers
              </h3>
              {isCommissioner && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Crown className="h-3 w-3" /> Commish Mode
                </span>
              )}
              {isCommissioner && !isOpen && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  <Lock className="h-3 w-3" /> Portal Locked
                </span>
              )}
            </div>

            {isCommissioner ? (
              <select
                value={activeProfile?.franchiseId || ''}
                onChange={(e) => setSelectedFranchiseId(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-emerald-500"
              >
                {profiles.map((p) => (
                  <option key={p.franchiseId} value={p.franchiseId} className="bg-[#090c10]">
                    {p.managerName} ({p.teamName})
                    {p.franchiseId === myFranchiseId ? ' — Your Team' : ''}
                  </option>
                ))}
              </select>
            ) : activeProfile ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-semibold text-emerald-200">
                <UserCheck className="h-4 w-4 text-emerald-400" />
                {activeProfile.managerName} ({activeProfile.teamName})
              </div>
            ) : null}
          </div>

          {lockedForCurrentUser ? (
            <div className="rounded-xl border border-white/10 bg-[#090c10]/70 p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
                <CalendarClock className="h-6 w-6" />
              </div>
              <h4 className="mt-4 font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                {targetSeason} Keeper Window Is Locked
              </h4>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
                The Commissioner has locked keeper declarations for now. When it gets closer to the{' '}
                {targetSeason} draft, this portal will unlock so you can submit your Round 2 Veteran
                Keeper and eligible Rookie Keepers.
              </p>
              <p className="mt-3 text-[11px] text-zinc-500">
                You can still preview your eligible players anytime in{' '}
                <strong className="text-zinc-300">Keepers → Keeper Tracker</strong>.
              </p>
            </div>
          ) : !activeProfile ? (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-6 text-center">
              <Lock className="mx-auto h-8 w-8 text-amber-300" />
              <h4 className="mt-3 font-display text-xl font-bold uppercase text-white">
                Link Your Franchise to Submit Keepers
              </h4>
              <p className="mx-auto mt-1 max-w-md text-xs text-zinc-300">
                Keeper submissions are locked to each manager&apos;s own franchise so nobody can
                view or edit another team&apos;s picks. Claim your team first to unlock your ballot.
              </p>
              {onRequestClaimTeam && (
                <button
                  type="button"
                  onClick={onRequestClaimTeam}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400"
                >
                  <UserCheck className="h-4 w-4" />
                  Link My Franchise Now
                </button>
              )}
            </div>
          ) : (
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
                    — No Veteran Keeper (Keep Round 2 Pick) —
                  </option>
                  {activeProfile.veteranCandidates.map((v) => (
                    <option key={v.playerId} value={v.playerName} className="bg-[#090c10]">
                      {v.playerName} ({v.position} • {v.nflTeam}) — Round 2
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
                              {r.position} • Drafted {r.draftedSeason}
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
              League Submissions ({submittedFranchiseIds.size}/{profiles.length})
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {loading ? (
              <div className="p-6 text-center text-xs text-zinc-500">Loading submissions...</div>
            ) : (
              profiles.map((p, idx) => {
                const hasSubmitted = submittedFranchiseIds.has(p.franchiseId);
                const sub = submissions.find((s) => s.franchise_id === p.franchiseId);
                const isOwn = myFranchiseId === p.franchiseId;
                const canSeeDetails = Boolean(sub && (revealed || isOwn || isCommissioner));
                return (
                  <div
                    key={`${p.franchiseId}-${revealed ? 'open' : 'sealed'}`}
                    style={{ '--flip-index': idx } as React.CSSProperties}
                    className={`px-4 py-3 ${isOwn ? 'bg-emerald-500/[0.06]' : ''} ${
                      revealed && hasSubmitted ? 'animate-draft-flip' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{p.managerName}</span>
                        {isOwn && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                            You
                          </span>
                        )}
                      </div>
                      {hasSubmitted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Submitted
                        </span>
                      ) : (
                        <span className="text-[11px] text-zinc-500">
                          {isOpen ? 'Pending' : 'Locked'}
                        </span>
                      )}
                    </div>
                    {hasSubmitted && (
                      <div className="mt-1.5 text-xs text-zinc-400">
                        {canSeeDetails && sub ? (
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
