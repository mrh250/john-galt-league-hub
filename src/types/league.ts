export interface RosterPlayer {
  playerKey: string;
  playerId: string;
  name: string;
  position: string;
  nflTeam: string;
  isRookie?: boolean;
}

export interface DraftPick {
  pick: number;
  round: number;
  teamKey: string;
  franchiseId: string;
  playerKey: string;
  playerId: string;
  playerName: string;
  position: string;
  nflTeam: string;
  isRookie: boolean;
}

export interface LeagueTransaction {
  transactionKey: string;
  type: 'add' | 'drop' | 'add/drop' | 'trade' | 'commish';
  timestamp: number;
  week?: number;
  season: number;
  players: Array<{
    playerKey: string;
    playerId: string;
    name: string;
    actionType: 'add' | 'drop' | 'trade';
    sourceTeamKey?: string;
    destinationTeamKey?: string;
  }>;
}

export interface WeeklyMatchup {
  week: number;
  isPlayoffs: boolean;
  isConsolation: boolean;
  teamAKey: string;
  teamAFranchiseId: string;
  teamAPoints: number;
  teamBKey: string;
  teamBFranchiseId: string;
  teamBPoints: number;
}

export interface TeamSeasonStats {
  teamKey: string;
  franchiseId: string;
  teamName: string;
  managerName: string;
  managerGuid: string;
  season: number;
  rank: number;
  isChampion: boolean;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  allPlayWins: number;
  allPlayLosses: number;
  allPlayTies: number;
  allPlayWinPct: number;
  expectedWins: number;
  luckIndex: number;
  sosAvgOpponentPts: number;
  highWeekScore: number;
  lowWeekScore: number;
  finalRoster: RosterPlayer[];
}

export interface SeasonDocument {
  season: number;
  leagueKey: string;
  leagueName: string;
  numTeams: number;
  endWeek: number;
  championFranchiseId?: string;
  teams: TeamSeasonStats[];
  draftPicks: DraftPick[];
  transactions: LeagueTransaction[];
  matchups: WeeklyMatchup[];
  syncedAt: string;
}

export interface RookieKeeperRight {
  playerId: string;
  playerKey: string;
  playerName: string;
  position: string;
  nflTeam: string;
  draftedSeason: number;
  draftedRound: number;
  draftedPick: number;
  franchiseId: string;
  eligible: boolean;
  disqualificationReason?: string;
  disqualificationSeason?: number;
  seasonsHeld: number[];
  isManualRookieOverride?: boolean;
}

export interface VeteranKeeperCandidate {
  playerId: string;
  playerKey: string;
  playerName: string;
  position: string;
  nflTeam: string;
  keeperRound: 2;
  fromSeason: number;
  franchiseId: string;
}

export interface FranchiseKeeperProfile {
  franchiseId: string;
  teamName: string;
  managerName: string;
  targetSeason: number;
  veteranCandidates: VeteranKeeperCandidate[];
  rookieRights: RookieKeeperRight[];
  lostRookieRights: RookieKeeperRight[];
}

export interface AllTimeFranchiseSummary {
  franchiseId: string;
  latestTeamName: string;
  managerName: string;
  seasonsPlayed: number;
  championships: number;
  playoffFinishes: number;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  winPct: number;
  totalPointsFor: number;
  totalPointsAgainst: number;
  avgPointsFor: number;
  allPlayWinPct: number;
  cumulativeLuck: number;
  bestFinish: number;
  avgFinish: number;
  fpm: number;
  podiums: { first: number; second: number; third: number };
  finishBySeason: Record<number, { rank: number; numTeams: number }>;
}
