# John Galt is a Keeper — Fantasy Football League Hub

A private, mobile-friendly React + TypeScript + Supabase web app for the **John Galt is a Keeper** fantasy football league, hosted on **GitHub Pages**.

**Live Site:** [https://mrh250.github.io/john-galt-league-hub/](https://mrh250.github.io/john-galt-league-hub/)

---

## League Keeper Rules Built In

1. **Veteran Keeper (Round 2):** Each franchise may keep 1 veteran from its previous end-of-season roster in Round 2.
2. **Rookie Keeper Rights (Original Drafted Round):** Retained for any drafted rookie who has **never been traded or dropped**, automatically audited across historical draft logs, transaction logs, and end-of-season rosters.

---

## Pages & Features

The navigation is organized into 5 top-bar menus (mirrored in the mobile drawer):

### Keepers
- **Keeper Tracker:** Eligible Round 2 veterans, rookie keeper rights, and keeper draft board (Draft Grid & Team Cards views).
- **Keeper Submission Portal:** Sealed, franchise-locked official keeper submissions with a Commissioner **Lock / Open Submissions** window toggle and **Reveal** switch.
- **Pre-Draft Keeper Board:** Round-by-round slotted keepers and unkept draft pool preview.
- **Draft Archive:** Year-by-year historical draft boards and pick logs.

### Standings
- **All-Time Leaderboard:** FPM, podium finishes, career W-L, All-Play %, and Net Luck.
- **Trophy Case & Wall of Shame:** Championship banners and Toilet Bowl last-place lore.
- **Year-by-Year Finish Matrix:** Season-by-season final standings grid.
- **Playoff & Championship Vault:** Postseason win rates, playoff appearances, and title banners.
- **Season Archive:** Individual season standings, rosters, and weekly matchups.

### Analytics
- **H2H Tale of the Tape:** Side-by-side rivalry comparison card between any two managers.
- **Head-to-Head Rivalry Matrix:** All-time matchup records between every franchise.
- **Franchise Spotlight:** Career dossier, rivalries, and keeper tree for each manager.
- **Charts & Trendlines:** Interactive FPM trajectories and Luck Quadrant scatter plot.
- **Schedule Swap Simulator:** What-if records if every team played each other's schedule.
- **Luck & Schedule Lab:** Actual wins vs. expected All-Play wins and strength-of-schedule extremes.

### Records
- **League Record Book:** Single-week explosions, blowouts, nail-biters, and streaks.
- **Keeper Hall of Fame:** Longest-held rookie keepers and deepest late-round steals.
- **The One That Got Away:** Drafted rookies whose keeper rights were dropped or traded.
- **Waiver Wire & Trade Ledger:** Most active GMs, total adds/drops, and top trade partners.

### Front Office
- **Commissioner's Bulletin:** League announcements and weekly power rankings.
- **League Polls & Rule Votes:** Verified 1-vote-per-franchise polls with live tallies.
- **League Constitution & Rules:** Keeper eligibility, draft slots, and league bylaws.
- **Sync Status:** Archive sync health and season data coverage.

---

## Security & Architecture

- **Frontend:** React 18, TypeScript (`tsc && vite build`), Tailwind CSS, Lucide icons, and a broadcast-style stadium theme with mobile-safe sticky tables and navigation drawer.
- **Authentication & Franchise Claims:** Supabase Auth behind a login gate. Managers claim their franchise once; the Commissioner approves pending claims (`franchise_members.status = 'approved'`), and a partial unique index prevents duplicate approved claims.
- **Privacy & RLS:** Member emails are hidden from non-commissioners via Row Level Security and `SECURITY DEFINER` RPCs (`get_approved_franchise_ids`, `get_keeper_submission_status`).
- **Private League Data:** Full historical `league-data.json` lives in a private Supabase Storage bucket (`league-data`) accessible only to approved league members. Only a minimal `public/data/franchise-directory.json` (franchise IDs and manager names) is shipped publicly for the claim picker.
- **Hard Keeper Lock:** When `keeper_portal_settings.is_open` is `false` (default), submissions are blocked at both the database RLS and UI layers for everyone—including the Commissioner.

---

## Local Development

### Prerequisites
- Node.js 20+ (Node 24 used in GitHub Actions)
- A Supabase project configured with the SQL scripts below

### Setup (PowerShell)

1. Install dependencies:
   ```powershell
   npm install
   ```

2. Create a local `.env` file in the project root:
   ```env
   VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
   ```

3. Start the local dev server:
   ```powershell
   npm run dev
   ```

4. Type-check and build for production:
   ```powershell
   npm run build
   ```

---

## Supabase Database & Storage Setup

Run the SQL migrations in the Supabase SQL Editor in this order:

1. `supabase/franchise_identity_and_keepers.sql` — `franchise_members`, `keeper_submissions`, and base RLS/RPCs.
2. `supabase/security_hardening.sql` — Commissioner approval workflow, private `league-data` Storage bucket policies, and email-hiding RLS.
3. `supabase/keeper_window_lock.sql` — `keeper_portal_settings` (`is_open` / `is_revealed`) and hard-lock RLS policies.
4. `supabase/league_community_tables.sql` — `league_polls`, `league_poll_votes`, and `commissioner_posts`.

### Updating League Data
When refreshing historical or current-season league data:
1. Upload the updated `league-data.json` to the private Supabase Storage bucket **`league-data`**.
2. Regenerate the minimal public franchise directory (if franchises/managers changed):
   ```powershell
   node scripts/generate-franchise-directory.mjs
   ```

---

## Deployment (GitHub Pages)

Deployment runs automatically on push to `main` via `.github/workflows/deploy-pages.yml`.

### Required Repository Secrets
In **Settings → Secrets and variables → Actions**, ensure these secrets are set:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### Standard Push Workflow (PowerShell)
```powershell
npm run build
git add .
git commit -m "Describe your update"
git push
```
