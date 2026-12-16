# Gym Log

A mobile-first workout log: pick an exercise, log weight × reps, see your
history, personal records (PR) and a progress graph. Runs on Cloudflare Workers,
stores data in Cloudflare D1, and installs to your phone's home screen.

Why D1, and the other options considered: see [DATA_STORAGE.md](DATA_STORAGE.md).

```
public/            the app (plain HTML/CSS/JS, no build step)
src/worker.js      Worker entry: routes /api/sync
functions/api/     the sync handler
schema.sql         D1 tables
wrangler.toml      Cloudflare config
```

## Run locally

```
npm install
npm run db:init:local
npm run dev            # http://localhost:8788
```

`.dev.vars` sets `ALLOW_ANON=1` so the API works locally without Cloudflare Access.

## Deploy to Cloudflare

1. Sign in: `npx wrangler login`
2. Create the database, then paste the `database_id` it prints into `wrangler.toml`:
   `npx wrangler d1 create gym-log`
3. Create the tables: `npm run db:init`
4. Deploy: `npm run deploy`, or push to the branch that Workers Builds watches.
   With a Git-connected Worker, set the production branch to `web`, the deploy
   command to `npx wrangler deploy`, and make `name` in `wrangler.toml` match
   the Worker's name.
5. Protect it with Cloudflare Access (free up to 50 users). Without this step the
   API answers 401 to everyone, so nothing is saved to the server:
   - Dashboard: Workers & Pages, select the Worker, **Access** tab,
     **Protect this Worker behind Access**, **All traffic**, with a policy that
     allows only your email.
   - In Zero Trust, open the application this created and copy its
     **Audience (AUD) tag** and your team domain
     (`<team>.cloudflareaccess.com`) into `ACCESS_AUD` and
     `ACCESS_TEAM_DOMAIN` in `wrangler.toml`, then deploy again.
6. On your phone open the site, sign in with the emailed code, then
   **Add to Home Screen** (Safari share menu, or Chrome's menu).

## How data moves

- Every change is saved in the browser first, then sent to `/api/sync` within a
  second. With no signal, changes wait (the top bar shows `Offline · N waiting`)
  and go up when the phone reconnects.
- The server keeps the newest version of each row (by `updated_at`) and returns
  everything changed since the device last synced, so phone and laptop stay in step.
- Deletes are soft (`deleted = 1`) so they sync like any other change.
- Backups: Settings → Export backup (JSON). D1 Time Travel can also roll the
  database back to any minute in the last 7 days (Free) or 30 days (Paid).
