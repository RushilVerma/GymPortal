# Where should Gym Log store its data?

Gym Log is a personal workout log (exercises, sets, weight, reps, notes, body
weight) hosted on Cloudflare and opened mostly from a phone. This note compares
where that data can live and explains the choice the code makes.

## What the data looks like

- Small: one heavy year of training is about 15,000 sets. At roughly 100 bytes
  per row that is under 2 MB.
- Relational: sets belong to exercises, exercises belong to categories, and
  the useful reports (personal records, volume per week, the latest weight for
  an exercise) are `GROUP BY` / `MAX` queries.
- Written a little at a time, during a workout, often with poor gym Wi-Fi.
- Precious: losing two years of training history is the worst failure this app
  can have.

## Options

| Option | Where the data lives | Phone + PC see the same data | Works offline | Cost | Verdict |
|---|---|---|---|---|---|
| **Browser storage only** (localStorage / IndexedDB) | Inside one browser on one device | No | Yes | Free | Fine for a demo; the browser can wipe it (iOS Safari clears site data after 7 days without a visit unless the app is installed to the home screen) |
| **Cloudflare D1** (serverless SQLite) | Cloudflare's database, reached through Pages Functions | Yes | Needs a local cache (built in) | Free tier: 5 GB, 5M reads and 100k writes a day | **Chosen** |
| Cloudflare KV | Key-value store | Yes | No | Free tier: 1k writes a day | Wrong shape: no queries, eventually consistent, so a set logged on the phone can take up to 60 s to show elsewhere |
| Cloudflare R2 (store one JSON file) | Object storage | Yes | No | Free tier: 10 GB | Works as a backup target, but every change rewrites the whole file, and two devices can overwrite each other |
| Durable Objects (SQLite) | One object per user | Yes | No | Free on Workers Free since 2025 | Strong consistency and good for real-time sync, but more code than this app needs |
| External DB (Supabase, Neon, Firebase, Turso) | Another vendor | Yes | Depends | Free tiers exist | Adds a second account, API keys and latency outside Cloudflare, with nothing gained at this size |
| Google Sheets / Drive | Your Google account | Yes | No | Free | Easy to look at, but OAuth setup, rate limits and no real queries |

## Recommendation: D1 as the source of truth, the browser as a cache

1. **Cloudflare D1** holds every exercise and set. It is SQL, so reports are
   single queries, it sits on the same platform as the site, and this
   app's data is a tiny fraction of the free tier.
2. **The browser keeps a copy** (localStorage). The app shows data from the
   copy at once and writes new sets to it first, then sends them to the API.
   A set logged with no signal is queued and sent when the connection returns.
3. **Cloudflare Access** guards the whole site (free for up to 50 users).
   You sign in with a one-time code sent to your email; no password code lives
   in this app. Access passes your email to the API, which uses it as the user
   id, so each person who signs in gets their own log.
4. **Backups**: the Settings screen exports everything to a JSON file and can
   import it again. D1 also has Time Travel: it can restore the database to
   any minute in the last 7 days (Free plan) or 30 days (Paid plan):

   ```
   npx wrangler d1 time-travel restore gym-log --timestamp=<unix seconds>
   ```

## When to revisit

- More than a handful of users, or wanting sets to appear live on a second
  screen while you train: move each user into a Durable Object with SQLite.
- Wanting the app to work fully offline for days and merge edits from several
  devices: switch the local cache to IndexedDB and add per-row `updated_at`
  conflict handling (the schema already stores `updated_at`).
