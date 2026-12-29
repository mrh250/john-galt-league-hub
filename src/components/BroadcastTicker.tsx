import React, { useMemo } from 'react';
import { Flame, Radio, Trophy } from 'lucide-react';
import { SeasonDocument } from '../types/league';
import { buildAllTimeSummaries } from '../utils/statsHelpers';

interface Props {
  seasons: SeasonDocument[];
}

interface TickerItem {
  tag: string;
  text: string;
  accent?: 'gold' | 'emerald' | 'sky';
}

export const BroadcastTicker: React.FC<Props> = ({ seasons }) => {
  const items = useMemo<TickerItem[]>(() => {
    if (seasons.length === 0) return [];
    const summaries = buildAllTimeSummaries(seasons);
    if (summaries.length === 0) return [];

    const chronological = [...seasons].sort((a, b) => a.season - b.season);
    const latest = chronological[chronological.length - 1];
    const champ = latest.teams.find((t) => t.rank === 1 || t.isChampion);

    const fpmLeader = [...summaries].sort((a, b) => b.fpm - a.fpm)[0];
    const maxTitles = Math.max(...summaries.map((s) => s.championships));
    const titleLeaders = summaries
      .filter((s) => s.championships === maxTitles)
      .map((s) => s.managerName);
    const pfLeader = [...summaries].sort((a, b) => b.totalPointsFor - a.totalPointsFor)[0];
    const allPlayLeader = [...summaries].sort((a, b) => b.allPlayWinPct - a.allPlayWinPct)[0];

    let highWeek: { manager: string; score: number; season: number } | null = null;
    for (const s of seasons) {
      for (const t of s.teams) {
        if (!highWeek || t.highWeekScore > highWeek.score) {
          highWeek = { manager: t.managerName, score: t.highWeekScore, season: s.season };
        }
      }
    }

    const list: TickerItem[] = [];
    if (champ) {
      list.push({
        tag: `${latest.season} CHAMP`,
        text: `${champ.managerName} (${champ.teamName})`,
        accent: 'gold',
      });
    }
    list.push({
      tag: 'FPM LEADER',
      text: `${fpmLeader.managerName} — ${fpmLeader.fpm.toFixed(2)} FPM (Avg #${fpmLeader.avgFinish.toFixed(2)})`,
      accent: 'emerald',
    });
    if (maxTitles > 0) {
      list.push({
        tag: 'MOST TITLES',
        text: `${titleLeaders.join(', ')} (${maxTitles}×)`,
        accent: 'gold',
      });
    }
    list.push({
      tag: 'SCORING KING',
      text: `${pfLeader.managerName} — ${pfLeader.totalPointsFor.toLocaleString(undefined, {
        maximumFractionDigits: 1,
      })} Career PF`,
      accent: 'emerald',
    });
    list.push({
      tag: 'ALL-PLAY %',
      text: `${allPlayLeader.managerName} (${(allPlayLeader.allPlayWinPct * 100).toFixed(1)}%)`,
      accent: 'sky',
    });
    if (highWeek && highWeek.score > 0) {
      list.push({
        tag: 'ALL-TIME HIGH WEEK',
        text: `${highWeek.manager} — ${highWeek.score.toFixed(1)} pts (${highWeek.season})`,
        accent: 'gold',
      });
    }
    return list;
  }, [seasons]);

  if (items.length === 0) return null;

  const badgeColor = (accent?: 'gold' | 'emerald' | 'sky') => {
    if (accent === 'gold') return 'bg-amber-400/20 text-amber-300 border-amber-400/40';
    if (accent === 'sky') return 'bg-sky-400/20 text-sky-300 border-sky-400/40';
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  };

  const loopItems = [...items, ...items];

  return (
    <div className="relative overflow-hidden border-b border-white/10 bg-[#080b10]/95">
      <div className="flex w-full items-center">
        <div className="z-10 flex shrink-0 items-center gap-1.5 border-r border-white/10 bg-[#080b10] px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-widest text-amber-300 sm:px-3.5">
          <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
          <span className="sm:hidden">Wire</span>
          <span className="hidden sm:inline">League Wire</span>
        </div>

        <div className="relative flex-1 overflow-hidden py-2">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#080b10] to-transparent sm:w-8" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#080b10] to-transparent sm:w-8" />

          <div className="animate-ticker items-center gap-5 px-3 text-[11px] sm:gap-8 sm:px-4 sm:text-xs">
            {loopItems.map((item, idx) => (
              <div key={idx} className="inline-flex shrink-0 items-center gap-2 sm:gap-2.5">
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${badgeColor(
                    item.accent
                  )}`}
                >
                  {item.accent === 'gold' ? (
                    <Trophy className="h-2.5 w-2.5" />
                  ) : (
                    <Flame className="h-2.5 w-2.5" />
                  )}
                  {item.tag}
                </span>
                <span className="font-medium text-zinc-200">{item.text}</span>
                <span className="text-zinc-700">•</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
