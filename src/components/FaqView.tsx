import React, { useState } from 'react';
import {
  Activity,
  Award,
  ChevronDown,
  HelpCircle,
  KeyRound,
  Scale,
  Sliders,
  TrendingUp,
} from 'lucide-react';

interface FaqItem {
  id: string;
  category: 'elo' | 'fpi' | 'metrics' | 'keepers';
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'elo-why',
    category: 'elo',
    question: 'Why use Elo instead of just Win-Loss record?',
    answer:
      'Win-Loss treats beating the #1 juggernaut by 45 points in the playoffs the same as sneaking past the last-place team by 0.8 points in Week 3. Elo weighs opponent strength, margin of victory, and playoff stakes so your rating reflects true weekly dominance.',
  },
  {
    id: 'elo-reversion',
    category: 'elo',
    question: 'Why does Elo regress 25% toward 1500 every offseason?',
    answer:
      'Even in a keeper league, rosters turn over heavily through the draft and free agency. Regressing 25% toward the 1500 average preserves dynasty momentum while preventing an old dominant run from permanently locking a team at the top.',
  },
  {
    id: 'elo-peak',
    category: 'elo',
    question: 'What does "All-Time Peak Elo" measure?',
    answer:
      'Peak Elo captures the single highest weekly rating a franchise has ever reached—essentially answering "who built the most unstoppable squad in league history?" even if they later rebuilt.',
  },
  {
    id: 'fpi-why',
    category: 'fpi',
    question: 'How is Composite FPI (0–100) better than legacy FPM?',
    answer:
      'Legacy FPM (Finish Points Metric) only looks at final standings, which rewards larger league sizes with more points and gets skewed by single-week playoff upsets. FPI blends schedule-proof scoring (All-Play % and Weekly Z-Score) with size-normalized finishes and championship hardware.',
  },
  {
    id: 'fpi-recency',
    category: 'fpi',
    question: 'What does the "Recency-Weighted (0.85×)" toggle do?',
    answer:
      'In All-Time Equal mode, a season from 10 years ago counts the same as last season. Switching to Recency-Weighted multiplies each season back by 0.85 (so last year is 1.00×, 2 years ago is 0.85×, 3 years ago is 0.72×), highlighting who runs the league in the modern era.',
  },
  {
    id: 'z-score',
    category: 'metrics',
    question: 'What is an Era-Adjusted Weekly Z-Score (σ)?',
    answer:
      'Scoring environments shift across NFL eras and rule tweaks. Each week, we compute the league average score and standard deviation, then measure how many standard deviations above or below average you scored that week. A career average of +0.40σ means you consistently outscore the field regardless of era or schedule.',
  },
  {
    id: 'all-play-luck',
    category: 'metrics',
    question: 'How are All-Play Win % and Net Luck calculated?',
    answer:
      'All-Play Win % simulates playing every other team in the league every single week (e.g., finishing 3rd-highest out of 12 teams goes 9–2 that week). Net Luck is simply your Actual Wins minus your Expected All-Play Wins: positive means favorable matchups, negative means you ran into buzzsaws.',
  },
  {
    id: 'keepers-sealed',
    category: 'keepers',
    question: 'Why are other managers’ keeper picks hidden in the Submission Portal?',
    answer:
      'To keep draft strategy fair, everyone can see who has turned in their keepers (Submitted vs. Pending), while the actual player names stay sealed at the database level until the Commissioner flips Reveal Day.',
  },
  {
    id: 'keepers-rookie-loss',
    category: 'keepers',
    question: 'Why did a drafted rookie lose keeper eligibility?',
    answer:
      'Rookie keeper rights (retained at original drafted round) require continuous ownership from draft day through the end of each season. If a rookie is ever dropped to waivers or traded to another franchise, their rookie keeper right is permanently forfeited.',
  },
];

/** Clean textbook-style stacked math fraction */
const Frac: React.FC<{ num: React.ReactNode; den: React.ReactNode; small?: boolean }> = ({
  num,
  den,
  small = false,
}) => (
  <span
    className={`inline-flex flex-col items-center align-middle leading-none ${
      small ? 'mx-0.5 text-[0.78em]' : 'mx-1'
    }`}
  >
    <span className="w-full border-b border-current px-1.5 pb-1 text-center">{num}</span>
    <span className="w-full px-1.5 pt-1 text-center">{den}</span>
  </span>
);

/** Italicized mathematical variable with optional subscript */
const Var: React.FC<{ sym: string; sub?: string; className?: string }> = ({
  sym,
  sub,
  className = '',
}) => (
  <span className={`font-serif italic ${className}`}>
    {sym}
    {sub && <sub className="ml-[1px] not-italic text-[0.68em] opacity-85">{sub}</sub>}
  </span>
);

export const FaqView: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>('elo-why');

  return (
    <div className="space-y-6">
      {/* Broadcast Hero */}
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-sky-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
            <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
            Analytics Guide &amp; League Reference
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            FAQ &amp; Methodology
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Plain-English explanations and exact formulas behind the{' '}
            <strong className="text-emerald-300">Composite Franchise Power Index (FPI)</strong>,{' '}
            <strong className="text-amber-300">Dynamic Fantasy Elo</strong>, Weekly Z-Scores, and
            Keeper Portal mechanics.
          </p>
        </div>
      </section>

      {/* Formula Showcase Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Elo Card */}
        <div className="broadcast-card broadcast-card-lift p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10">
              <TrendingUp className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Dynamic Fantasy Elo
              </h3>
              <p className="text-xs text-zinc-400">Week-by-week head-to-head power rating</p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-sm text-zinc-300">
            <p>
              Adapted from Chess and FiveThirtyEight&apos;s NFL Elo model. Every franchise starts at{' '}
              <span className="font-mono font-bold text-amber-300">1500</span> and updates after
              every non-consolation matchup:
            </p>

            {/* Typeset Equation Block */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#090c10]/90 p-4 font-serif text-base text-zinc-100">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-3">
                <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Expected Win Prob.
                </span>
                <div className="flex items-center text-emerald-300">
                  <Var sym="E" sub="A" />
                  <span className="mx-2">=</span>
                  <Frac
                    num="1"
                    den={
                      <span className="inline-block pt-2 leading-normal">
                        1 + 10
                        <sup className="relative -top-[0.65em] ml-0.5 inline-block text-[0.72em] leading-none">
                          (<Var sym="R" sub="B" /> − <Var sym="R" sub="A" />)/400
                        </sup>
                      </span>
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-3">
                <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Weekly Update
                </span>
                <div className="flex items-center text-amber-300">
                  <Var sym="R" sub="new" />
                  <span className="mx-2">=</span>
                  <Var sym="R" sub="old" />
                  <span className="mx-1.5">+</span>
                  <Var sym="K" />
                  <span className="mx-1">·</span>
                  <Var sym="M" />
                  <span className="mx-1">·</span>
                  <span>
                    (<Var sym="S" sub="A" /> − <Var sym="E" sub="A" />)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-3">
                <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Margin Multiplier
                </span>
                <div className="flex items-center text-zinc-200">
                  <Var sym="M" />
                  <span className="mx-2">=</span>
                  <Frac
                    num={
                      <span>
                        ln(|Score<sub>A</sub> − Score<sub>B</sub>| + 1)
                      </span>
                    }
                    den="3"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Offseason Reversion
                </span>
                <div className="flex items-center text-sky-300">
                  <Var sym="R" sub="next" />
                  <span className="mx-2">=</span>
                  <span>0.75</span>
                  <span className="mx-1">·</span>
                  <Var sym="R" sub="end" />
                  <span className="mx-1.5">+</span>
                  <span>0.25 · 1500</span>
                </div>
              </div>
            </div>

            <ul className="space-y-1.5 text-xs text-zinc-400">
              <li>
                <strong className="text-white">Stakes (K-Factor):</strong>{' '}
                <span className="font-mono text-emerald-300">K = 24</span> in the regular season,{' '}
                <span className="font-mono text-amber-300">K = 36</span> in the playoffs.
              </li>
              <li>
                <strong className="text-white">Dampened Blowouts:</strong>{' '}
                <Var sym="M" className="text-zinc-200" /> is clamped between{' '}
                <span className="font-mono text-zinc-200">0.65×</span> and{' '}
                <span className="font-mono text-zinc-200">2.20×</span> so big wins matter without
                letting one fluke week break the scale.
              </li>
              <li>
                <strong className="text-white">Reading the scale:</strong> 1500 is league average,
                1600+ is a powerhouse contender, and 1675+ is historic dynasty territory.
              </li>
            </ul>
          </div>
        </div>

        {/* Composite FPI Card */}
        <div className="broadcast-card broadcast-card-lift p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/10">
              <Sliders className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Composite FPI (0–100)
              </h3>
              <p className="text-xs text-zinc-400">
                Balanced process + hardware career index (default weights)
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-sm text-zinc-300">
            <p>
              FPI combines four complementary pillars on a unified{' '}
              <span className="font-mono font-bold text-emerald-300">0–100</span> scale (customizable
              live via sliders on the <strong>Power Index &amp; Elo Lab</strong> page):
            </p>

            {/* Master FPI Equation Box */}
            <div className="rounded-xl border border-white/10 bg-[#090c10]/90 p-4 text-center font-serif text-base text-zinc-100">
              <div className="flex flex-wrap items-center justify-center gap-1 leading-relaxed">
                <span className="font-semibold text-white">
                  FPI<sub className="text-[0.68em]">i</sub>
                </span>
                <span className="mx-1">=</span>
                <span className="text-emerald-300">
                  0.40·AP<sub className="text-[0.68em]">i</sub>
                </span>
                <span>+</span>
                <span className="text-sky-300">
                  0.25·Φ(<span className="overline">Z</span>
                  <sub className="text-[0.68em]">i</sub>)
                </span>
                <span>+</span>
                <span className="text-violet-300">
                  0.20·Fin<sub className="text-[0.68em]">i</sub>
                </span>
                <span>+</span>
                <span className="text-amber-300">
                  0.15·HW<sub className="text-[0.68em]">i</sub>
                </span>
              </div>
              <div className="mt-2 font-sans text-[10px] uppercase tracking-wider text-zinc-500">
                Each pillar is scaled to 0–100; optional recency decay applies λ = 0.85
                <sup>Y_now − y</sup> per season
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span>All-Play Win % (AP)</span>
                  <span className="font-mono">40%</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Schedule-proof weekly win rate against the entire league every Sunday.
                </p>
              </div>

              <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                  <span>Weekly Z-Score Φ(Z̄)</span>
                  <span className="font-mono">25%</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Normal-CDF percentile of your era-adjusted weekly scoring dominance.
                </p>
              </div>

              <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-violet-300">
                  <span>Normalized Finish (Fin)</span>
                  <span className="font-mono">20%</span>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-zinc-300">
                  <span className="font-serif text-violet-200">
                    <Frac num={<span>N − Rank</span>} den={<span>N − 1</span>} small />
                  </span>
                  <span className="text-zinc-400">— 100 for 1st, 0 for last.</span>
                </div>
              </div>

              <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>Titles &amp; Hardware (HW)</span>
                  <span className="font-mono">15%</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Weighted credit for championships (1.0), 2nd (0.55), 3rd (0.30), and playoffs
                  (0.15).
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Metric Glossary Strip with Typeset Equations */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="broadcast-kpi">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <Activity className="h-3.5 w-3.5" /> Weekly Z-Score (σ)
          </div>
          <div className="mt-2.5 flex items-center justify-center rounded-lg border border-white/10 bg-[#090c10]/80 py-2 font-serif text-sm text-emerald-200">
            <Var sym="Z" sub="i,w" />
            <span className="mx-1.5">=</span>
            <Frac
              num={
                <span>
                  Score<sub>i,w</sub> − μ<sub>w</sub>
                </span>
              }
              den={
                <span>
                  σ<sub>w</sub>
                </span>
              }
              small
            />
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Standardizes every weekly score against that week&apos;s league mean and spread.
          </p>
        </div>

        <div className="broadcast-kpi">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Award className="h-3.5 w-3.5" /> Legacy FPM
          </div>
          <div className="mt-2.5 flex items-center justify-center rounded-lg border border-white/10 bg-[#090c10]/80 py-2.5 font-serif text-sm text-amber-200">
            <span>
              FPM = Avg(
              <Var sym="N" /> − Rank + 1)
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Simple historical finish-points average kept on the Leaderboard for reference.
          </p>
        </div>

        <div className="broadcast-kpi">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-300">
            <Scale className="h-3.5 w-3.5" /> Net Luck
          </div>
          <div className="mt-2.5 flex items-center justify-center rounded-lg border border-white/10 bg-[#090c10]/80 py-2.5 font-serif text-sm text-sky-200">
            <span>
              Luck = <Var sym="W" sub="actual" /> − <Var sym="W" sub="expected" />
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Actual wins minus Expected All-Play wins—games your schedule gifted or stole.
          </p>
        </div>
      </div>

      {/* Interactive Q&A Accordion */}
      <div className="broadcast-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Frequently Asked Questions
            </h3>
          </div>
          <span className="text-xs text-zinc-500">Click any question to expand</span>
        </div>

        <div className="divide-y divide-white/5">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId((cur) => (cur === item.id ? null : item.id))}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-white/[0.03]"
                >
                  <span className="text-sm font-semibold text-white">{item.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-emerald-400' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs leading-relaxed text-zinc-300">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};