# wise-cloud Architecture

## Overview

`wise-cloud` is a Next.js/React browser game currently branded as
`Friday Release Simulator`. The first screen is the playable game, not a
marketing page: the root page renders `GameScreen`, where the player acts as an
on-call engineer, swipes incident cards, balances four tension scales, and tries
to survive from Friday evening to Monday morning.

The main product runtime is local-first. Game state, decisions, postmortem
inputs, sound preference, and best scores live in React state and browser
`localStorage`; the committed DynamoDB/API scaffold is retained for the template
service-catalog demo and health checks, not for the game loop.

## Scope

In scope:

- Next.js App Router frontend for the Friday release simulator.
- Client-side game loop, swipe/keyboard controls, timer, incident ticker, blind
  mode, sound/vibration feedback, victory/game-over screens, postmortem, and
  share text.
- Static card/chapter/game-rule data under `lib/`.
- Deterministic deck construction with solvability and anti-monotone checks.
- Root layout, metadata, PWA manifest, health endpoint, and Codex/browser bridge
  infrastructure.
- DynamoDB-compatible service-catalog demo API and migration scaffold retained
  from the fullstack template.
- Docker and Docker Compose development/production paths on port `8080`.

Out of scope:

- User accounts, leaderboards, hosted multiplayer, or server-side game
  persistence.
- LLM calls, external content generation, or runtime recommendations.
- Adding a second persistence layer beyond the existing DynamoDB-compatible
  Document API plumbing.
- Treating untracked runtime logs or local archives as product state.

## Quality Goals

- Keep the playable experience immediate and mobile-safe: first card appears
  from the root page, controls work by swipe, buttons, and arrow keys.
- Preserve deterministic replay boundaries: the same seed should produce the
  same card order, while ticker randomness must not perturb the deck.
- Keep the game winnable but not trivial through deck solvability checks,
  chapter gating, timer pressure, and danger zones.
- Keep the app deployable to a single Next.js container on port `8080`.
- Preserve the protected bridge, health, toast, and DynamoDB infrastructure
  required by the local development harness.

## System Context

Users open the Next.js app through the local or remote HTTPS proxy and interact
with the game entirely in the browser. The root layout provides metadata,
navigation chrome, `BridgeProvider`, and the global `Toaster`. `GameScreen`
loads card data from `lib/cards.json`, derives chapters and scoring through
`lib/`, and persists only local user-facing artifacts to `localStorage`.

For development and template CRUD paths, the app can talk to DynamoDB Local or a
Yandex Cloud Document API-compatible endpoint through `lib/db.ts`,
`lib/models.ts`, and `app/api/services/route.ts`. `app/api/health/route.ts`
reports app and database availability.

## Core Structure

| Path                                                                                                                                      | Responsibility                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `app/page.tsx`                                                                                                                            | Thin server page that renders the playable game.                                                           |
| `app/layout.tsx`                                                                                                                          | Root metadata, app shell, protected `BridgeProvider`, and `Toaster`.                                       |
| `components/game-screen.tsx`                                                                                                              | Main client-side state machine for start, game, game-over, victory, and postmortem screens.                |
| `components/event-card.tsx`                                                                                                               | Swipe, mouse, button, keyboard, and reduced-motion card controls.                                          |
| `components/scales-bar.tsx`                                                                                                               | Four tension scales, preview hints, warning display, and blind-mode masking.                               |
| `components/timer-bar.tsx`, `components/ticker.tsx`, `components/time-indicator.tsx`                                                      | Daily timer pressure, incident-chat ambience, and game-time display.                                       |
| `components/postmortem-screen.tsx`                                                                                                        | Local incident-style recap derived from the decision log.                                                  |
| `lib/cards.json`                                                                                                                          | Static incident card deck and option effects.                                                              |
| `lib/data.ts`, `lib/chapters.ts`, `lib/deck.ts`, `lib/score.ts`, `lib/audio.ts`                                                           | Game constants, chapter gating, deterministic deck construction, scoring, and Web Audio/vibration helpers. |
| `lib/bridge/`, `components/bridge-provider.tsx`, `components/inspector-overlay.tsx`                                                       | Browser bridge, route/error/console/inspector messaging, and overlay support.                              |
| `app/api/health/route.ts`                                                                                                                 | Local liveness and database availability endpoint.                                                         |
| `app/api/services/route.ts`, `components/service-catalog.tsx`, `lib/schema.ts`, `lib/models.ts`, `lib/mock-data.ts`, `scripts/migrate.ts` | Retained DynamoDB service-catalog demo scaffold.                                                           |
| `.vibecraft/docs/features.md`, `.vibecraft/docs/backlog.yaml`                                                                             | Feature/backlog source for the game implementation history.                                                |
| `Dockerfile`, `Dockerfile.dev`, `docker-compose.yml`, `.env.docker`                                                                       | Container and local DynamoDB development paths.                                                            |

## Runtime Flows

### Browser Game Loop

1. `app/page.tsx` renders `GameScreen`.
1. The start screen chooses freeplay, daily challenge, demo, or blind mode
   according to current UI state and local best-score gating.
1. `createDeck(seed)` builds a deterministic run from `lib/cards.json`, forcing
   tutorial cards first, filtering by chapter, checking for a safe path, and
   rejecting monotone one-button runs.
1. Each card is shown through `EventCard`; swipe, buttons, or arrow keys choose
   the left or right option.
1. `GameScreen` applies option effects to `risk`, `cost`, `noise`, and
   `burnout`, advances elapsed game time, appends a `CardLogEntry`, and updates
   warning/timer/chapter state.
1. Any scale at `0` or `100` produces a scale-specific game-over ending.
   Reaching Monday 10:00 produces victory.
1. End-of-run state feeds `PostmortemScreen`, share text, best score, and local
   decision-log persistence.

### Daily Timer And Blind Mode

Daily challenge enables `TimerBar`; chapter-specific limits shrink from Friday
to Monday. Timeout auto-swipes a random direction, counts timeout statistics,
and triggers warning feedback. Blind mode hides scale values and preview hints,
keeps only coarse feedback text and warnings during play, and reveals the full
trajectory in the postmortem.

### Template CRUD And Health

`app/api/health/route.ts` calls `isDatabaseAvailable()` and returns local health,
mode, and timestamp. `app/api/services/route.ts` uses DynamoDB-backed models
when the database is available and falls back to `mockServices` for reads when it
is not. Writes return `503` when the database is unavailable.

### Development And Deployment

Local fullstack development uses `docker compose up -d` on port `8080` with
DynamoDB Local on `8000`. The app container runs migration and `next dev -p 8080`. Production build uses the multi-stage `Dockerfile`, `npm run build`, and
`npx next start -p 8080`. Static export is available through
`npm run build:static` with `OUTPUT_MODE=export`.

## Source of Truth

- Product/game behavior: `components/game-screen.tsx`, `lib/deck.ts`,
  `lib/cards.json`, `lib/data.ts`, `lib/chapters.ts`, and `lib/score.ts`.
- User-facing feature intent and acceptance criteria:
  `.vibecraft/docs/features.md` and `.vibecraft/docs/backlog.yaml`.
- Root app shell and metadata: `app/layout.tsx` and `public/manifest.json`.
- Protected harness integration: `components/bridge-provider.tsx` and
  `lib/bridge/`.
- Health and retained service-catalog API behavior:
  `app/api/health/route.ts`, `app/api/services/route.ts`, `lib/db.ts`,
  `lib/schema.ts`, and `lib/models.ts`.
- Runtime/dependency contract: `package.json`, `next.config.ts`, `Dockerfile`,
  `Dockerfile.dev`, `docker-compose.yml`, and `.env.docker`.

## Cross-cutting Concepts

- Local-first game state: the game does not require the API path to play, and
  browser `localStorage` is the only committed persistence for run results.
- Deterministic randomness: seeded deck construction and a separate ticker RNG
  protect replayability.
- Reachability checks: `buildSolvableRun()` rejects decks without a safe path
  and rejects trivial always-left or always-right runs.
- Chapter gating: card tags and elapsed time control which cards are eligible
  while allowing adjacent chapter transitions.
- Protected app harness: health, bridge, inspector, and toast infrastructure are
  part of the local execution contract and should not be removed as cleanup.
- Template residue: DynamoDB service-catalog resources still exist but are not
  the product's primary feature.

## Deployment/Operations

- Host checks are defined in `package.json`: `npm run lint`,
  `npm run typecheck`, `npm run check`, `npm run build`, and
  `npm run check:backlog`.
- Docker development uses `docker compose up -d`; project instructions require
  port `8080` and reserve Docker exec for DB migrations only.
- DynamoDB Local is configured by `.env.docker`; production can point the same
  AWS SDK-compatible client at Yandex Cloud Document API-style endpoints.
- `Dockerfile` exposes `8080` and health-checks `/api/health`.
- `next.config.ts` supports normal server output and optional static export via
  `OUTPUT_MODE=export`.

## Known Risks/Gaps

- `app/api/services/route.ts` still uses manual body validation rather than a
  shared `zod` schema, despite `zod` being available in dependencies and project
  rules.
- The service-catalog API/schema/demo code is retained from the template while
  the visible product is a static/local game, so future edits can accidentally
  conflate demo persistence with game persistence.
- There is no committed automated test suite for deck reachability, seeded
  replay stability, timer behavior, or postmortem calculations; validation is
  currently through package scripts and runtime smoke expectations.
- The game stores scores and logs only in browser `localStorage`; clearing the
  browser resets progress and blind-mode unlock state.

## ADR Links

No dedicated ADR files were found. Current product decisions are captured in
`.vibecraft/docs/features.md`, `.vibecraft/docs/backlog.yaml`, `AGENTS.md`, and
the implementation files listed above.

## Freshness

Last refreshed: 2026-07-14

Refresh reason: Daily architecture maintenance. The repository is an active
software project without an existing `docs/architecture.md`; this document was
created from current repository evidence.

Evidence used:

- `AGENTS.md`
- `package.json`
- `app/page.tsx`
- `app/layout.tsx`
- `app/api/health/route.ts`
- `app/api/services/route.ts`
- `components/game-screen.tsx`
- `components/event-card.tsx`
- `components/scales-bar.tsx`
- `components/postmortem-screen.tsx`
- `components/bridge-provider.tsx`
- `lib/cards.json`
- `lib/data.ts`
- `lib/chapters.ts`
- `lib/deck.ts`
- `lib/score.ts`
- `lib/db.ts`
- `lib/schema.ts`
- `lib/models.ts`
- `scripts/migrate.ts`
- `scripts/check-backlog.ts`
- `.vibecraft/docs/features.md`
- `.vibecraft/docs/backlog.yaml`
- `next.config.ts`
- `Dockerfile`
- `Dockerfile.dev`
- `docker-compose.yml`
- `.env.docker`
