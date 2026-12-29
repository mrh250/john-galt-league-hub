import React, { useMemo, useState } from 'react';
import { LineChart, ScatterChart } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries } from '../../utils/statsHelpers';

interface Props {
  seasons: SeasonDocument[];
}

const SERIES_COLORS = [
  '#10b981', // emerald
  '#fbbf24', // amber
  '#38bdf8', // sky
  '#f43f5e', // rose
  '#a78bfa', // violet
  '#fb923c', // orange
  '#2dd4bf', // teal
  '#e879f9', // fuchsia
  '#84cc16', // lime
  '#60a5fa', // blue
  '#facc15', // yellow
  '#f87171', // red
];

export const ChartsView: React.FC<Props> = ({ seasons }) => {
  const years = useMemo(
    () => [...seasons].map((s) => s.season).sort((a, b) => a - b),
    [seasons]
  );
  const summaries = useMemo(
    () => [...buildAllTimeSummaries(seasons)].sort((a, b) => b.fpm - a.fpm),
    [seasons]
  );

  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [scatterYear, setScatterYear] = useState<number | 'all'>('all');
  const [hoveredDot, setHoveredDot] = useState<{
    label: string;
    pf: number;
    pa: number;
    record: string;
    x: number;
    y: number;
  } | null>(null);

  // Build cumulative rolling FPM series per franchise
  const fpmSeries = useMemo(() => {
    return summaries.map((f, idx) => {
      let runningPts = 0;
      let runningYrs = 0;
      const points: Array<{ year: number; fpm: number; rank: number }> = [];
      for (const y of years) {
        const entry = f.finishBySeason[y];
        if (entry) {
          runningPts += entry.numTeams - entry.rank + 1;
          runningYrs += 1;
          points.push({
            year: y,
            fpm: runningPts / runningYrs,
            rank: entry.rank,
          });
        }
      }
      return {
        franchiseId: f.franchiseId,
        managerName: f.managerName,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        points,
        latestFpm: f.fpm,
      };
    });
  }, [summaries, years]);

  // Build scatter plot points (PF vs PA)
  const scatterData = useMemo(() => {
    if (scatterYear === 'all') {
      return summaries.map((f, idx) => {
        const avgPf = f.seasonsPlayed > 0 ? f.totalPointsFor / f.seasonsPlayed : 0;
        const avgPa = f.seasonsPlayed > 0 ? f.totalPointsAgainst / f.seasonsPlayed : 0;
        return {
          id: f.franchiseId,
          label: f.managerName,
          pf: avgPf,
          pa: avgPa,
          record: `${f.totalWins}-${f.totalLosses}`,
          color: SERIES_COLORS[idx % SERIES_COLORS.length],
        };
      });
    }
    const seasonDoc = seasons.find((s) => s.season === scatterYear);
    if (!seasonDoc) return [];
    return seasonDoc.teams.map((t, idx) => ({
      id: t.franchiseId,
      label: t.managerName,
      pf: t.pointsFor,
      pa: t.pointsAgainst,
      record: `${t.wins}-${t.losses}`,
      color: SERIES_COLORS[idx % SERIES_COLORS.length],
    }));
  }, [scatterYear, summaries, seasons]);

  // SVG dimensions for Line Chart
  const lineW = 860;
  const lineH = 340;
  const padL = 48;
  const padR = 24;
  const padT = 20;
  const padB = 36;
  const plotW = lineW - padL - padR;
  const plotH = lineH - padT - padB;

  const xForYear = (y: number) => {
    if (years.length <= 1) return padL + plotW / 2;
    const idx = years.indexOf(y);
    return padL + (idx / (years.length - 1)) * plotW;
  };
  const yForFpm = (fpm: number) => {
    const clamped = Math.max(1, Math.min(12, fpm));
    return padT + ((12 - clamped) / 11) * plotH;
  };

  // SVG dimensions for Scatter Plot
  const scW = 1040;
  const scH = 520;
  const scPad = 64;
  const pfValues = scatterData.map((d) => d.pf);
  const paValues = scatterData.map((d) => d.pa);
  const minPf = pfValues.length ? Math.min(...pfValues) * 0.95 : 0;
  const maxPf = pfValues.length ? Math.max(...pfValues) * 1.04 : 100;
  const minPa = paValues.length ? Math.min(...paValues) * 0.95 : 0;
  const maxPa = paValues.length ? Math.max(...paValues) * 1.04 : 100;
  const avgPf = pfValues.length ? pfValues.reduce((a, b) => a + b, 0) / pfValues.length : 0;
  const avgPa = paValues.length ? paValues.reduce((a, b) => a + b, 0) / paValues.length : 0;

  const sx = (pf: number) =>
    scPad + ((pf - minPf) / Math.max(1, maxPf - minPf)) * (scW - scPad * 2);
  // Lower PA is better, so put lower PA higher up on the chart
  const sy = (pa: number) =>
    scPad + ((pa - minPa) / Math.max(1, maxPa - minPa)) * (scH - scPad * 2);

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            <LineChart className="h-3.5 w-3.5 text-amber-400" />
            Visual Analytics • {years.length} Seasons
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Charts &amp; Trendlines
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Track rolling Finish Points Metric (FPM) trajectories across league history and inspect
            scoring vs. schedule luck quadrants.
          </p>
        </div>
      </section>

      {/* Chart 1: Rolling FPM Trajectory */}
      <div className="broadcast-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
              Cumulative FPM Trajectory ({years[0]}–{years[years.length - 1]})
            </h3>
            <p className="text-xs text-zinc-400">
              Click any manager pill below to isolate their career curve.
            </p>
          </div>
          {highlightedId && (
            <button
              onClick={() => setHighlightedId(null)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              Show All Franchises
            </button>
          )}
        </div>

        {/* Interactive Legend */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {fpmSeries.map((s) => {
            const active = !highlightedId || highlightedId === s.franchiseId;
            return (
              <button
                key={s.franchiseId}
                onClick={() =>
                  setHighlightedId((cur) => (cur === s.franchiseId ? null : s.franchiseId))
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-white/20 bg-white/[0.06] text-white'
                    : 'border-white/5 bg-transparent text-zinc-500 opacity-50 hover:opacity-80'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.managerName}</span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {s.latestFpm.toFixed(2)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${lineW} ${lineH}`}
            className="h-auto w-full min-w-[640px]"
            role="img"
            aria-label="Cumulative FPM Trajectory Chart"
          >
            {/* Horizontal grid lines */}
            {[2, 4, 6, 8, 10, 12].map((val) => {
              const y = yForFpm(val);
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    x2={lineW - padR}
                    y1={y}
                    y2={y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-zinc-500 font-mono text-[10px]"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* X-axis year labels */}
            {years.map((y) => (
              <text
                key={y}
                x={xForYear(y)}
                y={lineH - 10}
                textAnchor="middle"
                className="fill-zinc-400 font-mono text-[10px]"
              >
                {y}
              </text>
            ))}

            {/* Franchise lines */}
            {fpmSeries.map((s) => {
              const isFocus = !highlightedId || highlightedId === s.franchiseId;
              const d = s.points
                .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xForYear(pt.year)} ${yForFpm(pt.fpm)}`)
                .join(' ');
              return (
                <g key={s.franchiseId} opacity={isFocus ? 1 : 0.14}>
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={highlightedId === s.franchiseId ? 3.5 : 2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {s.points.map((pt) => (
                    <circle
                      key={pt.year}
                      cx={xForYear(pt.year)}
                      cy={yForFpm(pt.fpm)}
                      r={highlightedId === s.franchiseId ? 4.5 : 2.8}
                      fill={s.color}
                    >
                      <title>{`${s.managerName} (${pt.year}): ${pt.fpm.toFixed(2)} FPM (Finished #${pt.rank})`}</title>
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Chart 2: Luck Quadrant Scatter Plot */}
      <div className="broadcast-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ScatterChart className="h-5 w-5 text-emerald-400" />
              <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Scoring vs. Schedule Luck Quadrant
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Right = higher Points For; Top = fewer Points Against (easier schedule).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              onClick={() => setScatterYear('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                scatterYear === 'all'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              All-Time Avg
            </button>
            {[...years].reverse().slice(0, 6).map((y) => (
              <button
                key={y}
                onClick={() => setScatterYear(y)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold transition ${
                  scatterYear === y
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${scW} ${scH}`}
            className="h-auto w-full min-w-[680px]"
            role="img"
            aria-label="Points For vs Points Against Quadrant"
          >
            {/* Outer plot frame */}
            <rect
              x={scPad}
              y={scPad}
              width={scW - scPad * 2}
              height={scH - scPad * 2}
              fill="rgba(9,12,16,0.55)"
              stroke="rgba(255,255,255,0.1)"
              rx={8}
            />

            {/* Average crosshairs */}
            <line
              x1={sx(avgPf)}
              x2={sx(avgPf)}
              y1={scPad}
              y2={scH - scPad}
              stroke="rgba(16,185,129,0.4)"
              strokeDasharray="5 5"
            />
            <line
              x1={scPad}
              x2={scW - scPad}
              y1={sy(avgPa)}
              y2={sy(avgPa)}
              stroke="rgba(251,191,36,0.4)"
              strokeDasharray="5 5"
            />

            {/* Quadrant Labels */}
            <text x={scW - scPad - 12} y={scPad + 22} textAnchor="end" className="fill-emerald-400/70 text-[12px] font-bold uppercase">
              Juggernauts (High PF, Low PA)
            </text>
            <text x={scPad + 12} y={scPad + 22} textAnchor="start" className="fill-sky-400/70 text-[12px] font-bold uppercase">
              Lucky (Low PF, Low PA)
            </text>
            <text x={scW - scPad - 12} y={scH - scPad - 12} textAnchor="end" className="fill-amber-400/70 text-[12px] font-bold uppercase">
              Battle-Tested (High PF, High PA)
            </text>
            <text x={scPad + 12} y={scH - scPad - 12} textAnchor="start" className="fill-rose-400/70 text-[12px] font-bold uppercase">
              Rough Year (Low PF, High PA)
            </text>

            {/* Axis Titles */}
            <text x={scW / 2} y={scH - 16} textAnchor="middle" className="fill-zinc-400 text-[13px] font-semibold">
              Points For (Higher →)
            </text>
            <text
              x={20}
              y={scH / 2}
              textAnchor="middle"
              transform={`rotate(-90 20 ${scH / 2})`}
              className="fill-zinc-400 text-[13px] font-semibold"
            >
              Points Against (Lower ↑)
            </text>

            {/* Points */}
            {scatterData.map((d) => {
              const cx = sx(d.pf);
              const cy = sy(d.pa);
              return (
                <g
                  key={d.id}
                  className="cursor-pointer"
                  onMouseEnter={() =>
                    setHoveredDot({ label: d.label, pf: d.pf, pa: d.pa, record: d.record, x: cx, y: cy })
                  }
                  onMouseLeave={() => setHoveredDot(null)}
                >
                  <circle cx={cx} cy={cy} r={14} fill={d.color} fillOpacity={0.14} />
                  <circle cx={cx} cy={cy} r={8.5} fill={d.color} fillOpacity={0.92} stroke="#090c10" strokeWidth={2} />
                  <text
                    x={cx}
                    y={cy - 14}
                    textAnchor="middle"
                    className="fill-zinc-100 text-[12px] font-semibold"
                  >
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredDot && (
            <div className="mt-2 text-center font-mono text-xs text-zinc-300">
              <strong className="text-white">{hoveredDot.label}</strong> • {hoveredDot.record} •{' '}
              <span className="text-emerald-400">{hoveredDot.pf.toFixed(1)} PF</span> /{' '}
              <span className="text-amber-300">{hoveredDot.pa.toFixed(1)} PA</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
