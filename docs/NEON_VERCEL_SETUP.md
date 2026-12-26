# Neon PostgreSQL on Vercel

Vehicle Racing 1 uses Neon PostgreSQL as its persistent database and Prisma ORM as the data layer. The browser never connects to Neon directly. Only Vercel API Functions read the database through `src/server/prisma.ts`.

## 1. Connect Neon to Vercel

1. Create or choose a Neon project.
2. In Neon Console, open **Integrations → Vercel**, or add Neon from Vercel's Marketplace/Connectable Accounts.
3. Connect the Neon project to the `vehicle-racing-1` Vercel project.
4. Choose a stable production Neon branch for Production.
5. Enable a persistent development branch if available. Preview deployments should receive isolated Neon branches.
6. Ensure the integration exposes the variables below for Development, Preview, and Production.

The Neon-managed Vercel integration currently provides:

| Variable | Use |
|---|---|
| `DATABASE_URL` | Pooled connection for Vercel API Functions. Hostname normally contains `-pooler`. |
| `DATABASE_URL_UNPOOLED` | Direct connection for Prisma migrations and seed operations. |

Do not prefix either variable with `VITE_`. Do not put either credential in browser code. `DATABASE_URL` should remain pooled for serverless traffic; Prisma schema migrations should use the direct/unpooled URL.

## 2. Local development

Copy `.env.example` to `.env` and paste the two connection strings from Neon Console → Connect. The pooled URL goes into `DATABASE_URL`; the direct URL goes into `DATABASE_URL_UNPOOLED`. Do this before `npm install`, because the install hook generates Prisma Client from the schema.

```bash
cp .env.example .env
# Fill in both Neon URLs.
npm install
npm run db:validate
npm run db:migrate
npm run db:seed
npm run dev
```

`npm run dev` starts Vite for the frontend only. Vercel Functions are not executed by Vite. To test profile/race APIs locally, link the Vercel project and run `vercel dev` after pulling the Development environment variables.

## 3. Vercel deployment

`vercel.json` runs `npm run db:migrate && npm run db:seed && npm run build`. This expects the Neon integration to have supplied `DATABASE_URL_UNPOOLED` and `DATABASE_URL` to the deployment environment. The migration and seed are idempotent for repeated Vercel builds; the package `postinstall` hook generates Prisma Client.

Use Neon preview branches to isolate schema changes between preview deployments. Never point Preview deployments at the Production branch. Review migration SQL before merging destructive schema changes.

For local setups, run the catalog seed after the first migration (Vercel runs it automatically during build):

```bash
npm run db:seed
```

The seed is idempotent: it upserts the three vehicle classes and fifteen cosmetic skin catalogue records. New Guest profiles receive the free tier-5 starter skin for each vehicle class when the catalogue has been seeded.

## 4. API checks

- `GET /api/health` — database connectivity check; never returns connection credentials.
- `POST /api/guest` — creates a Guest profile or returns the existing profile bound to its HttpOnly cookie.
- `GET /api/guest` — reads the authenticated Guest profile.
- `PATCH /api/guest` — updates display name, supported preferences, and the selected skin after verifying it is owned.
- `GET /api/races/history` — reads the current Guest player's latest 1–20 race summaries.
- `GET /api/garage` — returns the skin catalogue and current ownership.
- `POST /api/garage` — purchases a skin using an atomic conditional balance debit and a unique ledger entry.
- `POST /api/races/submit` — stores a client-reported race summary as `PENDING`; it deliberately does not award XP/RC.

Race submission validation checks schema, allowed values, reasonable time bounds, and duplicate submissions. It is **not authoritative simulation**: the browser still reports race telemetry. These summaries are stored as `PENDING`, get zero XP/RC, and are not eligible for leaderboard publication. Competitive rewards and leaderboard records must wait for server-authoritative simulation or trusted replay validation.

## 5. Important Neon behavior

Neon may scale an idle compute to zero, so the first request after inactivity can be slower. The Neon adapter is used for server-side Prisma access. Connection strings should be copied from Neon Console rather than constructed manually. Keep Production, Preview, and Development branches separated.
