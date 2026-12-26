# Changelog

## 0.2.0 — Neon database foundation

- Standardized PostgreSQL on Neon and documented pooled `DATABASE_URL` versus direct `DATABASE_URL_UNPOOLED` usage with Vercel.
- Added Prisma Neon adapter client, initial migration source and an idempotent seed for three vehicle classes and fifteen skin records.
- Added HttpOnly Guest session cookies, profile/settings sync, database health, garage catalogue/purchase endpoints and RC ledger foundations.
- Added idempotent race-summary persistence and recent race history to Neon.
- Connected the Garage screen to the seeded 15-skin catalogue, live ownership, Racing Credits balance, equipped-skin selection and atomic unlock endpoint.
- Applied skin-specific cosmetic paint to the 3D player vehicle, persisted the equipped-skin preference on the Guest profile, and included the selected skin in saved race summaries; the API verifies ownership and category compatibility.
- Added SQL-level integrity constraints for progression balances, vehicle wheel counts, skin pricing, pending race rewards and challenge date windows.
- Changed unverified client race submissions to `PENDING` with zero XP/RC and no leaderboard eligibility to prevent reward spoofing.
- Fixed pause-aware race timing and added collision-count/damage reporting.
- Expanded core tests to 13 scenarios; adjusted class-specific steering yaw response and AI loop parameter wrapping.
- Added Neon/Vercel setup and implementation/release-gate documentation.

> This version is a development prototype, not a release. The Vite build and live Neon migrations have not yet passed in this environment because npm dependency installation timed out and no Neon credentials were provided.
