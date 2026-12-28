import {
  FranchiseKeeperProfile,
  RookieKeeperRight,
  SeasonDocument,
  VeteranKeeperCandidate,
} from './types';

/**
 * Evaluates your league's custom keeper rules across all synced historical seasons:
 *
 * 1. VETERAN KEEPER (Round 2):
 *    Each team may keep ONE veteran player in Round 2, selected from their final
 *    end-of-season roster from the previous season.
 *
 * 2. ROOKIE KEEPER RIGHTS (Original Drafted Round):
 *    A team retains keeper rights (in the round that player was originally drafted)
 *    for any rookie they drafted and have NEVER traded or dropped.
 */
export function evaluateLeagueKeepers(
  seasonsChronological: SeasonDocument[],
  manualRookieOverrides: Record<string, boolean> = {}
): FranchiseKeeperProfile[] {
  if (seasonsChronological.length === 0) return [];

  const latestSeason = seasonsChronological[seasonsChronological.length - 1];
  const targetSeason = latestSeason.season + 1;

  // Map franchiseId -> teamKey per season for transaction auditing
  const teamKeyBySeasonFranchise = new Map<string, string>();
  for (const s of seasonsChronological) {
    for (const t of s.teams) {
      teamKeyBySeasonFranchise.set(`${s.season}:${t.franchiseId}`, t.teamKey);
    }
  }

  // Track every rookie drafted by each franchise across all seasons
  const rookieTracker = new Map<string, RookieKeeperRight>();

  for (const seasonDoc of seasonsChronological) {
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

  // Audit every rookie right forward from their drafted season through the latest season
  for (const right of rookieTracker.values()) {
    for (const seasonDoc of seasonsChronological) {
      if (seasonDoc.season < right.draftedSeason) continue;
      if (!right.eligible) break;

      const franchiseTeamKey = teamKeyBySeasonFranchise.get(
        `${seasonDoc.season}:${right.franchiseId}`
      );
      if (!franchiseTeamKey) continue;

      // 1. Check transactions in chronological order for any drop or trade involving this player & franchise
      const sortedTx = [...seasonDoc.transactions].sort((a, b) => a.timestamp - b.timestamp);
      for (const tx of sortedTx) {
        for (const p of tx.players) {
          if (p.playerId !== right.playerId) continue;

          if (p.actionType === 'drop' && p.sourceTeamKey === franchiseTeamKey) {
            right.eligible = false;
            right.disqualificationSeason = seasonDoc.season;
            right.disqualificationReason = `Dropped during ${seasonDoc.season} season`;
            break;
          }

          if (
            p.actionType === 'trade' &&
            (p.sourceTeamKey === franchiseTeamKey || tx.type === 'trade')
          ) {
            if (p.sourceTeamKey === franchiseTeamKey) {
              right.eligible = false;
              right.disqualificationSeason = seasonDoc.season;
              right.disqualificationReason = `Traded away during ${seasonDoc.season} season`;
              break;
            }
          }
        }
        if (!right.eligible) break;
      }

      if (!right.eligible) break;

      // 2. Verify continuous presence on the franchise's final end-of-season roster
      const teamStats = seasonDoc.teams.find((t) => t.franchiseId === right.franchiseId);
      if (teamStats && teamStats.finalRoster.length > 0) {
        const onFinalRoster = teamStats.finalRoster.some((rp) => rp.playerId === right.playerId);
        if (!onFinalRoster) {
          right.eligible = false;
          right.disqualificationSeason = seasonDoc.season;
          right.disqualificationReason = `Not on final roster at end of ${seasonDoc.season} season`;
          break;
        }
        if (!right.seasonsHeld.includes(seasonDoc.season)) {
          right.seasonsHeld.push(seasonDoc.season);
        }
      }
    }
  }

  // Build final FranchiseKeeperProfile per team in the most recent season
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
