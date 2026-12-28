# Yahoo Fantasy Football League Hub (GitHub Pages + GitHub Actions)

A **100% free, zero-credit-card, ready-to-deploy** React + TypeScript website that pulls all historical seasons from your Yahoo Fantasy Football league via GitHub Actions, saves the computed stats and custom keeper audit to static JSON, and hosts the site on **GitHub Pages**.

## Custom Keeper Rules Built In
1. **Veteran Keeper (Round 2):** 1 veteran per team selected from the team's final end-of-season roster from the previous season.
2. **Rookie Keeper Rights (Original Drafted Round):** Retained for any rookie drafted by that franchise who has **never been traded or dropped** (verified automatically across every season's Yahoo transaction log and final rosters, with an interactive Rookie Tag override editor).

---

## Setup & Deployment (5 Minutes)

### 1. Create a Yahoo Developer App
1. Go to [developer.yahoo.com/apps/create/](https://developer.yahoo.com/apps/create/) and sign in with the Yahoo account in your league.
2. Select **Confidential Client**.
3. Set **Redirect URI** to `https://localhost:3000/callback` (Yahoo only needs a valid HTTPS URL; you'll copy the `code` from the browser address bar in Step 2).
4. Under **API Permissions**, check **Fantasy Sports → Read**.
5. Create the app and copy your **Client ID** and **Client Secret**.

### 2. Get Your One-Time Yahoo Refresh Token Locally
```powershell
npm install
Copy-Item .env.example .env
# Paste YAHOO_CLIENT_ID and YAHOO_CLIENT_SECRET into .env
npm run yahoo:auth
```
The script prints a Yahoo login URL. Open it in your browser, approve access, and paste the redirected URL (or `code` value) back into the terminal. It will print your `YAHOO_REFRESH_TOKEN`.

*(Optional: run `npm run sync:yahoo` locally right now to verify it pulls your league into `public/data/league-data.json`, then preview with `npm run dev`!)*

### 3. Push to GitHub & Add Repository Secrets
1. Create a new GitHub repository and push this folder:
   ```powershell
   git init
   git add .
   git commit -m "Initial Yahoo Fantasy League Hub"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
   git push -u origin main
   ```
2. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `YAHOO_CLIENT_ID`
   - `YAHOO_CLIENT_SECRET`
   - `YAHOO_REFRESH_TOKEN`
   - *(Optional)* `YAHOO_LATEST_LEAGUE_KEY` (e.g. `449.l.123456`; leave unset to auto-detect your most recent NFL league)

### 4. Enable GitHub Pages & Run Your First Sync
1. Go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
2. Go to **Settings → Actions → General → Workflow permissions** and select **Read and write permissions** (so the sync workflow can commit updated `league-data.json`).
3. Go to the **Actions** tab, click **Sync Yahoo Fantasy League**, and click **Run workflow**.
4. Once it commits `public/data/league-data.json`, the **Deploy to GitHub Pages** workflow runs automatically and publishes your live site at `https://<YOUR_USERNAME>.github.io/<YOUR_REPO>/`.
