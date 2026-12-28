import {
  FranchiseKeeperProfile,
  RookieKeeperRight,
  SeasonDocument,
  VeteranKeeperCandidate,
} from '../types/league';

/**
 * Client-side evaluator mirroring functions/src/keeperEngine.ts so that
 * manual Rookie Flag toggles update eligibility in real time.
 */
export function evaluateKeepersClient(
  seasons: SeasonDocument[],
  manualRookieOverrides: Record<string, boolean> = {}
): FranchiseKeeperProfile[] {
  const chronological = [...seasons].sort((a, b) => a.season - b.season);
  if (chronological.length === 0) return [];

  const latestSeason = chronological[chronological.length - 1];
  const targetSeason = latestSeason.season + 1;

  const teamKeyBySeasonFranchise = new Map<string, string>();
  for (const s of chronological) {
    for (const t of s.teams) {
      teamKeyBySeasonFranchise.set(`${s.season}:${t.franchiseId}`, t.teamKey);
    }
  }

  const rookieTracker = new Map<string, RookieKeeperRight>();

  for (const seasonDoc of chronological) {
    for (const pick of seasonDoc.draftPicks) {
      const overrideKey = `${seasonDoc.season}:${pick.playerId}`;
      const isRookie =
        overrideKey in manualRookieOverrides
          ? manualRookieOverrides[overrideKey]
          : pick.isRookie;

      if (!isRookie) continue;

      const rightKey = `${pick.franchiseId}:${pick.playerId}`;
      if (!rookieTracker.has(rightKey)) {
        rookieTracker.set(rightKey, {
          playerId: pick.playerId,
          playerKey: pick.playerKey,
          playerName: pick.playerName,
          position: pick.position,
          nflTeam: pick.nflTeam,
          draftedSeason: seasonDoc.season,
          draftedRound: pick.round,
          draftedPick: pick.pick,
          franchiseId: pick.franchiseId,
          eligible: true,
          seasonsHeld: [seasonDoc.season],
          isManualRookieOverride: overrideKey in manualRookieOverrides,
        });
      }
    }
  }

  for (const right of rookieTracker.values()) {
    for (const seasonDoc of chronological) {
      if (seasonDoc.season < right.draftedSeason) continue;
      if (!right.eligible) break;

      const franchiseTeamKey = teamKeyBySeasonFranchise.get(
        `${seasonDoc.season}:${right.franchiseId}`
      );
      if (!franchiseTeamKey) continue;

      const sortedTx = [...seasonDoc.transactions].sort((a, b) => a.timestamp - b.timestamp);
      for (const tx of sortedTx) {
        for (const p of tx.players) {
          if (p.playerId !== right.playerId) continue;
          if (p.actionType === 'drop' && p.sourceTeamKey === franchiseTeamKey) {
            right.eligible = false;
            right.disqualificationSeason = seasonDoc.season;
            right.disqualificationReason = `Dropped in ${seasonDoc.season}${tx.week ? ` (Week ${tx.week})` : ''}`;
            break;
          }
          if (p.actionType === 'trade' && p.sourceTeamKey === franchiseTeamKey) {
            right.eligible = false;
            right.disqualificationSeason = seasonDoc.season;
            right.disqualificationReason = `Traded away in ${seasonDoc.season}${tx.week ? ` (Week ${tx.week})` : ''}`;
            break;
          }
        }
        if (!right.eligible) break;
      }

      if (!right.eligible) break;

      const teamStats = seasonDoc.teams.find((t) => t.franchiseId === right.franchiseId);
      if (teamStats && teamStats.finalRoster.length > 0) {
        const onFinalRoster = teamStats.finalRoster.some((rp) => rp.playerId === right.playerId);
        if (!onFinalRoster) {
          right.eligible = false;
          right.disqualificationSeason = seasonDoc.season;
          right.disqualificationReason = `Not on final roster at end of ${seasonDoc.season}`;
          break;
        }
        if (!right.seasonsHeld.includes(seasonDoc.season)) {
          right.seasonsHeld.push(seasonDoc.season);
        }
      }
    }
  }

  return latestSeason.teams.map((team) => {
    const veteranCandidates: VeteranKeeperCandidate[] = team.finalRoster.map((p) => ({
      playerId: p.playerId,
      playerKey: p.playerKey,
      playerName: p.name,
      position: p.position,
      nflTeam: p.nflTeam,
      keeperRound: 2,
      fromSeason: latestSeason.season,
      franchiseId: team.franchiseId,
    }));

    const teamRookies = Array.from(rookieTracker.values()).filter(
      (r) => r.franchiseId === team.franchiseId
    );

    return {
      franchiseId: team.franchiseId,
      teamName: team.teamName,
      managerName: team.managerName,
      targetSeason,
      veteranCandidates,
      rookieRights: teamRookies
        .filter((r) => r.eligible)
        .sort((a, b) => a.draftedRound - b.draftedRound),
      lostRookieRights: teamRookies
        .filter((r) => !r.eligible)
        .sort((a, b) => b.draftedSeason - a.draftedSeason),
    };
  });
}
