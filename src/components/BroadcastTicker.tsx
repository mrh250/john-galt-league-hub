import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Flame, Trophy } from 'lucide-react';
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

/** Returns the next Labor Day Sunday at 7:00 PM local time as the default Draft Day target. */
function getNextDraftTarget(): Date {
  const now = new Date();
  const buildLaborDaySunday = (year: number) => {
    const sept1 = new Date(year, 8, 1); // Sept 1
    const dayOfWeek = sept1.getDay(); // 0=Sun..6=Sat
    const daysToMonday = (8 - dayOfWeek) % 7;
    const laborDayMonday = 1 + daysToMonday;
    const laborDaySunday = laborDayMonday - 1;
    return new Date(year, 8, laborDaySunday, 19, 0, 0);
  };
  let target = buildLaborDaySunday(now.getFullYear());
  if (target.getTime() <= now.getTime()) {
    target = buildLaborDaySunday(now.getFullYear() + 1);
  }
  return target;
}

function getCountdownParts(target: Date) {
  const diff = Math.max(0, target.getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return {
    days,
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

export const BroadcastTicker: React.FC<Props> = ({ seasons }) => {
  const draftTarget = useMemo(() => getNextDraftTarget(), []);
  const [countdown, setCountdown] = useState(() => getCountdownParts(draftTarget));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getCountdownParts(draftTarget));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [draftTarget]);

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
    <div className="relative z-20 overflow-hidden border-b border-white/10 bg-[#080b10]/95">
      <div className="flex w-full items-center">
        {/* Pulsing ON AIR Broadcast Beacon */}
        <div className="z-10 flex shrink-0 items-center gap-2 border-r border-white/10 bg-[#080b10] px-2.5 py-2 text-[10px] font-extrabold uppercase tracking-widest text-amber-300 sm:px-3.5">
          <span className="relative flex h-2 w-2">
            <span className="on-air-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
          </span>
          <span className="text-rose-400 sm:hidden">LIVE</span>
          <span className="hidden text-rose-400 sm:inline">ON AIR</span>
          <span className="hidden text-zinc-600 md:inline">•</span>
          <span className="hidden md:inline">League Wire</span>
        </div>

        {/* Scrolling Ticker */}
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
              </div>
            ))}
          </div>
        </div>

        {/* Live Draft Day Countdown Clock */}
        <div
          title={`Countdown to ${draftTarget.getFullYear()} Draft Day (Labor Day Sunday)`}
          className="z-10 flex shrink-0 items-center gap-1.5 border-l border-white/10 bg-[#080b10] px-2.5 py-2 font-mono text-[10px] sm:gap-2 sm:px-3.5 sm:text-[11px]"
        >
          <Clock className="h-3.5 w-3.5 text-emerald-400" />
          <span className="hidden font-bold uppercase tracking-wider text-zinc-400 lg:inline">
            Draft
          </span>
          <span className="flex items-center gap-1 font-extrabold tabular-nums text-white">
            <span className="rounded bg-white/[0.06] px-1 py-0.5 text-emerald-300">
              {countdown.days}d
            </span>
            <span className="hidden rounded bg-white/[0.06] px-1 py-0.5 text-zinc-200 sm:inline">
              {countdown.hours}h
            </span>
            <span className="hidden rounded bg-white/[0.06] px-1 py-0.5 text-zinc-200 sm:inline">
              {countdown.mins}m
            </span>
            <span className="hidden rounded bg-amber-400/15 px-1 py-0.5 text-amber-300 md:inline">
              {countdown.secs}s
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};
