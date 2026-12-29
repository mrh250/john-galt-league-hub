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
      'Even in a keeper league, rosters turn over heavily through the draft and free agency. Regressing 25% toward the 1500 average (New Elo = 0.75 × End Elo + 0.25 × 1500) preserves dynasty momentum while preventing an old dominant run from permanently locking a team at the top.',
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

            <div className="rounded-xl border border-white/10 bg-[#090c10]/85 p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
              <div>Expected Win Prob: E_A = 1 / (1 + 10^((R_B - R_A) / 400))</div>
              <div className="mt-1 text-amber-300">
                Rating Update: R_new = R_old + K × M × (Actual - E_A)
              </div>
              <div className="mt-1 text-sky-300">
                Offseason Reversion: R_next = 0.75 × R_end + 0.25 × 1500
              </div>
            </div>

            <ul className="space-y-1.5 text-xs text-zinc-400">
              <li>
                <strong className="text-white">Stakes (K-Factor):</strong>{' '}
                <span className="font-mono text-emerald-300">K = 24</span> in the regular season,{' '}
                <span className="font-mono text-amber-300">K = 36</span> in the playoffs.
              </li>
              <li>
                <strong className="text-white">Margin of Victory (M):</strong>{' '}
                <span className="font-mono text-zinc-200">ln(|ScoreA - ScoreB| + 1) / 3</span>{' '}
                (clamped 0.65× to 2.20×) so blowouts count more without letting one fluke week break
                the scale.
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
              <span className="font-mono font-bold text-emerald-300">0–100</span> scale (and you can
              customize the weights live on the <strong>Power Index &amp; Elo Lab</strong> page):
            </p>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                  <span>All-Play Win %</span>
                  <span className="font-mono">40%</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Schedule-proof weekly win rate against the entire league every Sunday.
                </p>
              </div>

              <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                  <span>Weekly Z-Score</span>
                  <span className="font-mono">25%</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Era-adjusted scoring dominance (standard deviations above weekly league mean).
                </p>
              </div>

              <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-violet-300">
                  <span>Normalized Finish</span>
                  <span className="font-mono">20%</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  (N − Rank) / (N − 1). Always 100 for 1st and 0 for last, regardless of league
                  size.
                </p>
              </div>

              <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>Titles &amp; Hardware</span>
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

      {/* Quick Metric Glossary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="broadcast-kpi">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <Activity className="h-3.5 w-3.5" /> Weekly Z-Score (σ)
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            <span className="font-mono text-zinc-200">(Your Pts − Week Avg) / Week StdDev</span>.
            Normalizes high-scoring and low-scoring eras onto one fair ruler.
          </p>
        </div>

        <div className="broadcast-kpi">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Award className="h-3.5 w-3.5" /> Legacy FPM
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            <span className="font-mono text-zinc-200">Avg(NumTeams − Rank + 1)</span>. Simple
            historical standings score kept on the Leaderboard for reference.
          </p>
        </div>

        <div className="broadcast-kpi">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-300">
            <Scale className="h-3.5 w-3.5" /> Net Luck
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            <span className="font-mono text-zinc-200">Actual Wins − Expected All-Play Wins</span>.
            Measures how many games your schedule gifted (or stole from) you.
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
