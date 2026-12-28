import axios, { AxiosInstance } from 'axios';
import * as admin from 'firebase-admin';
import {
  DraftPick,
  LeagueTransaction,
  RosterPlayer,
  WeeklyMatchup,
} from './types';

const YAHOO_AUTH_URL = 'https://api.login.yahoo.com/oauth2/request_auth';
const YAHOO_TOKEN_URL = 'https://api.login.yahoo.com/oauth2/get_token';
const YAHOO_FANTASY_BASE = 'https://fantasysports.yahooapis.com/fantasy/v2';

export interface StoredYahooTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  updatedAt: string;
}

export function buildYahooAuthUrl(state: string): string {
  const clientId = process.env.YAHOO_CLIENT_ID || '';
  const redirectUri = process.env.YAHOO_REDIRECT_URI || '';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    language: 'en-us',
    state,
  });
  return `${YAHOO_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string): Promise<StoredYahooTokens> {
  const clientId = process.env.YAHOO_CLIENT_ID || '';
  const clientSecret = process.env.YAHOO_CLIENT_SECRET || '';
  const redirectUri = process.env.YAHOO_REDIRECT_URI || '';
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
    code,
  });

  const resp = await axios.post(YAHOO_TOKEN_URL, body.toString(), {
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  const tokens: StoredYahooTokens = {
    accessToken: resp.data.access_token,
    refreshToken: resp.data.refresh_token,
    expiresAt: Date.now() + Number(resp.data.expires_in || 3600) * 1000 - 60_000,
    updatedAt: new Date().toISOString(),
  };

  await admin.firestore().collection('yahooSync').doc('oauth').set(tokens);
  return tokens;
}

export async function getValidAccessToken(): Promise<string> {
  const docRef = admin.firestore().collection('yahooSync').doc('oauth');
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new Error('Yahoo OAuth not connected. Complete /yahooAuthStart first.');
  }

  const stored = snap.data() as StoredYahooTokens;
  if (Date.now() < stored.expiresAt) {
    return stored.accessToken;
  }

  const clientId = process.env.YAHOO_CLIENT_ID || '';
  const clientSecret = process.env.YAHOO_CLIENT_SECRET || '';
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    redirect_uri: process.env.YAHOO_REDIRECT_URI || '',
    refresh_token: stored.refreshToken,
  });

  const resp = await axios.post(YAHOO_TOKEN_URL, body.toString(), {
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  const refreshed: StoredYahooTokens = {
    accessToken: resp.data.access_token,
    refreshToken: resp.data.refresh_token || stored.refreshToken,
    expiresAt: Date.now() + Number(resp.data.expires_in || 3600) * 1000 - 60_000,
    updatedAt: new Date().toISOString(),
  };

  await docRef.set(refreshed);
  return refreshed.accessToken;
}

/**
 * Helper to normalize Yahoo's quirky array-of-single-key-objects JSON structure.
 */
function flattenYahooArray(arr: unknown): Record<string, any> {
  if (!Array.isArray(arr)) return (arr as Record<string, any>) || {};
  const merged: Record<string, any> = {};
  for (const item of arr) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      Object.assign(merged, item);
    }
  }
  return merged;
}

function yahooIndexedList<T = any>(container: Record<string, any> | undefined, key: string): T[] {
  if (!container) return [];
  const count = Number(container.count || 0);
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const entry = container[String(i)]?.[key];
    if (entry !== undefined) out.push(entry);
  }
  return out;
}

export class YahooFantasyClient {
  private http: AxiosInstance;

  constructor(accessToken: string) {
    this.http = axios.create({
      baseURL: YAHOO_FANTASY_BASE,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      params: { format: 'json' },
      timeout: 30_000,
    });
  }

  async fetchUserNflLeagues(): Promise<Array<{ leagueKey: string; name: string; season: number; renew?: string }>> {
    const resp = await this.http.get('/users;use_login=1/games;game_codes=nfl/leagues');
    const users = resp.data?.fantasy_content?.users;
    const userGames = users?.['0']?.user?.[1]?.games;
    const games = yahooIndexedList(userGames, 'game');

    const leagues: Array<{ leagueKey: string; name: string; season: number; renew?: string }> = [];
    for (const game of games) {
      const leagueContainer = game?.[1]?.leagues;
      const leagueEntries = yahooIndexedList(leagueContainer, 'league');
      for (const lg of leagueEntries) {
        const meta = Array.isArray(lg) ? lg[0] : lg;
        if (meta?.league_key) {
          leagues.push({
            leagueKey: meta.league_key,
            name: meta.name,
            season: Number(meta.season),
            renew: meta.renew || undefined,
          });
        }
      }
    }
    return leagues.sort((a, b) => b.season - a.season);
  }

  /**
   * Walks backward through Yahoo's `renew` field (format: "<game_id>_<league_id>")
   * to discover every historical season of the league.
   */
  async discoverLeagueHistory(latestLeagueKey: string): Promise<string[]> {
    const keys: string[] = [];
    const seen = new Set<string>();
    let currentKey: string | undefined = latestLeagueKey;

    while (currentKey && !seen.has(currentKey)) {
      seen.add(currentKey);
      keys.push(currentKey);
      const meta = await this.fetchLeagueMeta(currentKey);
      if (meta.renew && typeof meta.renew === 'string' && meta.renew.includes('_')) {
        const [prevGameId, prevLeagueId] = meta.renew.split('_');
        currentKey = `${prevGameId}.l.${prevLeagueId}`;
      } else {
        currentKey = undefined;
      }
    }
    return keys.reverse(); // Chronological order (oldest -> newest)
  }

  async fetchLeagueMeta(leagueKey: string): Promise<{
    leagueKey: string;
    name: string;
    season: number;
    numTeams: number;
    endWeek: number;
    renew?: string;
    renewed?: string;
  }> {
    const resp = await this.http.get(`/league/${leagueKey}`);
    const lg = resp.data?.fantasy_content?.league?.[0];
    return {
      leagueKey: lg.league_key,
      name: lg.name,
      season: Number(lg.season),
      numTeams: Number(lg.num_teams),
      endWeek: Number(lg.end_week || 17),
      renew: lg.renew || undefined,
      renewed: lg.renewed || undefined,
    };
  }

  async fetchStandings(leagueKey: string): Promise<Array<{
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
  }>> {
    const resp = await this.http.get(`/league/${leagueKey}/standings`);
    const standingsTeams = resp.data?.fantasy_content?.league?.[1]?.standings?.[0]?.teams;
    const teams = yahooIndexedList(standingsTeams, 'team');

    return teams.map((teamArr) => {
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
  }

  async fetchAllWeeklyMatchups(
    leagueKey: string,
    endWeek: number,
    teamKeyToFranchiseId: Map<string, string>
  ): Promise<WeeklyMatchup[]> {
    const matchups: WeeklyMatchup[] = [];
    for (let week = 1; week <= endWeek; week++) {
      try {
        const resp = await this.http.get(`/league/${leagueKey}/scoreboard;week=${week}`);
        const scoreboardMatchups =
          resp.data?.fantasy_content?.league?.[1]?.scoreboard?.['0']?.matchups;
        const entries = yahooIndexedList(scoreboardMatchups, 'matchup');

        for (const m of entries) {
          const teamsObj = m?.['0']?.teams || m?.teams;
          const mTeams = yahooIndexedList(teamsObj, 'team');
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
        // Some older seasons have fewer weeks; skip empty weeks gracefully
      }
    }
    return matchups;
  }

  async fetchFinalRoster(teamKey: string, endWeek: number): Promise<RosterPlayer[]> {
    const resp = await this.http.get(`/team/${teamKey}/roster;week=${endWeek}`);
    const playersObj = resp.data?.fantasy_content?.team?.[1]?.roster?.['0']?.players;
    const players = yahooIndexedList(playersObj, 'player');

    return players.map((pArr) => {
      const meta = flattenYahooArray(pArr[0]);
      return {
        playerKey: meta.player_key,
        playerId: String(meta.player_id),
        name: meta.name?.full || 'Unknown Player',
        position: meta.display_position || 'UTIL',
        nflTeam: meta.editorial_team_abbr || 'FA',
      };
    });
  }

  async fetchDraftResults(
    leagueKey: string,
    teamKeyToFranchiseId: Map<string, string>,
    rookiePlayerIds: Set<string>
  ): Promise<DraftPick[]> {
    const resp = await this.http.get(`/league/${leagueKey}/draftresults`);
    const draftObj = resp.data?.fantasy_content?.league?.[1]?.draft_results;
    const picks = yahooIndexedList(draftObj, 'draft_result');

    // Batch fetch player metadata in chunks of 25
    const playerKeys = picks.map((p: any) => p.player_key).filter(Boolean);
    const playerMap = new Map<string, { playerId: string; name: string; position: string; nflTeam: string }>();

    for (let i = 0; i < playerKeys.length; i += 25) {
      const chunk = playerKeys.slice(i, i + 25).join(',');
      try {
        const pResp = await this.http.get(`/league/${leagueKey}/players;player_keys=${chunk}`);
        const pObj = pResp.data?.fantasy_content?.league?.[1]?.players;
        const pEntries = yahooIndexedList(pObj, 'player');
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
        // Fallback to raw player key if batch lookup fails
      }
    }

    return picks.map((p: any) => {
      const info = playerMap.get(p.player_key);
      const playerId = info?.playerId || String(p.player_key).split('.p.')[1] || p.player_key;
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
        isRookie: rookiePlayerIds.has(playerId),
      };
    });
  }

  async fetchTransactions(leagueKey: string, season: number): Promise<LeagueTransaction[]> {
    const resp = await this.http.get(`/league/${leagueKey}/transactions`);
    const txObj = resp.data?.fantasy_content?.league?.[1]?.transactions;
    const entries = yahooIndexedList(txObj, 'transaction');

    const result: LeagueTransaction[] = [];
    for (const txArr of entries) {
      const meta = txArr[0];
      const playersContainer = txArr[1]?.players;
      const pList = yahooIndexedList(playersContainer, 'player');

      const players = pList.map((pArr) => {
        const pMeta = flattenYahooArray(pArr[0]);
        const txData = Array.isArray(pArr[1]?.transaction_data)
          ? pArr[1].transaction_data[0]
          : pArr[1]?.transaction_data || {};
        return {
          playerKey: pMeta.player_key,
          playerId: String(pMeta.player_id),
          name: pMeta.name?.full || pMeta.player_key,
          actionType: (txData.type || 'add') as 'add' | 'drop' | 'trade',
          sourceTeamKey: txData.source_team_key || undefined,
          destinationTeamKey: txData.destination_team_key || undefined,
        };
      });

      result.push({
        transactionKey: meta.transaction_key,
        type: meta.type,
        timestamp: Number(meta.timestamp || 0),
        season,
        players,
      });
    }
    return result;
  }
}
