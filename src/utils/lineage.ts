import { SeasonDocument } from '../types/league';

export interface FranchiseMergeRule {
  canonicalId: string;
  displayName: string;
  matchNames: string[];
  matchGuids: string[];
}

export interface FranchiseLineageConfig {
  merges: FranchiseMergeRule[];
}

export const DEFAULT_LINEAGE_CONFIG: FranchiseLineageConfig = {
  merges: [
    {
      canonicalId: 'lineage_addison_ryan',
      displayName: 'Addison / Ryan',
      matchNames: ['addison', 'ryan'],
      matchGuids: [],
    },
    {
      canonicalId: 'lineage_rudy_kevin',
      displayName: 'Kevin R. (ex-Rudy)',
      matchNames: ['rudy', 'kevin'],
      matchGuids: [],
    },
    {
      canonicalId: 'lineage_pete_mf',
      displayName: 'MF (ex-Pete)',
      matchNames: ['pete', 'mf'],
      matchGuids: [],
    },
  ],
};

function resolveCanonical(
  managerGuid: string,
  managerName: string,
  teamName: string,
  rules: FranchiseMergeRule[]
): { franchiseId: string; displayName?: string } | null {
  const lowerMgr = (managerName || '').toLowerCase().trim();
  const lowerTeam = (teamName || '').toLowerCase().trim();

  for (const rule of rules) {
    if (rule.matchGuids.length > 0 && rule.matchGuids.includes(managerGuid)) {
      return { franchiseId: rule.canonicalId, displayName: rule.displayName };
    }
    for (const token of rule.matchNames) {
      const t = token.toLowerCase().trim();
      if (!t) continue;
      if (lowerMgr === t || lowerMgr.includes(t) || lowerTeam.includes(t)) {
        return { franchiseId: rule.canonicalId, displayName: rule.displayName };
      }
    }
  }
  return null;
}

/**
 * Normalizes franchiseId across all seasons, draft picks, and matchups using
 * franchise-lineage.json so manager handoffs (e.g. Addison -> Ryan) stay unified
 * for both All-Time FPM stats and multi-year Rookie Keeper Rights.
 */
export function applyFranchiseLineage(
  seasons: SeasonDocument[],
  config: FranchiseLineageConfig | null
): SeasonDocument[] {
  const rules = config?.merges || DEFAULT_LINEAGE_CONFIG.merges;
  if (rules.length === 0) return seasons;

  return seasons.map((seasonDoc) => {
    const teamKeyToCanonical = new Map<string, string>();
    const oldFranchiseToCanonical = new Map<string, string>();

    const updatedTeams = seasonDoc.teams.map((t) => {
      const matched = resolveCanonical(t.managerGuid, t.managerName, t.teamName, rules);
      const nextFranchiseId = matched ? matched.franchiseId : t.franchiseId;
      teamKeyToCanonical.set(t.teamKey, nextFranchiseId);
      oldFranchiseToCanonical.set(t.franchiseId, nextFranchiseId);
      return {
        ...t,
        franchiseId: nextFranchiseId,
        managerName: matched?.displayName || t.managerName,
      };
    });

    const updatedDraftPicks = seasonDoc.draftPicks.map((p) => ({
      ...p,
      franchiseId:
        teamKeyToCanonical.get(p.teamKey) ||
        oldFranchiseToCanonical.get(p.franchiseId) ||
        p.franchiseId,
    }));

    const updatedMatchups = seasonDoc.matchups.map((m) => ({
      ...m,
      teamAFranchiseId:
        teamKeyToCanonical.get(m.teamAKey) ||
        oldFranchiseToCanonical.get(m.teamAFranchiseId) ||
        m.teamAFranchiseId,
      teamBFranchiseId:
        teamKeyToCanonical.get(m.teamBKey) ||
        oldFranchiseToCanonical.get(m.teamBFranchiseId) ||
        m.teamBFranchiseId,
    }));

    return {
      ...seasonDoc,
      championFranchiseId: seasonDoc.championFranchiseId
        ? oldFranchiseToCanonical.get(seasonDoc.championFranchiseId) ||
          seasonDoc.championFranchiseId
        : undefined,
      teams: updatedTeams,
      draftPicks: updatedDraftPicks,
      matchups: updatedMatchups,
    };
  });
}
