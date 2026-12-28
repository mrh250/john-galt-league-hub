import { AllTimeFranchiseSummary, SeasonDocument } from '../types/league';

export function buildAllTimeSummaries(seasons: SeasonDocument[]): AllTimeFranchiseSummary[] {
  const chronological = [...seasons].sort((a, b) => a.season - b.season);
  const map = new Map<
    string,
    {
      franchiseId: string;
      latestTeamName: string;
      managerName: string;
      seasonsPlayed: number;
      championships: number;
      playoffFinishes: number;
      totalWins: number;
      totalLosses: number;
      totalTies: number;
      totalPointsFor: number;
      totalPointsAgainst: number;
      allPlayWins: number;
      allPlayLosses: number;
      allPlayTies: number;
      cumulativeLuck: number;
      finishes: number[];
      fpmTotalPoints: number;
      podiums: { first: number; second: number; third: number };
      finishBySeason: Record<number, { rank: number; numTeams: number }>;
    }
  >();

  for (const s of chronological) {
    const numTeams = s.numTeams || s.teams.length || 12;
    for (const t of s.teams) {
      const existing = map.get(t.franchiseId) || {
        franchiseId: t.franchiseId,
        latestTeamName: t.teamName,
        managerName: t.managerName,
        seasonsPlayed: 0,
        championships: 0,
        playoffFinishes: 0,
        totalWins: 0,
        totalLosses: 0,
        totalTies: 0,
        totalPointsFor: 0,
        totalPointsAgainst: 0,
        allPlayWins: 0,
        allPlayLosses: 0,
        allPlayTies: 0,
        cumulativeLuck: 0,
        finishes: [],
        fpmTotalPoints: 0,
        podiums: { first: 0, second: 0, third: 0 },
        finishBySeason: {},
      };

      existing.latestTeamName = t.teamName;
      existing.managerName = t.managerName;
      existing.seasonsPlayed += 1;
      if (t.isChampion || t.rank === 1) existing.championships += 1;
      if (t.rank === 1) existing.podiums.first += 1;
      if (t.rank === 2) existing.podiums.second += 1;
      if (t.rank === 3) existing.podiums.third += 1;
      if (t.rank <= 4) existing.playoffFinishes += 1;
      existing.totalWins += t.wins;
      existing.totalLosses += t.losses;
      existing.totalTies += t.ties;
      existing.totalPointsFor += t.pointsFor;
      existing.totalPointsAgainst += t.pointsAgainst;
      existing.allPlayWins += t.allPlayWins;
      existing.allPlayLosses += t.allPlayLosses;
      existing.allPlayTies += t.allPlayTies;
      existing.cumulativeLuck += t.luckIndex;

      if (t.rank > 0) {
        existing.finishes.push(t.rank);
        // FPM: numTeams for 1st, numTeams-1 for 2nd, ..., 1 for last place
        existing.fpmTotalPoints += Math.max(1, numTeams - t.rank + 1);
        existing.finishBySeason[s.season] = { rank: t.rank, numTeams };
      }

      map.set(t.franchiseId, existing);
    }
  }

  return Array.from(map.values())
    .map((f) => {
      const games = f.totalWins + f.totalLosses + f.totalTies;
      const apGames = f.allPlayWins + f.allPlayLosses + f.allPlayTies;
      const rankedSeasons = f.finishes.length || 1;
      return {
        franchiseId: f.franchiseId,
        latestTeamName: f.latestTeamName,
        managerName: f.managerName,
        seasonsPlayed: f.seasonsPlayed,
        championships: f.championships,
        playoffFinishes: f.playoffFinishes,
        totalWins: f.totalWins,
        totalLosses: f.totalLosses,
        totalTies: f.totalTies,
        winPct: games > 0 ? (f.totalWins + 0.5 * f.totalTies) / games : 0,
        totalPointsFor: Number(f.totalPointsFor.toFixed(2)),
        totalPointsAgainst: Number(f.totalPointsAgainst.toFixed(2)),
        avgPointsFor: f.seasonsPlayed > 0 ? Number((f.totalPointsFor / f.seasonsPlayed).toFixed(1)) : 0,
        allPlayWinPct: apGames > 0 ? (f.allPlayWins + 0.5 * f.allPlayTies) / apGames : 0,
        cumulativeLuck: Number(f.cumulativeLuck.toFixed(2)),
        bestFinish: f.finishes.length > 0 ? Math.min(...f.finishes) : 0,
        avgFinish:
          f.finishes.length > 0
            ? Number((f.finishes.reduce((a, b) => a + b, 0) / f.finishes.length).toFixed(2))
            : 0,
        fpm: Number((f.fpmTotalPoints / rankedSeasons).toFixed(2)),
        podiums: f.podiums,
        finishBySeason: f.finishBySeason,
      };
    })
    .sort((a, b) => b.fpm - a.fpm || b.championships - a.championships || b.winPct - a.winPct);
}

export function buildHeadToHeadMatrix(
  seasons: SeasonDocument[]
): Record<string, Record<string, { w: number; l: number; t: number }>> {
  const matrix: Record<string, Record<string, { w: number; l: number; t: number }>> = {};

  const ensure = (a: string, b: string) => {
    if (!matrix[a]) matrix[a] = {};
    if (!matrix[a][b]) matrix[a][b] = { w: 0, l: 0, t: 0 };
  };

  for (const s of seasons) {
    for (const m of s.matchups) {
      const a = m.teamAFranchiseId;
      const b = m.teamBFranchiseId;
      ensure(a, b);
      ensure(b, a);
      if (m.teamAPoints > m.teamBPoints) {
        matrix[a][b].w += 1;
        matrix[b][a].l += 1;
      } else if (m.teamBPoints > m.teamAPoints) {
        matrix[b][a].w += 1;
        matrix[a][b].l += 1;
      } else {
        matrix[a][b].t += 1;
        matrix[b][a].t += 1;
      }
    }
  }
  return matrix;
}
