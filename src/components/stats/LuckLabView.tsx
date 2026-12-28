import React, { useMemo, useState } from 'react';
import { CloudLightning, Clover, ShieldAlert, TrendingUp } from 'lucide-react';
import { SeasonDocument } from '../../types/league';
import { buildAllTimeSummaries } from '../../utils/statsHelpers';

interface Props {
  seasons: SeasonDocument[];
}

export const LuckLabView: React.FC<Props> = ({ seasons }) => {
  const [extremeMode, setExtremeMode] = useState<'luckiest' | 'unluckiest'>('luckiest');

  const { careerRows, luckiestSeasons, unluckiestSeasons, toughestSos } = useMemo(() => {
    const summaries = buildAllTimeSummaries(seasons);
    const sosByFranchise = new Map<string, number[]>();
    const allTeamSeasons: Array<{
      season: number;
      managerName: string;
      teamName: string;
      wins: number;
      losses: number;
      expectedWins: number;
      luckIndex: number;
      allPlayWinPct: number;
      sos: number;
    }> = [];

    for (const s of seasons) {
      for (const t of s.teams) {
        const list = sosByFranchise.get(t.franchiseId) || [];
        list.push(t.sosAvgOpponentPts);
        sosByFranchise.set(t.franchiseId, list);
        allTeamSeasons.push({
          season: s.season,
          managerName: t.managerName,
          teamName: t.teamName,
          wins: t.wins,
          losses: t.losses,
          expectedWins: t.expectedWins,
          luckIndex: t.luckIndex,
          allPlayWinPct: t.allPlayWinPct,
          sos: t.sosAvgOpponentPts,
        });
      }
    }

    const career = summaries
      .map((f) => {
        const sosArr = sosByFranchise.get(f.franchiseId) || [];
        const avgSos = sosArr.length ? sosArr.reduce((a, b) => a + b, 0) / sosArr.length : 0;
        const expectedWins = f.totalWins - f.cumulativeLuck;
        return {
          ...f,
          avgSos,
          expectedWins,
        };
      })
      .sort((a, b) => b.cumulativeLuck - a.cumulativeLuck);

    const luckiest = [...allTeamSeasons].sort((a, b) => b.luckIndex - a.luckIndex).slice(0, 12);
    const unluckiest = [...allTeamSeasons].sort((a, b) => a.luckIndex - b.luckIndex).slice(0, 12);
    const hardestSos = [...allTeamSeasons].sort((a, b) => b.sos - a.sos)[0] || null;

    return {
      careerRows: career,
      luckiestSeasons: luckiest,
      unluckiestSeasons: unluckiest,
      toughestSos: hardestSos,
    };
  }, [seasons]);

  const biggestVictim = careerRows[careerRows.length - 1];

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            <TrendingUp className="h-3.5 w-3.5" />
            Schedule &amp; Variance Analytics
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Luck &amp; Schedule Lab
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Separating true roster strength (All-Play Expected Wins) from matchup luck and Strength
            of Schedule across {seasons.length} seasons.
          </p>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="broadcast-kpi border-emerald-500/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>Luckiest Season</span>
              <Clover className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {luckiestSeasons[0]?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-emerald-400">
              {luckiestSeasons[0]
                ? `+${luckiestSeasons[0].luckIndex.toFixed(2)} W (${luckiestSeasons[0].season})`
                : '—'}
            </div>
          </div>

          <div className="broadcast-kpi border-rose-500/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-rose-300">
              <span>Unluckiest Season</span>
              <CloudLightning className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {unluckiestSeasons[0]?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-rose-400">
              {unluckiestSeasons[0]
                ? `${unluckiestSeasons[0].luckIndex.toFixed(2)} W (${unluckiestSeasons[0].season})`
                : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Toughest Schedule (SOS)</span>
              <ShieldAlert className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {toughestSos?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-amber-300">
              {toughestSos ? `${toughestSos.sos.toFixed(1)} Opp/Wk (${toughestSos.season})` : '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Career Schedule Victim</span>
              <CloudLightning className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {biggestVictim?.managerName || '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-rose-400">
              {biggestVictim ? `${biggestVictim.cumulativeLuck.toFixed(2)} Career Net Wins` : '—'}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Career Luck Table */}
        <div className="broadcast-card overflow-x-auto">
          <div className="border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Career Luck &amp; SOS Ledger
            </h3>
          </div>
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Franchise</th>
                <th className="px-4 py-3 text-right">Actual W</th>
                <th className="px-4 py-3 text-right">Expected W</th>
                <th className="px-4 py-3 text-right text-emerald-400">Net Luck</th>
                <th className="px-4 py-3 text-right">Avg SOS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {careerRows.map((f, idx) => (
                <tr
                  key={f.franchiseId}
                  className={`transition hover:bg-emerald-500/5 ${
                    idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-white">{f.managerName}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-200">
                    {f.totalWins}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-sky-300">
                    {f.expectedWins.toFixed(1)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                      f.cumulativeLuck > 0
                        ? 'text-emerald-400'
                        : f.cumulativeLuck < 0
                        ? 'text-rose-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    {f.cumulativeLuck >= 0 ? '+' : ''}
                    {f.cumulativeLuck.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                    {f.avgSos.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Single-Season Extremes */}
        <div className="broadcast-card overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Single-Season Luck Extremes
            </h3>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#090c10] p-1 text-xs">
              <button
                onClick={() => setExtremeMode('luckiest')}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  extremeMode === 'luckiest'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Luckiest
              </button>
              <button
                onClick={() => setExtremeMode('unluckiest')}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  extremeMode === 'unluckiest'
                    ? 'bg-rose-500 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Unluckiest
              </button>
            </div>
          </div>

          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-[#0c1017] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Manager</th>
                <th className="px-4 py-3 text-center">Year</th>
                <th className="px-4 py-3 text-right">Record</th>
                <th className="px-4 py-3 text-right">Exp W</th>
                <th className="px-4 py-3 text-right">Luck</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(extremeMode === 'luckiest' ? luckiestSeasons : unluckiestSeasons).map((row, idx) => (
                <tr
                  key={`${row.season}-${row.managerName}-${idx}`}
                  className={`transition hover:bg-white/[0.02] ${
                    idx % 2 === 1 ? 'bg-white/[0.015]' : ''
                  }`}
                >
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-white">{row.managerName}</div>
                    <div className="text-xs text-zinc-500">{row.teamName}</div>
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono text-xs text-zinc-300">
                    {row.season}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-zinc-200">
                    {row.wins}-{row.losses}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-sky-300">
                    {row.expectedWins.toFixed(1)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                      row.luckIndex >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {row.luckIndex >= 0 ? '+' : ''}
                    {row.luckIndex.toFixed(2)}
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
