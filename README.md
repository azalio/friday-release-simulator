# Friday Release Simulator

A browser game about surviving a Friday production release while you are on call.

Make decisions with incomplete information, balance Production, Money, Customers, and Team, and try to reach Monday without pushing any scale over the edge.

**Play it:** [game.azalio.net](https://game.azalio.net)

## Game modes

- **Free Play** — a random incident sequence without a decision timer.
- **Daily Challenge** — the same seeded run for everyone, with shrinking decision timers.
- **90-Second Demo** — a short fixed-seed run that demonstrates the full game loop.
- **Blind On-call** — an unlockable mode that hides the scales and forces you to rely on feedback alone.

Every completed run produces a local postmortem with an incident ID, root cause, best and riskiest decisions, action items, and timing statistics. The game supports buttons, keyboard controls, and touch gestures. No account or backend is required for gameplay.

## Tech stack

- Next.js and React
- TypeScript
- Tailwind CSS and shadcn/ui
- OpenNext for Cloudflare Workers
- Playwright for browser tests
- Optional DynamoDB-compatible persistence plumbing

## Run locally

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To run the project with Docker and DynamoDB Local:

```bash
cp .env.docker.example .env.docker
docker compose up -d
```

Open [http://localhost:8080](http://localhost:8080).

## Checks

```bash
npm run check
npm run build
npm run test:e2e
```

## Cloudflare deployment

The deployed game uses OpenNext and Cloudflare Workers:

```bash
npm run deploy
```

Review `wrangler.jsonc` before deploying your own fork because it contains the production worker and custom-domain configuration.
