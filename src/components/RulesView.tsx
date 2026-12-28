import React from 'react';
import { BookOpen, Calculator, KeyRound, ShieldCheck, Trophy } from 'lucide-react';

// Edit league payout / draft notes here anytime
const LEAGUE_DETAILS = {
  founded: 2013,
  veteranKeeperRound: 2,
  draftRounds: 16,
  buyInNote: 'Customize league buy-in and payout split in src/components/RulesView.tsx.',
};

export const RulesView: React.FC = () => {
  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <BookOpen className="h-3.5 w-3.5" />
            Official League Constitution • Est. {LEAGUE_DETAILS.founded}
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Rules &amp; Keeper Constitution
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            The governing keeper rules, draft slot mechanics, and Finish Points Metric (FPM)
            methodology for <strong>John Galt is a Keeper</strong>.
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="broadcast-card space-y-3 p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              1. Veteran Keeper Rule (Round {LEAGUE_DETAILS.veteranKeeperRound})
            </h3>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <li>
              • Each franchise may designate <strong>1 Veteran Keeper</strong> ahead of the draft.
            </li>
            <li>
              • The veteran keeper must be pulled from the franchise&apos;s{' '}
              <strong>final end-of-season roster</strong> from the prior year.
            </li>
            <li>
              • Every veteran keeper strictly occupies the franchise&apos;s{' '}
              <strong className="text-amber-300">Round 2 (VET)</strong> draft slot.
            </li>
            <li>
              • Franchises may opt out of keeping a veteran and draft normally in Round 2.
            </li>
          </ul>
        </div>

        <div className="broadcast-card space-y-3 p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
              <KeyRound className="h-5 w-5" />
            </div>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              2. Rookie Keeper Rights
            </h3>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <li>
              • Any <strong>NFL rookie drafted</strong> by a franchise retains keeper eligibility in
              the <strong className="text-emerald-300">exact round they were originally drafted</strong>.
            </li>
            <li>
              • Rookie keeper rights can be retained <strong>indefinitely across future seasons</strong>{' '}
              as long as the player remains continuously rostered by the drafting franchise.
            </li>
            <li>
              • If a rookie keeper is ever <strong>dropped or traded</strong>, their rookie keeper
              rights are permanently forfeited (they may still be kept as a Round 2 Veteran if on a
              team&apos;s final roster).
            </li>
          </ul>
        </div>

        <div className="broadcast-card space-y-3 p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-300">
              <Calculator className="h-5 w-5" />
            </div>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              3. Finish Points Metric (FPM)
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            FPM measures long-term franchise excellence across seasons (even as league size changes
            between 12 teams and 10 teams). In any season with <em>N</em> teams, 1st place earns{' '}
            <strong>N points</strong>, 2nd earns <strong>N − 1</strong>, down to last place earning{' '}
            <strong>1 point</strong>. Career FPM is the average finish points earned per season
            played.
          </p>
        </div>

        <div className="broadcast-card space-y-3 p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-500/15 text-purple-300">
              <Trophy className="h-5 w-5" />
            </div>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              4. Draft Format &amp; Payouts
            </h3>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">
            <li>
              • Standard <strong>{LEAGUE_DETAILS.draftRounds}-round</strong> snake draft with Round
              2 reserved for Veteran Keepers and original draft rounds locked for Rookie Keepers.
            </li>
            <li>
              • Franchise handoffs are tracked continuously in the All-Time Record Book via{' '}
              <code className="text-zinc-400">franchise-lineage.json</code>.
            </li>
            <li className="text-xs italic text-zinc-400">{LEAGUE_DETAILS.buyInNote}</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
