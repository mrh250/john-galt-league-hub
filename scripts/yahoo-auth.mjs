import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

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

const clientId = process.env.YAHOO_CLIENT_ID;
const clientSecret = process.env.YAHOO_CLIENT_SECRET;
const redirectUri = process.env.YAHOO_REDIRECT_URI || 'https://localhost:3000/callback';

if (!clientId || !clientSecret) {
  console.error('Error: Set YAHOO_CLIENT_ID and YAHOO_CLIENT_SECRET in .env first.');
  process.exit(1);
}

const authParams = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirectUri,
  response_type: 'code',
  scope: 'fspt-r',
  language: 'en-us',
});

const authUrl = `https://api.login.yahoo.com/oauth2/request_auth?${authParams.toString()}`;

console.log('\n=== Step 1: Authorize Yahoo Fantasy Access ===');
console.log('Open this URL in your browser and approve access:\n');
console.log(authUrl);
console.log('\nAfter approving, Yahoo will redirect to your Redirect URI (your browser may say the page cannot be reached — that is normal!).');
console.log('Copy the FULL URL from your browser address bar (or just the `code=...` value).\n');

const rl = readline.createInterface({ input, output });
const rawInput = (await rl.question('Paste the redirected URL or authorization code here: ')).trim();
rl.close();

let code = rawInput;
if (rawInput.includes('code=')) {
  try {
    const parsed = new URL(rawInput);
    code = parsed.searchParams.get('code') || rawInput;
  } catch {
    const match = rawInput.match(/code=([^&\s]+)/);
    if (match) code = match[1];
  }
}

const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
const body = new URLSearchParams({
  grant_type: 'authorization_code',
  redirect_uri: redirectUri,
  code,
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
if (!resp.ok || !data.refresh_token) {
  console.error('\nFailed to exchange code for token:', data);
  process.exit(1);
}

console.log('\n=== Success! Save these 3 values in GitHub Actions Secrets ===');
console.log(`YAHOO_CLIENT_ID     = ${clientId}`);
console.log(`YAHOO_CLIENT_SECRET = ${clientSecret}`);
console.log(`YAHOO_REFRESH_TOKEN = ${data.refresh_token}`);
console.log('\nYou can also paste YAHOO_REFRESH_TOKEN into your local .env to test `npm run sync:yahoo`.\n');
