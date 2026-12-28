import { RosterPlayer, TeamSeasonStats, WeeklyMatchup } from './types';

interface RawStanding {
  teamKey: string;
  teamName: string;
  managerGuid: string;
  managerName: string;
  rank: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
}

/**
 * Computes full year-by-year advanced team stats from Yahoo standings and weekly matchups:
 * - All-Play W/L/T & Win % (every team vs every other team each regular-season week)
 * - Expected Wins & Luck Index (Actual Wins - Expected Wins)
 * - Strength of Schedule (average opponent points per regular-season game)
 * - Single-week High & Low scores
 */
export function computeSeasonTeamStats(
  season: number,
  standings: RawStanding[],
  matchups: WeeklyMatchup[],
  teamKeyToFranchiseId: Map<string, string>,
  finalRosters: Map<string, RosterPlayer[]>
): TeamSeasonStats[] {
  const regularMatchups = matchups.filter((m) => !m.isPlayoffs && !m.isConsolation);

  // Group scores by week for All-Play calculation
  const scoresByWeek = new Map<number, Array<{ teamKey: string; pts: number }>>();
  const opponentPtsByTeam = new Map<string, number[]>();
  const weeklyPtsByTeam = new Map<string, number[]>();

  for (const m of regularMatchups) {
    if (!scoresByWeek.has(m.week)) scoresByWeek.set(m.week, []);
    scoresByWeek.get(m.week)!.push(
      { teamKey: m.teamAKey, pts: m.teamAPoints },
      { teamKey: m.teamBKey, pts: m.teamBPoints }
    );

    if (!opponentPtsByTeam.has(m.teamAKey)) opponentPtsByTeam.set(m.teamAKey, []);
    if (!opponentPtsByTeam.has(m.teamBKey)) opponentPtsByTeam.set(m.teamBKey, []);
    opponentPtsByTeam.get(m.teamAKey)!.push(m.teamBPoints);
    opponentPtsByTeam.get(m.teamBKey)!.push(m.teamAPoints);

    if (!weeklyPtsByTeam.has(m.teamAKey)) weeklyPtsByTeam.set(m.teamAKey, []);
    if (!weeklyPtsByTeam.has(m.teamBKey)) weeklyPtsByTeam.set(m.teamBKey, []);
    weeklyPtsByTeam.get(m.teamAKey)!.push(m.teamAPoints);
    weeklyPtsByTeam.get(m.teamBKey)!.push(m.teamBPoints);
  }

  const allPlay = new Map<string, { w: number; l: number; t: number }>();
  for (const s of standings) {
    allPlay.set(s.teamKey, { w: 0, l: 0, t: 0 });
  }

  for (const [, weekScores] of scoresByWeek.entries()) {
    for (let i = 0; i < weekScores.length; i++) {
      for (let j = 0; j < weekScores.length; j++) {
        if (i === j) continue;
        const rec = allPlay.get(weekScores[i].teamKey);
        if (!rec) continue;
        if (weekScores[i].pts > weekScores[j].pts) rec.w += 1;
        else if (weekScores[i].pts < weekScores[j].pts) rec.l += 1;
        else rec.t += 1;
      }
    }
  }

  return standings.map((s) => {
    const ap = allPlay.get(s.teamKey) || { w: 0, l: 0, t: 0 };
    const apTotal = ap.w + ap.l + ap.t;
    const allPlayWinPct = apTotal > 0 ? (ap.w + 0.5 * ap.t) / apTotal : 0;
    const totalGames = s.wins + s.losses + s.ties;
    const expectedWins = Number((allPlayWinPct * totalGames).toFixed(2));
    const luckIndex = Number((s.wins - expectedWins).toFixed(2));

    const oppPts = opponentPtsByTeam.get(s.teamKey) || [];
    const sosAvgOpponentPts =
      oppPts.length > 0
        ? Number((oppPts.reduce((a, b) => a + b, 0) / oppPts.length).toFixed(2))
        : 0;

    const wkPts = weeklyPtsByTeam.get(s.teamKey) || [];
    const highWeekScore = wkPts.length > 0 ? Math.max(...wkPts) : 0;
    const lowWeekScore = wkPts.length > 0 ? Math.min(...wkPts) : 0;

    return {
      teamKey: s.teamKey,
      franchiseId: teamKeyToFranchiseId.get(s.teamKey) || s.managerGuid,
      teamName: s.teamName,
      managerName: s.managerName,
      managerGuid: s.managerGuid,
      season,
      rank: s.rank,
      isChampion: s.rank === 1,
      wins: s.wins,
      losses: s.losses,
      ties: s.ties,
      pointsFor: Number(s.pointsFor.toFixed(2)),
      pointsAgainst: Number(s.pointsAgainst.toFixed(2)),
      allPlayWins: ap.w,
      allPlayLosses: ap.l,
      allPlayTies: ap.t,
      allPlayWinPct: Number(allPlayWinPct.toFixed(4)),
      expectedWins,
      luckIndex,
      sosAvgOpponentPts,
      highWeekScore: Number(highWeekScore.toFixed(2)),
      lowWeekScore: Number(lowWeekScore.toFixed(2)),
      finalRoster: finalRosters.get(s.teamKey) || [],
    };
  });
}
