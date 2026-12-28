import React, { useState } from 'react';
import { CheckCircle2, Clock, Crown, Shield, UserCheck, X, XCircle } from 'lucide-react';
import {
  FranchiseMember,
  approveFranchiseMember,
  rejectFranchiseMember,
  requestFranchiseClaim,
} from '../lib/franchiseMember';

export interface FranchiseOption {
  franchiseId: string;
  managerName: string;
  teamName: string;
}

interface ClaimProps {
  userEmail: string;
  franchises: FranchiseOption[];
  approvedFranchiseIds: string[];
  myMember: FranchiseMember | null;
  onUpdated: () => Promise<void>;
}

export const ClaimFranchiseBanner: React.FC<ClaimProps> = ({
  userEmail,
  franchises,
  approvedFranchiseIds,
  myMember,
  onUpdated,
}) => {
  const approvedSet = new Set(approvedFranchiseIds);
  const available = franchises.filter((f) => !approvedSet.has(f.franchiseId));

  const [selectedId, setSelectedId] = useState<string>(available[0]?.franchiseId || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pending state: user already submitted a request and is waiting for Commissioner approval
  if (myMember && myMember.status === 'pending') {
    return (
      <div className="mb-6 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-950/60 via-[#0e151f]/90 to-zinc-950/80 p-5 shadow-xl shadow-black/40 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
                  Pending Commissioner Approval
                </h3>
                <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Awaiting Review
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-300">
                Your request to link <span className="font-mono text-amber-200">{userEmail}</span> to{' '}
                <strong className="text-white">{myMember.manager_name}</strong> has been sent to the
                Commissioner. Once approved, refresh this page to unlock the full league archive and
                your Keeper Submission Portal.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onUpdated}
            className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:bg-white/10"
          >
            Check Status
          </button>
        </div>
      </div>
    );
  }

  if (myMember?.status === 'approved' || available.length === 0) return null;

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = available.find((f) => f.franchiseId === selectedId);
    if (!chosen) return;
    setSaving(true);
    setError(null);
    const res = await requestFranchiseClaim(userEmail, chosen.franchiseId, chosen.managerName);
    if (res.error) {
      setError(res.error);
      setSaving(false);
      return;
    }
    await onUpdated();
    setSaving(false);
  };

  return (
    <div className="mb-6 rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-emerald-950/70 via-[#0e151f]/90 to-amber-950/40 p-5 shadow-xl shadow-black/40 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
                Request Your Franchise
              </h3>
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Commish Approval Required
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-300">
              Select your team to link <span className="font-mono text-emerald-300">{userEmail}</span>.
              Once the Commissioner approves your request, you&apos;ll unlock full league stats and
              your private Keeper Submission Portal.
            </p>
          </div>
        </div>

        <form onSubmit={handleRequest} className="flex flex-wrap items-center gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-emerald-400"
          >
            {available.map((f) => (
              <option key={f.franchiseId} value={f.franchiseId} className="bg-[#090c10]">
                {f.managerName} ({f.teamName})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving || !selectedId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {saving ? 'Sending...' : 'Request Access'}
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

interface ApprovalsProps {
  pendingMembers: FranchiseMember[];
  onUpdated: () => Promise<void>;
}

export const CommissionerApprovalsBanner: React.FC<ApprovalsProps> = ({
  pendingMembers,
  onUpdated,
}) => {
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || pendingMembers.length === 0) return null;

  const handleApprove = async (email: string) => {
    setBusyEmail(email);
    setError(null);
    const res = await approveFranchiseMember(email);
    if (res.error) setError(res.error);
    await onUpdated();
    setBusyEmail(null);
  };

  const handleReject = async (email: string) => {
    setBusyEmail(email);
    setError(null);
    const res = await rejectFranchiseMember(email);
    if (res.error) setError(res.error);
    await onUpdated();
    setBusyEmail(null);
  };

  return (
    <div className="mb-6 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-amber-950/50 via-[#101620]/95 to-emerald-950/40 p-4 shadow-xl shadow-black/50 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Crown className="h-5 w-5 text-amber-400" />
          <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
            Pending Franchise Claims ({pendingMembers.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          title="Hide for now"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#090c10]/70">
        {pendingMembers.map((m) => (
          <div key={m.email} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-white">
                {m.manager_name}{' '}
                <span className="font-mono text-xs font-normal text-zinc-400">({m.email})</span>
              </div>
              <div className="text-[11px] text-amber-300/90">
                Requested access to claim this franchise
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyEmail === m.email}
                onClick={() => handleApprove(m.email)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                type="button"
                disabled={busyEmail === m.email}
                onClick={() => handleReject(m.email)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
          {error}
        </div>
      )}
    </div>
  );
};
