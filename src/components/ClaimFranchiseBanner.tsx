import React, { useState } from 'react';
import { CheckCircle2, Shield, UserCheck, X } from 'lucide-react';
import { FranchiseMember, claimFranchiseForUser } from '../lib/franchiseMember';

export interface FranchiseOption {
  franchiseId: string;
  managerName: string;
  teamName: string;
}

interface Props {
  userEmail: string;
  franchises: FranchiseOption[];
  claimedMembers: FranchiseMember[];
  onClaimed: () => Promise<void>;
  onDismiss: () => void;
}

export const ClaimFranchiseBanner: React.FC<Props> = ({
  userEmail,
  franchises,
  claimedMembers,
  onClaimed,
  onDismiss,
}) => {
  const claimedIds = new Set(claimedMembers.map((m) => m.franchise_id));
  const unclaimed = franchises.filter((f) => !claimedIds.has(f.franchiseId));

  const [selectedId, setSelectedId] = useState<string>(unclaimed[0]?.franchiseId || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (unclaimed.length === 0) return null;

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = unclaimed.find((f) => f.franchiseId === selectedId);
    if (!chosen) return;
    setSaving(true);
    setError(null);
    const res = await claimFranchiseForUser(userEmail, chosen.franchiseId, chosen.managerName);
    if (res.error) {
      setError(res.error);
      setSaving(false);
      return;
    }
    await onClaimed();
    setSaving(false);
  };

  return (
    <div className="mb-6 rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-emerald-950/70 via-[#0e151f]/90 to-amber-950/40 p-4 shadow-xl shadow-black/40 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                Link Your Franchise
              </h3>
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                One-Time Setup
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-300">
              Tie <span className="font-mono text-emerald-300">{userEmail}</span> to your team to
              personalize stats and unlock your private Keeper Submission Portal.
            </p>
          </div>
        </div>

        <form onSubmit={handleClaim} className="flex flex-wrap items-center gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-emerald-400"
          >
            {unclaimed.map((f) => (
              <option key={f.franchiseId} value={f.franchiseId} className="bg-[#090c10]">
                {f.managerName} ({f.teamName})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving || !selectedId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {saving ? 'Linking...' : 'Claim Team'}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            title="Dismiss for now"
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </form>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
};
