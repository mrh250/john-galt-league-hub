import React from 'react';
import { CheckCircle2, Database, RefreshCw, Terminal } from 'lucide-react';
import { SeasonDocument } from '../types/league';

interface Props {
  dataSource: 'demo' | 'live';
  syncedAt: string | null;
  seasons: SeasonDocument[];
}

export const SyncStatusPanel: React.FC<Props> = ({ dataSource, syncedAt, seasons }) => {
  const years = [...seasons].map((s) => s.season).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <section className="broadcast-hero">
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            <RefreshCw className="h-3.5 w-3.5" />
            Data Pipeline &amp; Archive Health
          </div>
          <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Sync Status
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            Inspect loaded Yahoo Fantasy seasons, rookie auto-tagging status, and static JSON
            refresh instructions.
          </p>
        </div>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          <div className="broadcast-kpi border-emerald-500/25">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <span>Active Data Source</span>
              <Database className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {dataSource === 'live' ? 'Live Yahoo Archive' : 'Demo Mode'}
            </div>
            <div className="mt-1 font-mono text-xs text-zinc-400">
              {syncedAt ? `Last synced: ${new Date(syncedAt).toLocaleString()}` : 'Static JSON bundle'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Seasons Loaded</span>
              <CheckCircle2 className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold text-white">
              {seasons.length} Seasons
            </div>
            <div className="mt-1 font-mono text-xs text-amber-300">
              {years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : years[0] || '—'}
            </div>
          </div>

          <div className="broadcast-kpi">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Annual Refresh</span>
              <Terminal className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-extrabold text-white">
              Static JSON + Scripts
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              Export → tag rookies → backfill teams → push
            </div>
          </div>
        </div>
      </section>

      <div className="broadcast-card p-6">
        <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
          Loaded Seasons ({seasons.length})
        </h3>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[...seasons]
            .sort((a, b) => b.season - a.season)
            .map((s) => (
              <div
                key={s.season}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090c10]/70 px-3.5 py-2.5"
              >
                <div>
                  <div className="font-mono text-sm font-bold text-white">{s.season}</div>
                  <div className="text-[11px] text-zinc-400">
                    {s.teams.length} teams • {s.draftPicks.length} picks
                  </div>
                </div>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                  OK
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
