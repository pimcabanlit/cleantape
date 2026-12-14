# Setup

How CleanTape's accounts, keys, hosting and AI tools are set up, and how to set them up again. Key
names only, never values. Status as of Dec 8, 2026.

## Status

| Item | Status |
|---|---|
| Private GitHub repo `pimcabanlit/cleantape` | Created Dec 6 (make it public before submitting) |
| Repo configuration (this commit) | Done Dec 6 |
| Superteam Earn profile (@demidemi7) | Done Dec 6 (Long Tail has no separate registration: you enter by submitting to a track listing) |
| Coingecko Analyst key | Done Dec 6: received, in Pim's local `.env`, first call (SOL price on the pro endpoint) works |
| Builders Telegram group | Joined Dec 6 |
| Demo Solana wallet with real SPL holdings | To do |
| Solana RPC provider (free tier) | To decide in planning |
| Vercel Hobby project | Created Dec 8: `cleantape` in "pim's projects" (Hobby), linked to this repo, Vite preset. Its first deploy, from `main` before the app existed, failed on purpose, so the private docs were never served. `vercel.json` sets the build from PR 10 on. Environment variables (Dec 8, both marked Sensitive): `DATABASE_URL` for Preview (Neon's `preview` branch) and for Production (Neon's `production` branch). `COINGECKO_API_KEY` (Production and Preview) and `CRON_SECRET` (Production only, a 64-character random hex value made in PowerShell and never shown) were set by Pim on Dec 9, then production was redeployed (Deployments > the latest production deploy > Redeploy, which asks for Pim's authenticator code), because a cron secret is read at build. Checked the same evening: a live token check on JUP answered in 4.8 s with every input read live, and the tape job, run once from Settings > Cron Jobs > Run, checked 19 of 19 trending tokens in 17 s. Vercel now marks Cron Jobs "Legacy" in favour of Schedules; the two crons still run (follow-up in the build plan). On Dec 14 Pim set `CAP_CHECKS_PER_DAY` to 1000 for Production (a plain variable) and redeployed, ahead of the launch post, and the project's Analytics tab showed Web Analytics waiting for `@vercel/analytics`, which the app loads from PR 62 on. Production is https://cleantape.vercel.app, public, serving the skeleton since PR 12's merge (only the app is served, never the docs); previews need a Vercel sign-in |
| Neon Free project | Created Dec 8: `cleantape` (Free, AWS us-east-1, next to Vercel's default `iad1` function region), database `neondb`, two branches: `production` (the default) and `preview`, which never expires. Vercel connects with each branch's pooled connection string. The first migration was applied to `preview` by PR 12's preview build ("migrations applied in 2306 ms") and to `production` by its build from `main` (98 ms); `/api/health` answers `database ok` on both. Waking a suspended compute adds about 0.8 s to the first request (build plan, spike 7) |
| Local Claude Code MCP servers | Done Dec 6: all five connected, `coingecko` and `vercel` signed in |
| Vercel account (Hobby) | Signed in Dec 6 through the `vercel` MCP server |
| Claude.ai custom connectors for cloud threads | CoinGecko connector added Dec 6 (OAuth sign-in, key entered on CoinGecko's page); the others are optional, below |

## One-time steps, in order

Pim does these, one at a time (`CLAUDE.md`, Working with Pim).

1. Join the hackathon on Superteam Earn: https://superteam.fun/earn/hackathon/long-tail
2. Claim the Analyst key with the access form: https://tally.so/r/4arjxO. It arrives by email.
3. Put the key in a local `.env` (copy `env.example`). Never paste it into chat.
4. Locally, in this folder, start Claude Code and approve the project MCP servers when asked, then run
   `/mcp` and authenticate `coingecko` (a browser tab asks for the key) and `vercel` (OAuth).
5. Optional, for cloud threads: add claude.ai custom connectors (Settings > Connectors > Add custom
   connector) for `https://mcp.pro-api.coingecko.com/mcp`, `https://docs.coingecko.com/mcp`,
   `https://mcp.solana.com/mcp` and `https://mcp.vercel.com`. Cloud threads don't load `.mcp.json`.
6. Optional, locally: the Coingecko CLI, `npm install -g @coingecko/cg`, then `cg auth` (interactive)
   and `cg status`.
7. Optional, locally: Vercel's agent plugin, `npx plugins add vercel/vercel-plugin`.
8. Vercel: import `pimcabanlit/cleantape` as a new project (Vite preset; `vercel.json` sets the rest),
   giving Vercel's GitHub app access to this repo only.
9. Neon: create a Free project in AWS us-east-1, then a second branch, `preview`, from `production`,
   with no expiry. From each branch's Connect dialog, copy the pooled connection string.
10. In Vercel, Settings > Environment Variables, add `DATABASE_URL` twice, both Sensitive: the
   `preview` branch's string for Preview (all branches) and the `production` branch's for Production.
   The next build applies the migrations (`vercel-build` runs `db:migrate`), and `/api/health` then
   answers `database ok`.

## What's in the repo

| File | What it does |
|---|---|
| `CLAUDE.md` | Project instructions: dates, decisions so far, guardrails, Coingecko and Solana rules, tools, how Pim works |
| `REVIEW.md` | What the AI reviewer reports as Important, and the risk tiers |
| `.github/pull_request_template.md` | Every PR's summary, evidence, tier and revert plan |
| `.github/workflows/checks.yml` | gitleaks secret scan on every push and PR; the hook self-test; `npm run check` once `package.json` exists |
| `.claude/settings.json` | Permissions (deny reading `.env`, keypairs and key headers; ask before production deploys and env changes) and the secret-blocking hook |
| `.claude/hooks/block-secrets.mjs` | Refuses a Write or Edit that contains a Coingecko key or a Solana secret key; `--self-test` checks it |
| `.mcp.json` | `coingecko`, `coingecko-docs`, `solana-mcp`, `vercel`, `mui-mcp` (URLs only, no keys) |
| `.claude/skills/coingecko/` | Coingecko's Agent Skill, vendored (its `README.md` names the commit) |
| `.claude/skills/solana-dev/` | The Solana Foundation's dev skill, vendored |
| `.claude/skills/ui-ux-pro-max/` | The design search skill, copied from Overnight |
| `docs/kit-notes.md` | The Builder Kit facts that affect code |
| `env.example` | `COINGECKO_API_KEY`, `SOLANA_RPC_URL` (unused), `DATABASE_URL`, `CRON_SECRET`, empty |
| `package.json`, `vite.config.ts`, `tsconfig.json` | The app: Vite, React 19, MUI 9, React Router 7; Vitest for tests; Node 24 |
| `src/`, `shared/` | The pages, the theme from `look-and-feel.md` and the input rules shared with the routes |
| `api/index.ts`, `server/` | The one Vercel Function and everything it runs; the browser never reaches anything else |
| `server/db/schema.ts`, `db/migrations/`, `drizzle.config.ts`, `scripts/db-migrate.ts` | The tables, their migrations (generated by drizzle-kit, applied in the build) |
| `vercel.json` | The build command (migrate, then build), the ignore command (no build for a commit that changes only `docs/`, `test/` or Markdown), the function's 300 seconds, the rewrites and the security headers |

## Verified on Dec 6

- The Coingecko, Docs, Solana and Vercel MCP URLs match each provider's docs.
- The two vendored skills were read before committing: instructions and Markdown only, no scripts.
- `node .claude/hooks/block-secrets.mjs --self-test` passes (6 cases), and the hook blocks a fake
  `CG-` key with exit code 2.

## Free-plan limits to plan around

- Vercel Hobby: 1M function invocations, 4 active CPU-hours, 100 GB transfer a month, 100 deployments
  a day; over a limit the feature pauses (often for 30 days) instead of billing. Personal,
  non-commercial use. https://vercel.com/docs/plans/hobby
- Neon Free: 100 compute-hours a month per project, 1 GB storage, scales to zero after 5 minutes idle;
  over a limit the compute is suspended until next month. https://neon.com/docs/introduction/free-tier
- Coingecko Analyst (hackathon): 500 calls a minute, 500k calls a month, until 31 Dec.
