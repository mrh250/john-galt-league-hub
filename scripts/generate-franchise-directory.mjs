import fs from 'node:fs';
import path from 'node:path';

const leagueDataPath = path.resolve('public/data/league-data.json');
const outPath = path.resolve('public/data/franchise-directory.json');

if (!fs.existsSync(leagueDataPath)) {
  console.error('Could not find public/data/league-data.json');
  process.exit(1);
}

const payload = JSON.parse(fs.readFileSync(leagueDataPath, 'utf8'));
const seasons = Array.isArray(payload.seasons) ? payload.seasons : [];
if (seasons.length === 0) {
  console.error('No seasons found in league-data.json');
  process.exit(1);
}

const latest = [...seasons].sort((a, b) => b.season - a.season)[0];
const directory = latest.teams
  .map((t) => ({
    franchiseId: t.franchiseId,
    managerName: t.managerName,
    teamName: t.teamName,
  }))
  .sort((a, b) => a.managerName.localeCompare(b.managerName));

fs.writeFileSync(outPath, JSON.stringify(directory, null, 2) + '\n', 'utf8');
console.log(`Wrote ${directory.length} franchises to public/data/franchise-directory.json`);
