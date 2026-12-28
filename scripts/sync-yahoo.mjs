import fs from 'node:fs';
import path from 'node:path';

function loadEnv() {
  const envPath = path.resolve('.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnv();

const CLIENT_ID = process.env.YAHOO_CLIENT_ID;
const CLIENT_SECRET = process.env.YAHOO_CLIENT_SECRET;
const REFRESH_TOKEN = process.env.YAHOO_REFRESH_TOKEN;
const REDIRECT_URI = process.env.YAHOO_REDIRECT_URI || 'https://localhost:3000/callback';
const LATEST_LEAGUE_KEY_INPUT = process.env.YAHOO_LATEST_LEAGUE_KEY || '';

if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
  console.error('Missing YAHOO_CLIENT_ID, YAHOO_CLIENT_SECRET, or YAHOO_REFRESH_TOKEN.');
  process.exit(1);
}

const YAHOO_BASE = 'https://fantasysports.yahooapis.com/fantasy/v2';

async function getAccessToken() {
  const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    redirect_uri: REDIRECT_URI,
    refresh_token: REFRESH_TOKEN,
  });
  const resp = await fetch('https://api.login.yahoo.com/oauth2/get_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });
  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    throw new Error(`Yahoo token refresh failed: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

function flattenYahooArray(arr) {
  if (!Array.isArray(arr)) return arr || {};
  const merged = {};
  for (const item of arr) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      Object.assign(merged, item);
    }
  }
  return merged;
}

function yahooIndexedList(container, key) {
  if (!container) return [];
  const count = Number(container.count || 0);
  const out = [];
  for (let i = 0; i < count; i++) {
    const entry = container[String(i)]?.[key];
    if (entry !== undefined) out.push(entry);
  }
  return out;
}

async function yahooGet(accessToken, endpoint) {
  const sep = endpoint.includes('?') ? '&' : '?';
  const resp = await fetch(`${YAHOO_BASE}${endpoint}${sep}format=json`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Yahoo API ${endpoint} failed (${resp.status}): ${text.slice(0, 200)}`);
  }
  return resp.json();
}

async function detectLatestLeagueKey(accessToken) {
  const data = await yahooGet(accessToken, '/users;use_login=1/games;game_codes=nfl/leagues');
  const userGames = data?.fantasy_content?.users?.['0']?.user?.[1]?.games;
  const games = yahooIndexedList(userGames, 'game');
  const leagues = [];
  for (const game of games) {
    const leagueEntries = yahooIndexedList(game?.[1]?.leagues, 'league');
    for (const lg of leagueEntries) {
      const meta = Array.isArray(lg) ? lg[0] : lg;
      if (meta?.league_key) {
        leagues.push({ leagueKey: meta.league_key, season: Number(meta.season), name: meta.name });
      }
    }
  }
  leagues.sort((a, b) => b.season - a.season);
  if (leagues.length === 0) throw new Error('No Yahoo NFL Fantasy leagues found for this account.');
  console.log(`Auto-detected latest league: ${leagues[0].name} (${leagues[0].leagueKey})`);
  return leagues[0].leagueKey;
}

async function discoverLeagueHistory(accessToken, latestKey) {
  const keys = [];
  const seen = new Set();
  let cur = latestKey;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    keys.push(cur);
    const data = await yahooGet(accessToken, `/league/${cur}`);
    const lg = data?.fantasy_content?.league?.[0];
    if (lg?.renew && typeof lg.renew === 'string' && lg.renew.includes('_')) {
      const [prevGameId, prevLeagueId] = lg.renew.split('_');
      cur = `${prevGameId}.l.${prevLeagueId}`;
    } else {
      cur = null;
    }
  }
  return keys.reverse();
}

function computeSeasonTeamStats(season, standings, matchups, teamKeyToFranchiseId, finalRosters) {
  const regularMatchups = matchups.filter((m) => !m.isPlayoffs && !m.isConsolation);
  const scoresByWeek = new Map();
  const opponentPtsByTeam = new Map();
  const weeklyPtsByTeam = new Map();

  for (const m of regularMatchups) {
    if (!scoresByWeek.has(m.week)) scoresByWeek.set(m.week, []);
    scoresByWeek.get(m.week).push(
      { teamKey: m.teamAKey, pts: m.teamAPoints },
      { teamKey: m.teamBKey, pts: m.teamBPoints }
    );
    if (!opponentPtsByTeam.has(m.teamAKey)) opponentPtsByTeam.set(m.teamAKey, []);
    if (!opponentPtsByTeam.has(m.teamBKey)) opponentPtsByTeam.set(m.teamBKey, []);
    opponentPtsByTeam.get(m.teamAKey).push(m.teamBPoints);
    opponentPtsByTeam.get(m.teamBKey).push(m.teamAPoints);

    if (!weeklyPtsByTeam.has(m.teamAKey)) weeklyPtsByTeam.set(m.teamAKey, []);
    if (!weeklyPtsByTeam.has(m.teamBKey)) weeklyPtsByTeam.set(m.teamBKey, []);
    weeklyPtsByTeam.get(m.teamAKey).push(m.teamAPoints);
    weeklyPtsByTeam.get(m.teamBKey).push(m.teamBPoints);
  }

  const allPlay = new Map();
  for (const s of standings) allPlay.set(s.teamKey, { w: 0, l: 0, t: 0 });

  for (const weekScores of scoresByWeek.values()) {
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
      oppPts.length > 0 ? Number((oppPts.reduce((a, b) => a + b, 0) / oppPts.length).toFixed(2)) : 0;
    const wkPts = weeklyPtsByTeam.get(s.teamKey) || [];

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
      highWeekScore: wkPts.length > 0 ? Number(Math.max(...wkPts).toFixed(2)) : 0,
      lowWeekScore: wkPts.length > 0 ? Number(Math.min(...wkPts).toFixed(2)) : 0,
      finalRoster: finalRosters.get(s.teamKey) || [],
    };
  });
}

async function syncSeason(accessToken, leagueKey, rookieOverrides) {
  const metaResp = await yahooGet(accessToken, `/league/${leagueKey}`);
  const lg = metaResp?.fantasy_content?.league?.[0];
  const season = Number(lg.season);
  const endWeek = Number(lg.end_week || 17);
  console.log(`Syncing ${season} (${leagueKey} - ${lg.name})...`);

  // Standings
  const stResp = await yahooGet(accessToken, `/league/${leagueKey}/standings`);
  const stTeams = yahooIndexedList(stResp?.fantasy_content?.league?.[1]?.standings?.[0]?.teams, 'team');
  const standings = stTeams.map((teamArr) => {
    const meta = flattenYahooArray(teamArr[0]);
    const statsObj = teamArr[2]?.team_standings || teamArr[1]?.team_standings || {};
    const managerObj = meta.managers?.[0]?.manager || {};
    return {
      teamKey: meta.team_key,
      teamName: meta.name,
      managerGuid: managerObj.guid || meta.team_key,
      managerName: managerObj.nickname || 'Unknown Manager',
      rank: Number(statsObj.rank || 0),
      wins: Number(statsObj.outcome_totals?.wins || 0),
      losses: Number(statsObj.outcome_totals?.losses || 0),
      ties: Number(statsObj.outcome_totals?.ties || 0),
      pointsFor: Number(statsObj.points_for || 0),
      pointsAgainst: Number(statsObj.points_against || 0),
    };
  });

  const teamKeyToFranchiseId = new Map();
  for (const s of standings) teamKeyToFranchiseId.set(s.teamKey, s.managerGuid || s.teamKey);

  // Weekly matchups
  const matchups = [];
  for (let week = 1; week <= endWeek; week++) {
    try {
      const sbResp = await yahooGet(accessToken, `/league/${leagueKey}/scoreboard;week=${week}`);
      const entries = yahooIndexedList(
        sbResp?.fantasy_content?.league?.[1]?.scoreboard?.['0']?.matchups,
        'matchup'
      );
      for (const m of entries) {
        const mTeams = yahooIndexedList(m?.['0']?.teams || m?.teams, 'team');
        if (mTeams.length < 2) continue;
        const metaA = flattenYahooArray(mTeams[0][0]);
        const ptsA = Number(mTeams[0][1]?.team_points?.total || 0);
        const metaB = flattenYahooArray(mTeams[1][0]);
        const ptsB = Number(mTeams[1][1]?.team_points?.total || 0);
        matchups.push({
          week,
          isPlayoffs: m.is_playoffs === '1',
          isConsolation: m.is_consolation === '1',
          teamAKey: metaA.team_key,
          teamAFranchiseId: teamKeyToFranchiseId.get(metaA.team_key) || metaA.team_key,
          teamAPoints: ptsA,
          teamBKey: metaB.team_key,
          teamBFranchiseId: teamKeyToFranchiseId.get(metaB.team_key) || metaB.team_key,
          teamBPoints: ptsB,
        });
      }
    } catch {
      // Skip unavailable weeks cleanly
    }
  }

  // Final end-of-season rosters
  const finalRosters = new Map();
  for (const s of standings) {
    try {
      const rResp = await yahooGet(accessToken, `/team/${s.teamKey}/roster;week=${endWeek}`);
      const pList = yahooIndexedList(rResp?.fantasy_content?.team?.[1]?.roster?.['0']?.players, 'player');
      finalRosters.set(
        s.teamKey,
        pList.map((pArr) => {
          const meta = flattenYahooArray(pArr[0]);
          return {
            playerKey: meta.player_key,
            playerId: String(meta.player_id),
            name: meta.name?.full || 'Unknown Player',
            position: meta.display_position || 'UTIL',
            nflTeam: meta.editorial_team_abbr || 'FA',
          };
        })
      );
    } catch {
      finalRosters.set(s.teamKey, []);
    }
  }

  // Draft results + batched player metadata
  const drResp = await yahooGet(accessToken, `/league/${leagueKey}/draftresults`);
  const picksRaw = yahooIndexedList(drResp?.fantasy_content?.league?.[1]?.draft_results, 'draft_result');
  const playerKeys = picksRaw.map((p) => p.player_key).filter(Boolean);
  const playerMap = new Map();

  for (let i = 0; i < playerKeys.length; i += 25) {
    const chunk = playerKeys.slice(i, i + 25).join(',');
    try {
      const pResp = await yahooGet(accessToken, `/league/${leagueKey}/players;player_keys=${chunk}`);
      const pEntries = yahooIndexedList(pResp?.fantasy_content?.league?.[1]?.players, 'player');
      for (const pArr of pEntries) {
        const meta = flattenYahooArray(pArr[0]);
        playerMap.set(meta.player_key, {
          playerId: String(meta.player_id),
          name: meta.name?.full || meta.player_key,
          position: meta.display_position || 'UTIL',
          nflTeam: meta.editorial_team_abbr || 'FA',
        });
      }
    } catch {
      // Fallback to raw player key
    }
  }

  const draftPicks = picksRaw.map((p) => {
    const info = playerMap.get(p.player_key);
    const playerId = info?.playerId || String(p.player_key).split('.p.')[1] || p.player_key;
    const overrideKey = `${season}:${playerId}`;
    return {
      pick: Number(p.pick),
      round: Number(p.round),
      teamKey: p.team_key,
      franchiseId: teamKeyToFranchiseId.get(p.team_key) || p.team_key,
      playerKey: p.player_key,
      playerId,
      playerName: info?.name || p.player_key,
      position: info?.position || 'UTIL',
      nflTeam: info?.nflTeam || 'FA',
      isRookie: Boolean(rookieOverrides[overrideKey]),
    };
  });

  // Transactions (for Rookie Keeper drop/trade audit)
  const txResp = await yahooGet(accessToken, `/league/${leagueKey}/transactions`);
  const txEntries = yahooIndexedList(txResp?.fantasy_content?.league?.[1]?.transactions, 'transaction');
  const transactions = txEntries.map((txArr) => {
    const meta = txArr[0];
    const pList = yahooIndexedList(txArr[1]?.players, 'player');
    return {
      transactionKey: meta.transaction_key,
      type: meta.type,
      timestamp: Number(meta.timestamp || 0),
      season,
      players: pList.map((pArr) => {
        const pMeta = flattenYahooArray(pArr[0]);
        const txData = Array.isArray(pArr[1]?.transaction_data)
          ? pArr[1].transaction_data[0]
          : pArr[1]?.transaction_data || {};
        return {
          playerKey: pMeta.player_key,
          playerId: String(pMeta.player_id),
          name: pMeta.name?.full || pMeta.player_key,
          actionType: txData.type || 'add',
          sourceTeamKey: txData.source_team_key || undefined,
          destinationTeamKey: txData.destination_team_key || undefined,
        };
      }),
    };
  });

  const teams = computeSeasonTeamStats(
    season,
    standings,
    matchups,
    teamKeyToFranchiseId,
    finalRosters
  );
  const champion = teams.find((t) => t.isChampion);

  return {
    season,
    leagueKey: lg.league_key,
    leagueName: lg.name,
    numTeams: Number(lg.num_teams),
    endWeek,
    championFranchiseId: champion?.franchiseId,
    teams,
    draftPicks,
    transactions,
    matchups,
    syncedAt: new Date().toISOString(),
  };
}

async function main() {
  const accessToken = await getAccessToken();
  const latestKey = LATEST_LEAGUE_KEY_INPUT || (await detectLatestLeagueKey(accessToken));
  const leagueKeys = await discoverLeagueHistory(accessToken, latestKey);
  console.log(`Discovered ${leagueKeys.length} season(s): ${leagueKeys.join(', ')}`);

  const overridesPath = path.resolve('public/data/rookie-overrides.json');
  const rookieOverrides = fs.existsSync(overridesPath)
    ? JSON.parse(fs.readFileSync(overridesPath, 'utf8'))
    : {};

  const seasons = [];
  for (const key of leagueKeys) {
    seasons.push(await syncSeason(accessToken, key, rookieOverrides));
  }

  const outPath = path.resolve('public/data/league-data.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        syncedAt: new Date().toISOString(),
        latestLeagueKey: latestKey,
        seasons,
      },
      null,
      2
    ),
    'utf8'
  );
  console.log(`Saved ${seasons.length} season(s) to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
