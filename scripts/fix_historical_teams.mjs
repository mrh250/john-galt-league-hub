/**
 * fix-historical-teams.mjs
 *
 * Yahoo's historical API returns a player's LAST-KNOWN NFL team (with modern
 * franchise abbreviations like LV/LAR/LAC) rather than the team they actually
 * played for in that draft season.
 *
 * This script fetches nflverse's season-by-season roster CSVs (2013–2026) and
 * updates `nflTeam` on every draft pick and final roster player in
 * `public/data/league-data.json` to match their real team for that exact year.
 *
 * Usage (from your project root):
 *   node scripts/fix-historical-teams.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_PATH = path.resolve('public/data/league-data.json');

function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function normalizePos(pos) {
  const p = String(pos || '').toUpperCase().trim();
  if (p === 'DST' || p === 'D/ST') return 'DEF';
  if (p === 'HB' || p === 'FB') return 'RB';
  if (p === 'PK') return 'K';
  return p;
}

function eraTeamAbbr(team, season) {
  const t = String(team || '').toUpperCase().trim();
  if (!t) return '';
  if (t === 'LA' || t === 'LAR') return season <= 2015 ? 'STL' : 'LAR';
  if (t === 'LAC') return season <= 2016 ? 'SD' : 'LAC';
  if (t === 'LV') return season <= 2019 ? 'OAK' : 'LV';
  return t;
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

async function fetchSeasonRosterMap(season) {
  const url = `https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_${season}.csv`;
  const resp = await fetch(url);
  if (!resp.ok) {
    return null;
  }
  const text = await resp.text();
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return null;

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idxName = headers.indexOf('full_name');
  const idxPos = headers.indexOf('position');
  const idxTeam = headers.indexOf('team');
  if (idxName === -1 || idxTeam === -1) return null;

  // Map both "normName|pos" and fallback "normName"
  const byNamePos = new Map();
  const byName = new Map();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawName = cols[idxName];
    const rawTeam = cols[idxTeam];
    const rawPos = idxPos !== -1 ? cols[idxPos] : '';
    if (!rawName || !rawTeam) continue;

    const norm = normalizeName(rawName);
    const pos = normalizePos(rawPos);
    const team = eraTeamAbbr(rawTeam, season);
    if (!norm || !team) continue;

    if (pos) {
      const key = `${norm}|${pos}`;
      if (!byNamePos.has(key)) byNamePos.set(key, team);
    }
    if (!byName.has(norm)) byName.set(norm, team);
  }

  return { byNamePos, byName };
}

async function main() {
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  const data = JSON.parse(raw.replace(/^\uFEFF/, ''));

  if (!Array.isArray(data.seasons)) {
    throw new Error('Expected `seasons` array in public/data/league-data.json');
  }

  let draftUpdated = 0;
  let rosterUpdated = 0;
  const samples = [];

  for (const seasonDoc of data.seasons) {
    const year = seasonDoc.season;
    process.stdout.write(`Fetching ${year} NFL rosters... `);
    const rosterMap = await fetchSeasonRosterMap(year);

    if (!rosterMap) {
      console.log('not available yet (applying era-only team fixes).');
    } else {
      console.log(`loaded (${rosterMap.byName.size} players).`);
    }

    const resolveTeam = (playerName, position, currentTeam) => {
      const pos = normalizePos(position);
      if (pos === 'DEF') {
        return eraTeamAbbr(currentTeam, year);
      }
      if (rosterMap) {
        const norm = normalizeName(playerName);
        const exact = rosterMap.byNamePos.get(`${norm}|${pos}`);
        if (exact) return exact;
        const fallback = rosterMap.byName.get(norm);
        if (fallback) return fallback;
      }
      return eraTeamAbbr(currentTeam, year);
    };

    for (const pick of seasonDoc.draftPicks || []) {
      const nextTeam = resolveTeam(pick.playerName, pick.position, pick.nflTeam);
      if (nextTeam && nextTeam !== pick.nflTeam) {
        if (samples.length < 12) {
          samples.push(`${year} ${pick.playerName} (${pick.position}): ${pick.nflTeam} -> ${nextTeam}`);
        }
        pick.nflTeam = nextTeam;
        draftUpdated++;
      }
    }

    for (const team of seasonDoc.teams || []) {
      for (const player of team.finalRoster || []) {
        const nextTeam = resolveTeam(player.name, player.position, player.nflTeam);
        if (nextTeam && nextTeam !== player.nflTeam) {
          player.nflTeam = nextTeam;
          rosterUpdated++;
        }
      }
    }
  }

  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');

  console.log('\nDone!');
  console.log(`Updated ${draftUpdated} draft picks and ${rosterUpdated} final roster entries.`);
  if (samples.length > 0) {
    console.log('\nSample corrections:');
    for (const s of samples) console.log(`  - ${s}`);
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});