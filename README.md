# Vehicle Racing 1

Vehicle Racing 1 is a browser-based 3D racing game project built from the supplied PRD. The source currently contains a playable local prototype plus a Neon/PostgreSQL backend foundation. It is **not yet a production or multiplayer release**; see [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) for the phase gates and verified limitations.

## Stack

- React + Vite + TypeScript
- Three.js rendering and Rapier 3D rigid-body prototype
- Neon PostgreSQL + Prisma ORM
- Vercel Functions for server-only Guest, garage, race-result, and health APIs
- Neon pooled connections for API traffic; direct connections for Prisma migrations

## Local development

Requirements: Node.js 22.12+ and npm (see `.nvmrc`). Package versions are pinned; after the first successful install, commit `package-lock.json` and use `npm ci` in future environments.

```bash
cp .env.example .env
# Set DATABASE_URL and DATABASE_URL_UNPOOLED from Neon Console → Connect.
npm install
npm run db:validate
npm run db:migrate
npm run db:seed
npm run dev
```

Vite serves the browser application only. For local API integration, link the Vercel project and run `vercel dev` after pulling the Development variables:

```bash
vercel link
vercel env pull .env.local
vercel dev
```

## Neon + Vercel database

Connect Neon to the Vercel project using the Neon integration. Configure separate Neon branches for Production, Development, and Preview deployments. The integration normally provides:

- `DATABASE_URL`: pooled connection; keep this for Vercel API Functions.
- `DATABASE_URL_UNPOOLED`: direct connection; use this for Prisma migration and seed operations.

Never prefix these secrets with `VITE_`, never expose them to browser code, and never commit `.env` files. Detailed setup, branch isolation, migration behavior, and API routes are documented in [`docs/NEON_VERCEL_SETUP.md`](docs/NEON_VERCEL_SETUP.md).

The Vercel build command applies committed Prisma migrations, runs the idempotent vehicle/skin catalogue seed, and then builds the frontend. This keeps each Neon environment ready before its API becomes available.

## Controls

- Keyboard: W/↑ accelerate, S/↓ brake, A/← and D/→ steer, Space handbrake, Shift nitro, C camera, Esc pause.
- Gamepad: left stick steer, RT accelerate, LT brake, B handbrake, X nitro, Y camera, Start pause.
- Touch: virtual steer, gas, brake, handbrake, camera, and nitro controls. Landscape is the intended mobile orientation.

Gamepad remapping and touch-layout customization are not complete yet. Equipped cosmetic skin selection is saved to the Guest profile in Neon and restores on return.

## Verification

```bash
npm test
npm run db:validate
npm run typecheck
npm run build
```

Tests use Node's built-in runner for pure game rules. Type-check and production bundling require the dependencies installed. Prisma migration validation and live Neon connectivity require Neon environment variables. Browser/WebGL, device, load, and online multiplayer checks must be performed against deployed preview infrastructure.

## Included implementation

- Main menu, race setup, Garage vehicle preview plus 15-skin catalogue with equip/unlock actions, cosmetic paint selection in the 3D race scene, persisted equipped-skin preference, settings, Neon-backed race history, race HUD, pause, and results.
- Three vehicle-category prototypes and four procedural greybox routes.
- Fixed-step Rapier movement, basic AI waypoint drivers, checkpoint/lap progression, off-track recovery, collision damage, nitro, weather seed, dynamic day/night, and chase/hood camera.
- Thirteen core tests for vehicle rules, class-specific steering, 15-skin appearance mapping, durability, nitro, checkpoint flow, weather/time, maps, XP leveling, and race-summary validation.
- Neon-backed Guest profile, settings and equipped-skin preference, server-seeded 15-skin catalogue rendered in Garage, atomic garage unlock API with RC ledger, selected-skin ownership/category validation on race submissions, pending race-summary/history API, database health API, and SQL-level integrity checks for balances, catalogue pricing, and pending rewards.

## Explicit limitations

The vehicle controllers are still rigid-body prototypes, not production wheel/suspension simulations. Vehicle and map art remains procedural placeholder geometry rather than final GLB assets. The race-result API performs input bounds checks and idempotent persistence but is explicitly **not authoritative simulation**; accepted client-reported summaries are not eligible for leaderboards. Full AI tactics, Time Trial ghost/splits, final audio, remapping, map-specific surface segments, Redis-backed WebSocket rooms, reconnect/host migration, multiplayer load tests, cross-browser/device QA, and release operations remain outstanding.
