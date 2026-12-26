# Vehicle Racing 1 — Implementation & Release Gate Status

**Project version:** 0.2.0  
**Source baseline:** PRD v1.0, 25 December 2026  
**Status:** Improved prototype and Neon backend foundation; **not release-ready**.

This document separates source work from verified outcomes. A phase is not marked passed just because source files exist. Production build, database execution, and runtime tests are reported only when actually run.

## Current decisions and architecture

- Neon PostgreSQL is the persistent database for Development, Preview, and Production.
- `DATABASE_URL` is the pooled endpoint used by Vercel Functions; `DATABASE_URL_UNPOOLED` is the direct endpoint used by Prisma migrations and seed operations.
- Prisma ORM 6.19.3 with `@prisma/adapter-neon` is used in server-only code.
- Vercel serves the Vite application and runs API Functions from `api/`. The build pipeline applies Prisma migrations, runs the idempotent catalogue seed, then builds the client.
- Race summaries reported by the browser are stored as `PENDING`; the selected skin must exist in the server catalogue, match the vehicle class, and be owned by the Guest player. They do not award XP/RC and are not leaderboard-eligible until a server-authoritative simulation exists.
- Neon is not used as a 30 Hz room pub/sub service. Multiplayer still requires a Redis-compatible or managed realtime coordination service and a verified WebSocket architecture.

## Phase gates

| Phase | Implemented in source | Gate status | Remaining work |
|---|---|---|---|
| 1 — Technical Foundation | React/Vite/TypeScript shell, Three.js renderer, Rapier fixed-step prototype, Vercel configuration, asset loading baseline | **BLOCKED — production build not verified** | Install dependencies, generate a committed lockfile, pass full app/API type-check, Prisma validation and Vite production build; run the app in a browser. |
| 2 — Vehicle Prototype | Three starter class configurations, separate base handling parameters, keyboard/touch/gamepad input, collision damage, nitro and durability rules | **PARTIAL** | Replace simplified rigid-body prototype with category-specific wheel/contact/suspension simulation; calibrate mass distribution and grip; playtest all vehicles. |
| 3 — Map Prototype | Four procedural greybox tracks, checkpoint/lap/finish flow, surface metadata and respawn baseline | **PARTIAL** | Build production track meshes/collision geometry, validate checkpoints and recovery on each track, test track-cut and finish edge cases. |
| 4 — Environment System | Seeded weather logic, grip mapping, time-of-day phases, shared snapshot fields | **PARTIAL** | Server-generate and synchronize seed/transitions, implement surface drying and map-specific contact surfaces, test fairness and visual transitions. |
| 5 — Single Player | Race setup, Circuit/Time Trial, basic waypoint opponents, HUD, pause/resume/restart, results | **PARTIAL** | Full AI racing/overtaking/avoidance, ghost and split times, complete input remapping, audio, minimap, balance and end-to-end browser QA. |
| 6 — Multiplayer Prototype | No functioning room service | **BLOCKED** | Choose and configure shared state/pub-sub provider; implement reconnectable WebSocket room gateway, matchmaking/lobby, authoritative race simulation, host migration and 2/4/8-player load tests. |
| 7 — Progression & Economy | Neon Prisma schema/migration source with database integrity checks, Guest cookie/profile/settings, 3 vehicle classes + 15-skin seed, Garage catalogue/ownership/equip/unlock UI, cosmetic skin tinting in the 3D race scene, Neon-persisted equipped-skin preference, atomic garage unlock API, RC ledger, race skin-ownership validation, pending race-summary storage and latest-race history API | **PARTIAL / NOT LIVE-VERIFIED** | Apply migration and seed on Neon, test transactional unlocks, implement server-authoritative rewards, verified personal bests, challenges, achievements, leaderboard and rating. Current client-submitted race reports award zero XP/RC by design. |
| 8 — Content & Optimization | Four greybox environments and procedural vehicle placeholders; graphics presets/basic cleanup | **PARTIAL** | Produce licensed final GLB assets, 15 visual skins, audio, LOD/KTX2/Draco pipeline, memory/performance profiling and mobile thermal tests. |
| 9 — Release Readiness | README, environment template, Neon setup guide, API health check and release gate documentation | **BLOCKED** | Complete all phase gates, deploy staging/production, test backup/restore, security, browser/device matrix, monitoring and full acceptance criteria. |

## Verification run in the current container

Environment: Node.js 22.16.0, npm 10.9.2. No project `node_modules` or package lock could be generated because the npm registry request timed out. The package engine requires Node.js `>=22.12.0`.

| Check | Result | Notes |
|---|---|---|
| `npm test` | **PASS — 13/13** | Includes client-reported reward/leaderboard lockout tests. |
| Strict core TypeScript check | **PASS** | `tsc --strict --noUnusedLocals --noUnusedParameters --noEmit ... src/core/*.ts`. |
| TypeScript/TSX syntax transpilation | **PASS — 20 files** | Compiler API transpile check, zero syntax diagnostics. This is not full type-checking. |
| Local relative-import scan | **PASS** | No unresolved relative source imports. |
| JSON configuration parsing | **PASS** | package, Vercel, and all TypeScript config files (6 JSON files total). |
| Static Prisma/SQL column parity | **PASS — 13/13 models** | All 13 Prisma models match 13 SQL migration tables and scalar columns. This is a static comparison, not a Prisma CLI or PostgreSQL execution. |
| Full `npm run typecheck` | **BLOCKED** | React/Three/Rapier/Prisma/Vercel/node type packages are absent; diagnostics are dominated by unresolved packages/types. One unused core helper was removed after checking `noUnusedLocals`; frontend/API type-check still requires the missing packages. |
| `npm install` | **BLOCKED** | npm registry request timed out; no installed dependencies or lockfile. |
| Prisma schema validation | **NOT RUN** | Prisma CLI unavailable until dependencies install. |
| Neon migration / seed / live query | **NOT RUN** | No Neon connection strings or connected project are available in this workspace. |
| Vite production build | **NOT RUN** | Blocked by dependency installation/full typecheck. |
| Browser/WebGL/Rapier/device tests | **NOT RUN** | Requires installed dependencies and browser runtime. |
| Vercel deployment / Redis / multiplayer load | **NOT RUN** | Requires linked project, Neon branch, realtime provider and deployment access. |

### Passing unit-test coverage

1. Starter vehicle configs and wheel counts.
2. Zero durability still permits severely degraded movement.
3. Nitro consumption and recharge.
4. Ordered checkpoint/lap progression.
5. Deterministic weather, grip and time phases.
6. PRD draft reward calculation.
7. Four distinct map identities/surfaces.
8. XP level threshold progression.
9. Race-summary input bounds.
10. Client-reported race summaries cannot mint XP/RC or leaderboard entries.
11. Server-authoritative validation is required before the PRD reward calculation is enabled.
12. Motor, Mobil and Bajaj have distinct speed-sensitive steering yaw rates; handbrake widens the yaw response.
13. All 15 skin looks map to the right vehicle class and keep base physics identity unchanged.

## Neon setup and database notes

See [`NEON_VERCEL_SETUP.md`](./NEON_VERCEL_SETUP.md). The project expects the Neon Vercel integration to provide pooled and direct connection strings. Do not commit real credentials or expose them through `VITE_` variables. Preview should use a separate Neon branch from Production.

The initial migration SQL is authored in `prisma/migrations/20261225000000_init/migration.sql`, including SQL-level checks for non-negative progression balances, valid vehicle wheel counts, tier/price ranges, bounded race summaries, and zero rewards while a result is pending. `prisma/seed.mjs` idempotently seeds the 3 vehicle classes and 15 cosmetic skin catalogue entries. Neither has been executed against a real Neon database in this session. Treat the migration as unverified until `prisma validate`, `prisma migrate deploy`, and a live health/profile/garage round trip pass.

## Critical integrity and known limitations

- Browser race telemetry is untrusted. The API currently records a bounds-checked summary with `PENDING` status, zero reward, and no leaderboard eligibility. This is deliberate; do not change it to award client-calculated rewards.
- Competitive rewards require server-authoritative simulation or a replay/telemetry verifier that validates movement, checkpoints, lap timing, and race phase.
- Garage catalogue and unlock controls are connected to the Neon API. Garage purchase uses a conditional balance debit and a unique RC ledger idempotency key, but it still needs live Neon concurrency tests. Skin unlocks above the free starter tier remain inaccessible until the server-authoritative reward flow is implemented and credits can be earned legitimately.
- Multiplayer cannot be considered implemented; there is no Redis-backed room state, pub/sub, WebSocket room gateway, reconnect, host migration or load test.
- Vehicle physics is a simplified rigid-body prototype, not the full motorcycle/car/bajaj wheel and suspension system in the PRD.
- Final 3D models, vehicle skins, production track art, LOD/compression, final audio and full mobile/browser QA are not included.

## Next release gates

1. Install packages and create the npm lockfile; pass full typecheck, `prisma validate`, and Vite build.
2. Connect a Neon Development branch; apply migrations and seed; pass Guest, settings, garage purchase/idempotency and history integration tests.
3. Run browser/WebGL/Rapier tests and fix every runtime blocker.
4. Complete the physics, map and AI acceptance criteria for a fully playable single-player release.
5. Implement server-authoritative replay/simulation before awarding progression or accepting leaderboard records.
6. Implement and load-test the shared-state WebSocket room service for 2, 4 and 8 players.
7. Complete content, performance, security, restore and release gates.

**No release phase is certified as passed yet.**
