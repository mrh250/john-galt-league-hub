import * as admin from 'firebase-admin';
import cors from 'cors';
import { onRequest } from 'firebase-functions/v2/https';
import {
  buildYahooAuthUrl,
  exchangeCodeForTokens,
  getValidAccessToken,
  YahooFantasyClient,
} from './yahooClient';
import { computeSeasonTeamStats } from './statsEngine';
import { evaluateLeagueKeepers } from './keeperEngine';
import { RosterPlayer, SeasonDocument } from './types';

admin.initializeApp();
const corsHandler = cors({ origin: true });

export const healthCheck = onRequest((req, res) => {
  corsHandler(req, res, async () => {
    const oauthSnap = await admin.firestore().collection('yahooSync').doc('oauth').get();
    const statusSnap = await admin.firestore().collection('yahooSync').doc('status').get();
    res.json({
      ok: true,
      yahooConnected: oauthSnap.exists,
      lastSync: statusSnap.exists ? statusSnap.data() : null,
    });
  });
});

export const yahooAuthStart = onRequest((req, res) => {
  corsHandler(req, res, () => {
    const state = Math.random().toString(36).slice(2);
    const authUrl = buildYahooAuthUrl(state);
    res.redirect(authUrl);
  });
});

export const yahooAuthCallback = onRequest((req, res) => {
  corsHandler(req, res, async () => {
    const code = String(req.query.code || '');
    if (!code) {
      res.status(400).send('Missing Yahoo authorization code.');
      return;
    }
    try {
      await exchangeCodeForTokens(code);
      const appBase = process.env.APP_BASE_URL || '/';
      res.redirect(`${appBase}?yahoo_connected=1`);
    } catch (err: any) {
      res.status(500).send(`Yahoo OAuth exchange failed: ${err.message}`);
    }
  });
});

export const syncAllSeasons = onRequest({ timeoutSeconds: 540, memory: '512MiB' }, (req, res) => {
  corsHandler(req, res, async () => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed. Use POST.' });
      return;
    }

    const expectedKey = process.env.SYNC_ADMIN_KEY;
    const providedKey = req.headers['x-sync-admin-key'] || req.body?.adminKey;
    if (expectedKey && providedKey !== expectedKey) {
      res.status(403).json({ error: 'Invalid sync admin key.' });
      return;
    }

    try {
      const accessToken = await getValidAccessToken();
      const yahoo = new YahooFantasyClient(accessToken);

      let latestLeagueKey: string | undefined = req.body?.latestLeagueKey;
      if (!latestLeagueKey) {
        const userLeagues = await yahoo.fetchUserNflLeagues();
        if (userLeagues.length === 0) {
          res.status(404).json({ error: 'No Yahoo NFL Fantasy leagues found for this account.' });
          return;
        }
        latestLeagueKey = userLeagues[0].leagueKey;
      }

      // Load manual rookie overrides saved in Firestore
      const overridesSnap = await admin.firestore().collection('keeperOverrides').doc('rookies').get();
      const manualRookieOverrides: Record<string, boolean> = overridesSnap.exists
        ? (overridesSnap.data() as Record<string, boolean>)
        : {};

      const leagueKeys = await yahoo.discoverLeagueHistory(latestLeagueKey);
      const syncedSeasons: SeasonDocument[] = [];
      const db = admin.firestore();

      for (const leagueKey of leagueKeys) {
        const meta = await yahoo.fetchLeagueMeta(leagueKey);
        const standings = await yahoo.fetchStandings(leagueKey);

        // Map each teamKey to a stable franchiseId (manager GUID by default)
        const teamKeyToFranchiseId = new Map<string, string>();
        for (const s of standings) {
          teamKeyToFranchiseId.set(s.teamKey, s.managerGuid || s.teamKey);
        }

        const matchups = await yahoo.fetchAllWeeklyMatchups(
          leagueKey,
          meta.endWeek,
          teamKeyToFranchiseId
        );

        const finalRosters = new Map<string, RosterPlayer[]>();
        for (const s of standings) {
          const roster = await yahoo.fetchFinalRoster(s.teamKey, meta.endWeek);
          finalRosters.set(s.teamKey, roster);
        }

        const seasonRookieIds = new Set<string>(
          Object.entries(manualRookieOverrides)
            .filter(([k, v]) => v && k.startsWith(`${meta.season}:`))
            .map(([k]) => k.split(':')[1])
        );

        const draftPicks = await yahoo.fetchDraftResults(
          leagueKey,
          teamKeyToFranchiseId,
          seasonRookieIds
        );
        const transactions = await yahoo.fetchTransactions(leagueKey, meta.season);

        const teams = computeSeasonTeamStats(
          meta.season,
          standings,
          matchups,
          teamKeyToFranchiseId,
          finalRosters
        );

        const champion = teams.find((t) => t.isChampion);
        const seasonDoc: SeasonDocument = {
          season: meta.season,
          leagueKey: meta.leagueKey,
          leagueName: meta.name,
          numTeams: meta.numTeams,
          endWeek: meta.endWeek,
          renew: meta.renew,
          renewed: meta.renewed,
          championFranchiseId: champion?.franchiseId,
          teams,
          draftPicks,
          transactions,
          matchups,
          syncedAt: new Date().toISOString(),
        };

        await db.collection('seasons').doc(String(meta.season)).set(seasonDoc);
        syncedSeasons.push(seasonDoc);
      }

      const keeperProfiles = evaluateLeagueKeepers(syncedSeasons, manualRookieOverrides);

      await db.collection('league').doc('keepers').set({
        updatedAt: new Date().toISOString(),
        profiles: keeperProfiles,
      });

      await db.collection('yahooSync').doc('status').set({
        lastSyncedAt: new Date().toISOString(),
        seasonsSynced: syncedSeasons.map((s) => s.season),
        latestLeagueKey,
      });

      res.json({
        ok: true,
        seasonsSynced: syncedSeasons.map((s) => s.season),
        keeperProfilesCount: keeperProfiles.length,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Sync failed' });
    }
  });
});
