import fs from 'node:fs';
import path from 'node:path';

const NFLVERSE_PLAYERS_CSV =
  'https://github.com/nflverse/nflverse-data/releases/download/players/players.csv';
const LEAGUE_DATA_PATH = path.resolve('public/data/league-data.json');
const BACKUP_PATH = path.resolve('public/data/league-data.backup.json');

function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/['’.`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePos(pos) {
  const p = String(pos || '').toUpperCase().split(',')[0].trim();
  if (p === 'FB' || p === 'HB') return 'RB';
  if (p === 'PK') return 'K';
  return p;
}

/**
 * RFC-4180 CSV line parser (handles quoted fields with embedded commas).
 */
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

async function loadNflversePlayers() {
  console.log('Downloading nflverse players.csv...');
  const resp = await fetch(NFLVERSE_PLAYERS_CSV, { redirect: 'follow' });
  if (!resp.ok) {
    throw new Error(`Failed to download nflverse players.csv (${resp.status})`);
  }
  const text = await resp.text();
  const lines = text.split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(lines[0]);
  const col = (name) => headers.indexOf(name);

  const idxDisplay = col('display_name');
  const idxFirst = col('first_name');
  const idxLast = col('last_name');
  const idxFootball = col('football_name');
  const idxPos = col('position');
  const idxRookie = col('rookie_season');
  const idxDraft = col('draft_year');

  // Map normalized name -> array of { pos, rookieSeason }
  const byName = new Map();
  const addEntry = (rawName, pos, rookieSeason) => {
    const norm = normalizeName(rawName);
    if (!norm || !rookieSeason) return;
    if (!byName.has(norm)) byName.set(norm, []);
    byName.get(norm).push({ pos: normalizePos(pos), rookieSeason });
  };

  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i]);
    const rookieVal = Number(row[idxRookie] || row[idxDraft] || 0);
    if (!rookieVal || Number.isNaN(rookieVal)) continue;

    const pos = idxPos >= 0 ? row[idxPos] : '';
    const displayName = idxDisplay >= 0 ? row[idxDisplay] : '';
    const firstName = idxFirst >= 0 ? row[idxFirst] : '';
    const lastName = idxLast >= 0 ? row[idxLast] : '';
    const footballName = idxFootball >= 0 ? row[idxFootball] : '';

    if (displayName) addEntry(displayName, pos, rookieVal);
    if (firstName && lastName) {
      const combined = `${firstName} ${lastName}`;
      if (normalizeName(combined) !== normalizeName(displayName)) {
        addEntry(combined, pos, rookieVal);
      }
    }
    if (footballName && lastName) {
      const alt = `${footballName} ${lastName}`;
      if (
        normalizeName(alt) !== normalizeName(displayName) &&
        normalizeName(alt) !== normalizeName(`${firstName} ${lastName}`)
      ) {
        addEntry(alt, pos, rookieVal);
      }
    }
  }

  console.log(`Loaded ${byName.size.toLocaleString()} unique NFL player names from nflverse.`);
  return byName;
}

async function main() {
  if (!fs.existsSync(LEAGUE_DATA_PATH)) {
    console.error(`Could not find ${LEAGUE_DATA_PATH}. Place your exported league-data.json there first.`);
    process.exit(1);
  }

  const raw = fs.readFileSync(LEAGUE_DATA_PATH, 'utf8').replace(/^\uFEFF/, '');
  fs.writeFileSync(BACKUP_PATH, raw, 'utf8');
  const data = JSON.parse(raw);
  const byName = await loadNflversePlayers();

  let totalPicks = 0;
  let totalRookies = 0;
  const unmatched = [];
  let hiddenGuidTeams = 0;

  for (const seasonDoc of data.seasons || []) {
    const year = Number(seasonDoc.season);
    const seasonRookies = [];

    for (const t of seasonDoc.teams || []) {
      if (t.managerGuid === '--' || t.franchiseId === '--') {
        hiddenGuidTeams++;
      }
    }

    for (const pick of seasonDoc.draftPicks || []) {
      totalPicks++;
      const pos = normalizePos(pick.position);
      if (pos === 'DEF' || pos === 'DST') {
        pick.isRookie = false;
        continue;
      }

      const norm = normalizeName(pick.playerName);
      const candidates = byName.get(norm);

      if (!candidates || candidates.length === 0) {
        pick.isRookie = false;
        unmatched.push({ season: year, round: pick.round, playerName: pick.playerName, pos });
        continue;
      }

      // Prefer exact position match; fall back to any matching player name if position differs slightly
      const posMatches = candidates.filter((c) => c.pos === pos);
      const pool = posMatches.length > 0 ? posMatches : candidates;

      const isRookie = pool.some((c) => c.rookieSeason === year);
      pick.isRookie = isRookie;

      if (isRookie) {
        totalRookies++;
        seasonRookies.push(`Rd ${pick.round} ${pick.playerName} (${pos})`);
      }
    }

    console.log(
      `[${year}] Tagged ${seasonRookies.length} rookie(s): ${
        seasonRookies.length > 0 ? seasonRookies.slice(0, 8).join(', ') + (seasonRookies.length > 8 ? ` (+${seasonRookies.length - 8} more)` : '') : 'none'
      }`
    );
  }

  fs.writeFileSync(LEAGUE_DATA_PATH, JSON.stringify(data, null, 2), 'utf8');

  console.log('\n=== Summary ===');
  console.log(`Scanned ${totalPicks} total draft picks across ${(data.seasons || []).length} seasons.`);
  console.log(`Tagged ${totalRookies} true NFL rookie draft picks.`);
  console.log(`Updated: ${LEAGUE_DATA_PATH} (backup saved at public/data/league-data.backup.json)`);

  if (unmatched.length > 0) {
    const uniqueUnmatched = Array.from(
      new Map(unmatched.map((u) => [`${u.season}:${u.playerName}`, u])).values()
    );
    console.log(`\nUnmatched non-DEF picks (${uniqueUnmatched.length}) — review in "Edit Draft Rookie Tags" if any were rookies:`);
    for (const u of uniqueUnmatched.slice(0, 25)) {
      console.log(`  - ${u.season} Rd ${u.round}: ${u.playerName} (${u.pos})`);
    }
    if (uniqueUnmatched.length > 25) {
      console.log(`  ... and ${uniqueUnmatched.length - 25} more.`);
    }
  }

  if (hiddenGuidTeams > 0) {
    console.log(
      `\nNOTE: Detected ${hiddenGuidTeams} team-season entries with hidden Yahoo manager GUID ("--"). ` +
        `If any franchise's history looks split across years, we can map those by team/manager name next!`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
