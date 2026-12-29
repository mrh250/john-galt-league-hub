import React, { useMemo, useState } from 'react';
import { Activity, Award, Crown, Flame, RotateCcw, Sliders, TrendingUp } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { computeEloRatings, computeFpiRankings, FpiWeights } from '../../utils/powerModels';
import { AnimatedNumber } from '../AnimatedNumber';

interface Props {
  seasons: SeasonDocument[];
  myFranchiseId?: string | null;
}

const SERIES_COLORS = [
  '#10b981',
  '#fbbf24',
  '#38bdf8',
  '#f43f5e',
  '#a78bfa',
  '#fb923c',
  '#2dd4bf',
  '#e879f9',
  '#84cc16',
  '#60a5fa',
  '#facc15',
  '#f87171',
];

const DEFAULT_WEIGHTS: FpiWeights = {
  allPlay: 40,
  zScore: 25,
  finish: 20,
  hardware: 15,
};

const PRESETS: Array<{ label: string; weights: FpiWeights }> = [
  { label: 'Balanced (40/25/20/15)', weights: { allPlay: 40, zScore: 25, finish: 20, hardware: 15 } },
  { label: 'Pure Skill (55/35/10/0)', weights: { allPlay: 55, zScore: 35, finish: 10, hardware: 0 } },
  { label: 'Ring Culture (20/15/25/40)', weights: { allPlay: 20, zScore: 15, finish: 25, hardware: 40 } },
];

export const PowerIndexView: React.FC<Props> = ({ seasons, myFranchiseId }) => {
  const [weights, setWeights] = useState<FpiWeights>(DEFAULT_WEIGHTS);
  const [useRecencyDecay, setUseRecencyDecay] = useState<boolean>(false);
  const [highlightedEloId, setHighlightedEloId] = useState<string | null>(null);

  const eloData = useMemo(() => computeEloRatings(seasons), [seasons]);
  const fpiRows = useMemo(
    () => computeFpiRankings(seasons, weights, useRecencyDecay, eloData),
    [seasons, weights, useRecencyDecay, eloData]
  );

  // Compute legacy FPM rank for delta comparison
  const legacyFpmRank = useMemo(() => {
    const sorted = [...fpiRows].sort((a, b) => b.legacyFpm - a.legacyFpm);
    const map = new Map<string, number>();
    sorted.forEach((r, idx) => map.set(r.franchiseId, idx + 1));
    return map;
  }, [fpiRows]);

  const peakEloLeader = useMemo(() => {
    if (eloData.franchises.length === 0) return null;
    return [...eloData.franchises].sort((a, b) => b.peakElo - a.peakElo)[0];
  }, [eloData]);

  const zScoreLeader = useMemo(() => {
    if (fpiRows.length === 0) return null;
    return [...fpiRows].sort((a, b) => b.avgWeeklyZ - a.avgWeeklyZ)[0];
  }, [fpiRows]);

  const totalWeight = Math.max(
    1,
    weights.allPlay + weights.zScore + weights.finish + weights.hardware
  );
  const normW = {
    allPlay: Math.round((weights.allPlay / totalWeight) * 100),
    zScore: Math.round((weights.zScore / totalWeight) * 100),
    finish: Math.round((weights.finish / totalWeight) * 100),
    hardware: Math.round((weights.hardware / totalWeight) * 100),
  };

  // Full-width SVG dimensions for Weekly Elo Trajectory
  const svgW = 1040;
  const svgH = 380;
  const padL = 54;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const { minElo, maxElo, maxIndex } = useMemo(() => {
    let lo = 1400;
    let hi = 1600;
    let mxIdx = 1;
    for (const f of eloData.franchises) {
      for (const pt of f.history) {
        if (pt.rating < lo) lo = pt.rating;
        if (pt.rating > hi) hi = pt.rating;
        if (pt.index > mxIdx) mxIdx = pt.index;
      }
    }
    return {
      minElo: Math.floor((lo - 25) / 50) * 50,
      maxElo: Math.ceil((hi + 25) / 50) * 50,
      maxIndex: Math.max(1, mxIdx),
    };
  }, [eloData]);

  const xForIdx = (idx: number) => padL + (idx / maxIndex) * plotW;
  const yForElo = (elo: number) =>
    padT + ((maxElo - elo) / Math.max(1, maxElo - minElo)) * plotH;

  const yTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let v = minElo; v <= maxElo; v += 50) {
      ticks.push(v);
    }
    return ticks;
  }, [minElo, maxElo]);

  return (
    <div className="space-y-6">
      {/* Broadcast Hero */}
      <section className="broadcast-hero">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <Activity className="h-3.5 w-3.5 text-amber-400" />
              Next-Gen Franchise Analytics • Elo &amp; FPI
            </div>
            <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              Power Index &amp; Elo Lab
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              Two mathematically grounded replacements for legacy FPM: a{' '}
              <strong className="text-emerald-300">0–100 Composite Franchise Power Index</strong>{' '}
              (with live weight sliders and era-adjusted weekly Z-scores) plus a{' '}
              <strong className="text-amber-300">Dynamic Weekly Elo Rating</strong> tracking every
              franchise&apos;s rise, fall, and all-time peak.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#090c10]/85 p-1.5 text-xs">
            <button
              type="button"
              onClick={() => setUseRecencyDecay(false)}
              className={`rounded-lg px-3 py-1.5 font-bold transition ${
                !useRecencyDecay
                  ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              All-Time Equal
            </button>
            <button
              type="button"
              onClick={() => setUseRecencyDecay(true)}
              className={`rounded-lg px-3 py-1.5 font-bold transition ${
                useRecencyDecay
                  ? 'bg-amber-400 text-zinc-950 shadow-md shadow-amber-400/20'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Recency-Weighted (0.85×)
            </button>
          </div>
        </div>

        {/* 4 Headline KPI Cards */}
        {fpiRows.length > 0 && (
          <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="broadcast-kpi champ-gold-shimmer border-amber-400/35">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>#1 Composite FPI</span>
                <Crown className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-white">
                {fpiRows[0].managerName}
              </div>
              <div className="mt-1 font-mono text-xs text-emerald-300">
                <AnimatedNumber value={fpiRows[0].fpi} decimals={1} suffix=" / 100 FPI" />
              </div>
            </div>

            {eloData.franchises[0] && (
              <div className="broadcast-kpi border-emerald-500/30">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <span>#1 Current Elo</span>
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-3xl font-extrabold text-white">
                  {eloData.franchises[0].managerName}
                </div>
                <div className="mt-1 font-mono text-xs text-zinc-300">
                  <AnimatedNumber value={eloData.franchises[0].currentElo} decimals={0} /> Elo (
                  {eloData.franchises[0].currentElo >= 1500 ? '+' : ''}
                  {Math.round(eloData.franchises[0].currentElo - 1500)} vs avg)
                </div>
              </div>
            )}

            {peakEloLeader && (
              <div className="broadcast-kpi border-sky-500/30">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  <span>All-Time Peak Elo</span>
                  <Flame className="h-4 w-4 text-amber-400" />
                </div>
                <div className="mt-2 font-display text-3xl font-extrabold text-white">
                  {peakEloLeader.managerName}
                </div>
                <div className="mt-1 font-mono text-xs text-sky-300">
                  <AnimatedNumber value={peakEloLeader.peakElo} decimals={0} /> Peak (
                  {peakEloLeader.peakSeason} Wk {peakEloLeader.peakWeek})
                </div>
              </div>
            )}

            {zScoreLeader && (
              <div className="broadcast-kpi">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <span>Era-Adjusted Scoring Z</span>
                  <Award className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-3xl font-extrabold text-white">
                  {zScoreLeader.managerName}
                </div>
                <div className="mt-1 font-mono text-xs text-emerald-300">
                  {zScoreLeader.avgWeeklyZ >= 0 ? '+' : ''}
                  <AnimatedNumber value={zScoreLeader.avgWeeklyZ} decimals={2} suffix="σ / week" />
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 1: Interactive 0-100 Composite FPI Model */}
      <div className="broadcast-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-emerald-400" />
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Composite Franchise Power Index (0–100)
              </h3>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Drag the sliders to test different league philosophies—rankings and component bars
              recalculate live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setWeights(p.weights)}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-white"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setWeights(DEFAULT_WEIGHTS)}
              title="Reset weights"
              className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-zinc-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Weight Sliders */}
        <div className="mt-4 grid gap-4 rounded-xl border border-white/10 bg-[#090c10]/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ['allPlay', 'All-Play Win %', 'text-emerald-400', 'accent-emerald-400'],
              ['zScore', 'Weekly Z-Score', 'text-sky-400', 'accent-sky-400'],
              ['finish', 'Normalized Finish', 'text-violet-400', 'accent-violet-400'],
              ['hardware', 'Titles & Hardware', 'text-amber-400', 'accent-amber-400'],
            ] as Array<[keyof FpiWeights, string, string, string]>
          ).map(([key, label, colorClass, accentClass]) => (
            <div key={key}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={colorClass}>{label}</span>
                <span className="font-mono text-white">{normW[key]}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={weights[key]}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                }
                className={`mt-2 w-full cursor-pointer ${accentClass}`}
              />
            </div>
          ))}
        </div>

        {/* FPI Rankings Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Rank / Franchise</th>
                <th className="px-4 py-3 text-right text-emerald-400">FPI (0–100)</th>
                <th className="px-4 py-3 text-left">Component Breakdown</th>
                <th className="px-4 py-3 text-right">All-Play</th>
                <th className="px-4 py-3 text-right">Avg Z</th>
                <th className="px-4 py-3 text-right">Norm Finish</th>
                <th className="px-4 py-3 text-right">Hardware</th>
                <th className="px-4 py-3 text-right">vs FPM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {fpiRows.map((row, idx) => {
                const isOwn = myFranchiseId === row.franchiseId;
                const oldRank = legacyFpmRank.get(row.franchiseId) ?? idx + 1;
                const delta = oldRank - (idx + 1);
                const cAllPlay = (weights.allPlay / totalWeight) * row.allPlayScore;
                const cZ = (weights.zScore / totalWeight) * row.zScorePct;
                const cFin = (weights.finish / totalWeight) * row.finishScore;
                const cHw = (weights.hardware / totalWeight) * row.hardwareScore;

                return (
                  <tr
                    key={row.franchiseId}
                    className={`transition hover:bg-emerald-500/10 ${
                      isOwn ? 'bg-emerald-500/[0.06]' : idx === 0 ? 'bg-amber-400/[0.04]' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                            idx === 0
                              ? 'champ-aura-pulse border border-amber-400/60 bg-amber-400/20 text-amber-300'
                              : idx === 1
                                ? 'border border-zinc-300/40 bg-zinc-300/15 text-zinc-200'
                                : idx === 2
                                  ? 'border border-orange-500/40 bg-orange-500/15 text-orange-300'
                                  : 'text-zinc-500'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-white">
                            <span>{row.managerName}</span>
                            {isOwn && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {row.seasonsPlayed} yrs • {row.championships}{' '}
                            {row.championships === 1 ? 'title' : 'titles'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      <span className="inline-flex rounded-md bg-emerald-500/15 px-2.5 py-0.5 text-base font-extrabold text-emerald-300 ring-1 ring-emerald-500/30">
                        {row.fpi.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex h-2.5 w-44 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          style={{ width: `${cAllPlay}%` }}
                          className="bg-emerald-400 transition-all duration-300"
                          title={`All-Play contribution: ${cAllPlay.toFixed(1)}`}
                        />
                        <div
                          style={{ width: `${cZ}%` }}
                          className="bg-sky-400 transition-all duration-300"
                          title={`Z-Score contribution: ${cZ.toFixed(1)}`}
                        />
                        <div
                          style={{ width: `${cFin}%` }}
                          className="bg-violet-400 transition-all duration-300"
                          title={`Finish contribution: ${cFin.toFixed(1)}`}
                        />
                        <div
                          style={{ width: `${cHw}%` }}
                          className="bg-amber-400 transition-all duration-300"
                          title={`Hardware contribution: ${cHw.toFixed(1)}`}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-300">
                      {row.allPlayScore.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-sky-300">
                      {row.avgWeeklyZ >= 0 ? '+' : ''}
                      {row.avgWeeklyZ.toFixed(2)}σ
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-violet-300">
                      {row.finishScore.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-amber-300">
                      {row.hardwareScore.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">
                      {delta > 0 ? (
                        <span className="font-bold text-emerald-400">▲ +{delta}</span>
                      ) : delta < 0 ? (
                        <span className="font-bold text-rose-400">▼ {delta}</span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Dynamic Fantasy Elo Weekly Trajectory Chart */}
      <div className="broadcast-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              Dynamic Fantasy Elo Trajectory (Week-by-Week)
            </h3>
            <p className="text-xs text-zinc-400">
              1500 baseline • K=24 regular season, K=36 playoffs • log-dampened margin of victory •
              25% offseason mean reversion. Click any manager pill to isolate their curve.
            </p>
          </div>
          {highlightedEloId && (
            <button
              type="button"
              onClick={() => setHighlightedEloId(null)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              Show All Franchises
            </button>
          )}
        </div>

        {/* Interactive Legend */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {eloData.franchises.map((f, idx) => {
            const color = SERIES_COLORS[idx % SERIES_COLORS.length];
            const active = !highlightedEloId || highlightedEloId === f.franchiseId;
            return (
              <button
                key={f.franchiseId}
                type="button"
                onClick={() =>
                  setHighlightedEloId((cur) => (cur === f.franchiseId ? null : f.franchiseId))
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-white/20 bg-white/[0.06] text-white'
                    : 'border-white/5 bg-transparent text-zinc-500 opacity-50 hover:opacity-80'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                <span>{f.managerName}</span>
                <span className="font-mono text-[10px] text-amber-300">
                  {Math.round(f.currentElo)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full min-w-[680px]"
            role="img"
            aria-label="Dynamic Fantasy Elo Weekly Trajectory"
          >
            {/* Horizontal Elo grid lines */}
            {yTicks.map((val) => {
              const y = yForElo(val);
              const isBaseline = val === 1500;
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke={isBaseline ? 'rgba(251,191,36,0.45)' : 'rgba(255,255,255,0.07)'}
                    strokeDasharray={isBaseline ? '6 4' : '4 4'}
                    strokeWidth={isBaseline ? 1.5 : 1}
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    className={`font-mono text-[11px] ${
                      isBaseline ? 'fill-amber-300 font-bold' : 'fill-zinc-500'
                    }`}
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Vertical season dividers */}
            {eloData.seasonStartIndices.map(({ season, index }) => {
              const x = xForIdx(index);
              return (
                <g key={season}>
                  <line
                    x1={x}
                    x2={x}
                    y1={padT}
                    y2={svgH - padB}
                    stroke="rgba(255,255,255,0.06)"
                  />
                  <text
                    x={x + 4}
                    y={svgH - 12}
                    textAnchor="start"
                    className="fill-zinc-400 font-mono text-[11px]"
                  >
                    {season}
                  </text>
                </g>
              );
            })}

            {/* Elo Curves */}
            {eloData.franchises.map((f, idx) => {
              const color = SERIES_COLORS[idx % SERIES_COLORS.length];
              const isFocus = !highlightedEloId || highlightedEloId === f.franchiseId;
              if (f.history.length < 2) return null;
              const d = f.history
                .map((pt, pIdx) => `${pIdx === 0 ? 'M' : 'L'} ${xForIdx(pt.index)} ${yForElo(pt.rating)}`)
                .join(' ');
              const peakPt = f.history.find(
                (pt) => pt.season === f.peakSeason && pt.week === f.peakWeek
              );
              return (
                <g key={f.franchiseId} opacity={isFocus ? 1 : 0.12}>
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={highlightedEloId === f.franchiseId ? 3.2 : 1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {highlightedEloId === f.franchiseId && peakPt && (
                    <g>
                      <circle
                        cx={xForIdx(peakPt.index)}
                        cy={yForElo(peakPt.rating)}
                        r={6}
                        fill={color}
                        stroke="#090c10"
                        strokeWidth={2}
                      />
                      <text
                        x={xForIdx(peakPt.index)}
                        y={yForElo(peakPt.rating) - 10}
                        textAnchor="middle"
                        className="fill-amber-300 font-mono text-[11px] font-bold"
                      >
                        Peak {Math.round(f.peakElo)} ({f.peakSeason} Wk {f.peakWeek})
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Elo Summary Leaderboard */}
        <div className="mt-5 overflow-x-auto border-t border-white/10 pt-4">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-2.5 text-left">Franchise</th>
                <th className="px-4 py-2.5 text-right text-emerald-400">Current Elo</th>
                <th className="px-4 py-2.5 text-right text-amber-300">All-Time Peak</th>
                <th className="px-4 py-2.5 text-right">Career Avg Elo</th>
                <th className="px-4 py-2.5 text-right text-rose-300">All-Time Low</th>
                <th className="px-4 py-2.5 text-right">Games</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {eloData.franchises.map((f) => (
                <tr key={f.franchiseId} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 font-semibold text-white">{f.managerName}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-300">
                    {Math.round(f.currentElo)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-amber-300">
                    {Math.round(f.peakElo)}{' '}
                    <span className="text-[11px] text-zinc-500">
                      ({f.peakSeason} Wk {f.peakWeek})
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-zinc-300">
                    {Math.round(f.avgElo)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-rose-300">
                    {Math.round(f.lowElo)}{' '}
                    <span className="text-[11px] text-zinc-500">
                      ({f.lowSeason} Wk {f.lowWeek})
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-zinc-400">
                    {f.gamesPlayed}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
