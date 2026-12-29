import { SeasonDocument } from '../types/league';

export interface EloPoint {
  index: number;
  season: number;
  week: number;
  rating: number;
}

export interface FranchiseEloSummary {
  franchiseId: string;
  managerName: string;
  latestTeamName: string;
  currentElo: number;
  peakElo: number;
  peakSeason: number;
  peakWeek: number;
  lowElo: number;
  lowSeason: number;
  lowWeek: number;
  avgElo: number;
  gamesPlayed: number;
  history: EloPoint[];
}

export interface EloModelResult {
  franchises: FranchiseEloSummary[];
  timelineLabels: Array<{ index: number; season: number; week: number }>;
  seasonStartIndices: Array<{ season: number; index: number }>;
}

export interface FpiWeights {
  allPlay: number;
  zScore: number;
  finish: number;
  hardware: number;
}

export interface FranchiseFpiRow {
  franchiseId: string;
  managerName: string;
  latestTeamName: string;
  seasonsPlayed: number;
  fpi: number;
  allPlayScore: number;   // 0..100
  zScorePct: number;      // 0..100
  avgWeeklyZ: number;     // raw standard deviations
  finishScore: number;    // 0..100
  hardwareScore: number;  // 0..100
  championships: number;
  legacyFpm: number;
  currentElo: number;
  peakElo: number;
}

/** Standard Normal CDF Phi(z) via Abramowitz & Stegun 7.1.26 */
function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

/**
 * Dynamic Fantasy Elo Rating Engine
 * - Starts every franchise at 1500
 * - Regresses 25% toward 1500 between seasons
 * - Updates weekly on every non-consolation matchup with log-dampened margin of victory
 */
export function computeEloRatings(seasons: SeasonDocument[]): EloModelResult {
  const sorted = [...seasons].sort((a, b) => a.season - b.season);

  const meta = new Map<string, { managerName: string; latestTeamName: string }>();
  const ratings = new Map<string, number>();
  const historyMap = new Map<string, EloPoint[]>();
  const statsMap = new Map<
    string,
    {
      peakElo: number;
      peakSeason: number;
      peakWeek: number;
      lowElo: number;
      lowSeason: number;
      lowWeek: number;
      sumElo: number;
      samples: number;
      games: number;
    }
  >();

  const ensureFranchise = (id: string, season: number, week: number) => {
    if (!ratings.has(id)) {
      ratings.set(id, 1500);
      historyMap.set(id, []);
      statsMap.set(id, {
        peakElo: 1500,
        peakSeason: season,
        peakWeek: week,
        lowElo: 1500,
        lowSeason: season,
        lowWeek: week,
        sumElo: 0,
        samples: 0,
        games: 0,
      });
    }
  };

  const timelineLabels: Array<{ index: number; season: number; week: number }> = [];
  const seasonStartIndices: Array<{ season: number; index: number }> = [];
  let stepIndex = 0;

  for (let sIdx = 0; sIdx < sorted.length; sIdx++) {
    const s = sorted[sIdx];
    for (const t of s.teams) {
      meta.set(t.franchiseId, { managerName: t.managerName, latestTeamName: t.teamName });
      ensureFranchise(t.franchiseId, s.season, 1);
    }

    // Offseason mean reversion (25% toward 1500) after the first season
    if (sIdx > 0) {
      for (const [id, cur] of ratings.entries()) {
        ratings.set(id, 0.75 * cur + 0.25 * 1500);
      }
    }

    seasonStartIndices.push({ season: s.season, index: stepIndex });

    // Group non-consolation matchups by week
    const weekMap = new Map<number, typeof s.matchups>();
    for (const m of s.matchups) {
      if (m.isConsolation) continue;
      if (m.teamAPoints === 0 && m.teamBPoints === 0) continue;
      const list = weekMap.get(m.week) || [];
      list.push(m);
      weekMap.set(m.week, list);
    }

    const weeks = Array.from(weekMap.keys()).sort((a, b) => a - b);
    const activeInSeason = new Set(s.teams.map((t) => t.franchiseId));

    for (const wk of weeks) {
      const games = weekMap.get(wk) || [];
      for (const g of games) {
        const idA = g.teamAFranchiseId;
        const idB = g.teamBFranchiseId;
        if (!idA || !idB || idA === idB) continue;
        ensureFranchise(idA, s.season, wk);
        ensureFranchise(idB, s.season, wk);

        const rA = ratings.get(idA) ?? 1500;
        const rB = ratings.get(idB) ?? 1500;
        const expA = 1 / (1 + Math.pow(10, (rB - rA) / 400));
        const expB = 1 - expA;

        const scoreA = g.teamAPoints > g.teamBPoints ? 1 : g.teamAPoints < g.teamBPoints ? 0 : 0.5;
        const scoreB = 1 - scoreA;

        const kFactor = g.isPlayoffs ? 36 : 24;
        const margin = Math.abs(g.teamAPoints - g.teamBPoints);
        const movMult = Math.max(0.65, Math.min(2.2, Math.log(margin + 1) / 3));

        const nextA = rA + kFactor * movMult * (scoreA - expA);
        const nextB = rB + kFactor * movMult * (scoreB - expB);

        ratings.set(idA, nextA);
        ratings.set(idB, nextB);

        const stA = statsMap.get(idA)!;
        const stB = statsMap.get(idB)!;
        stA.games += 1;
        stB.games += 1;
      }

      timelineLabels.push({ index: stepIndex, season: s.season, week: wk });

      for (const id of activeInSeason) {
        const cur = ratings.get(id) ?? 1500;
        const st = statsMap.get(id)!;
        if (cur > st.peakElo) {
          st.peakElo = cur;
          st.peakSeason = s.season;
          st.peakWeek = wk;
        }
        if (cur < st.lowElo) {
          st.lowElo = cur;
          st.lowSeason = s.season;
          st.lowWeek = wk;
        }
        st.sumElo += cur;
        st.samples += 1;
        historyMap.get(id)!.push({
          index: stepIndex,
          season: s.season,
          week: wk,
          rating: cur,
        });
      }

      stepIndex += 1;
    }
  }

  const franchises: FranchiseEloSummary[] = [];
  for (const [franchiseId, info] of meta.entries()) {
    const st = statsMap.get(franchiseId);
    const hist = historyMap.get(franchiseId) || [];
    if (!st) continue;
    franchises.push({
      franchiseId,
      managerName: info.managerName,
      latestTeamName: info.latestTeamName,
      currentElo: ratings.get(franchiseId) ?? 1500,
      peakElo: st.peakElo,
      peakSeason: st.peakSeason,
      peakWeek: st.peakWeek,
      lowElo: st.lowElo,
      lowSeason: st.lowSeason,
      lowWeek: st.lowWeek,
      avgElo: st.samples > 0 ? st.sumElo / st.samples : 1500,
      gamesPlayed: st.games,
      history: hist,
    });
  }

  franchises.sort((a, b) => b.currentElo - a.currentElo);

  return { franchises, timelineLabels, seasonStartIndices };
}

/**
 * Composite Franchise Power Index (0-100) + Era-Adjusted Weekly Z-Scores
 */
export function computeFpiRankings(
  seasons: SeasonDocument[],
  weights: FpiWeights,
  useRecencyDecay: boolean,
  eloResult?: EloModelResult
): FranchiseFpiRow[] {
  const sorted = [...seasons].sort((a, b) => a.season - b.season);
  if (sorted.length === 0) return [];

  const latestSeason = sorted[sorted.length - 1].season;
  const decayBase = 0.85;

  // Step 1: Compute per-season average weekly Z-score for each franchise
  const seasonZ = new Map<string, number>(); // key: `${season}:${franchiseId}`
  for (const s of sorted) {
    const weekScores = new Map<number, Array<{ id: string; pts: number }>>();
    for (const m of s.matchups) {
      if (m.isConsolation) continue;
      if (m.teamAPoints === 0 && m.teamBPoints === 0) continue;
      const arr = weekScores.get(m.week) || [];
      if (m.teamAFranchiseId) arr.push({ id: m.teamAFranchiseId, pts: m.teamAPoints });
      if (m.teamBFranchiseId) arr.push({ id: m.teamBFranchiseId, pts: m.teamBPoints });
      weekScores.set(m.week, arr);
    }

    const zSum = new Map<string, { sum: number; count: number }>();
    for (const entries of weekScores.values()) {
      if (entries.length < 2) continue;
      const mean = entries.reduce((acc, e) => acc + e.pts, 0) / entries.length;
      const variance =
        entries.reduce((acc, e) => acc + Math.pow(e.pts - mean, 2), 0) / entries.length;
      const std = Math.sqrt(variance);
      if (std < 0.01) continue;
      for (const e of entries) {
        const z = (e.pts - mean) / std;
        const cur = zSum.get(e.id) || { sum: 0, count: 0 };
        cur.sum += z;
        cur.count += 1;
        zSum.set(e.id, cur);
      }
    }

    for (const [id, val] of zSum.entries()) {
      if (val.count > 0) {
        seasonZ.set(`${s.season}:${id}`, val.sum / val.count);
      }
    }
  }

  // Step 2: Aggregate per franchise (with optional recency decay)
  const accMap = new Map<
    string,
    {
      managerName: string;
      latestTeamName: string;
      seasonsPlayed: number;
      championships: number;
      fpmSum: number;
      wSum: number;
      allPlayWeighted: number;
      zWeighted: number;
      finishWeighted: number;
      hardwareWeighted: number;
    }
  >();

  for (const s of sorted) {
    const numTeams = Math.max(2, s.numTeams || s.teams.length);
    const seasonWeight = useRecencyDecay ? Math.pow(decayBase, latestSeason - s.season) : 1;

    for (const t of s.teams) {
      const cur = accMap.get(t.franchiseId) || {
        managerName: t.managerName,
        latestTeamName: t.teamName,
        seasonsPlayed: 0,
        championships: 0,
        fpmSum: 0,
        wSum: 0,
        allPlayWeighted: 0,
        zWeighted: 0,
        finishWeighted: 0,
        hardwareWeighted: 0,
      };
      cur.managerName = t.managerName;
      cur.latestTeamName = t.teamName;
      cur.seasonsPlayed += 1;
      const isChamp = t.isChampion || t.rank === 1;
      if (isChamp) cur.championships += 1;
      cur.fpmSum += numTeams - t.rank + 1;

      const finishPct = (numTeams - t.rank) / (numTeams - 1);
      const zVal = seasonZ.get(`${s.season}:${t.franchiseId}`) ?? 0;

      // Hardware credit per season: Champ = 1.0, Runner-up = 0.55, 3rd = 0.30, Playoff top half = 0.15
      const hwSeason = isChamp
        ? 1.0
        : t.rank === 2
          ? 0.55
          : t.rank === 3
            ? 0.3
            : t.rank <= Math.ceil(numTeams / 2)
              ? 0.15
              : 0;

      cur.wSum += seasonWeight;
      cur.allPlayWeighted += t.allPlayWinPct * seasonWeight;
      cur.zWeighted += zVal * seasonWeight;
      cur.finishWeighted += finishPct * seasonWeight;
      cur.hardwareWeighted += hwSeason * seasonWeight;

      accMap.set(t.franchiseId, cur);
    }
  }

  // Normalize weights so they always sum to 1
  const totalW = Math.max(1, weights.allPlay + weights.zScore + weights.finish + weights.hardware);
  const wAllPlay = weights.allPlay / totalW;
  const wZ = weights.zScore / totalW;
  const wFinish = weights.finish / totalW;
  const wHardware = weights.hardware / totalW;

  const eloLookup = new Map<string, FranchiseEloSummary>();
  if (eloResult) {
    for (const e of eloResult.franchises) {
      eloLookup.set(e.franchiseId, e);
    }
  }

  const rows: FranchiseFpiRow[] = [];
  for (const [franchiseId, d] of accMap.entries()) {
    const denom = Math.max(0.0001, d.wSum);
    const avgAllPlay = d.allPlayWeighted / denom;
    const avgZ = d.zWeighted / denom;
    const avgFinish = d.finishWeighted / denom;
    const avgHw = d.hardwareWeighted / denom;

    // Convert raw metrics to 0..100 scale
    const allPlayScore = Math.max(0, Math.min(100, avgAllPlay * 100));
    const zScorePct = Math.max(0, Math.min(100, normalCdf(avgZ * 1.45) * 100));
    const finishScore = Math.max(0, Math.min(100, avgFinish * 100));
    // Scale hardware so ~0.45 avg hardware/yr (~30% titles + podiums) approaches 100
    const hardwareScore = Math.max(0, Math.min(100, (avgHw / 0.48) * 100));

    const fpi =
      wAllPlay * allPlayScore +
      wZ * zScorePct +
      wFinish * finishScore +
      wHardware * hardwareScore;

    const elo = eloLookup.get(franchiseId);

    rows.push({
      franchiseId,
      managerName: d.managerName,
      latestTeamName: d.latestTeamName,
      seasonsPlayed: d.seasonsPlayed,
      fpi,
      allPlayScore,
      zScorePct,
      avgWeeklyZ: avgZ,
      finishScore,
      hardwareScore,
      championships: d.championships,
      legacyFpm: d.seasonsPlayed > 0 ? d.fpmSum / d.seasonsPlayed : 0,
      currentElo: elo?.currentElo ?? 1500,
      peakElo: elo?.peakElo ?? 1500,
    });
  }

  rows.sort((a, b) => b.fpi - a.fpi || b.currentElo - a.currentElo);
  return rows;
}
