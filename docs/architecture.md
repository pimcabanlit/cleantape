# Architecture

How CleanTape is built: how a token check, a day's tape and a wallet check flow, the parts and where
they run, the one CoinGecko module, the cache, the caps, privacy, the controls, deployment and the call
budget. The tables, settings and limits named here are defined in [data-dictionary.md](data-dictionary.md);
the formulas in [methodology.md](methodology.md); why CleanTape exists in [concept.md](concept.md); the
order of work in [build-plan.md](build-plan.md).

**Status (Dec 6):** v1, a design written before any code (build plan, Phase 1, task 1). Platform limits
were read on Dec 6 from Vercel's [limits page](https://vercel.com/docs/limits) (Hobby functions run for
at most 300 seconds; cron jobs run once a day on Hobby) and Neon's [plans page](https://neon.com/docs/introduction/plans)
(Free: 100 CU-hours a project a month, 1 GB of storage, 10 branches, suspends after 5 idle minutes and
can't be kept awake, compute suspended until the next month when the hours run out). Spikes 7, 8, 10
and 11 can change this page; when they do, the change lands here in the same PR as the spike's answer.

## In one paragraph

The site is a static Vite and React app on Vercel; everything that touches CoinGecko runs in Vercel
Functions under `/api`, through **one CoinGecko module** that holds the key, the one SDK client, a
Postgres cache with a time per endpoint, and the caps. A **token check** reads the cache first; what is
missing is fetched (about 8 to 12 calls), and the **checks**, plain functions with no I/O, turn the
responses into the two answers with their evidence and confidence. The result is stored with the time it
was made and the methodology's version, so the same token checked again within `CHECK_FRESH_MINUTES`
costs nothing. Once a day a **cron job** checks the trending Solana pools and stores **Today's tape**; the
front page reads only the database. The **wallet check** reads a wallet's holdings through the same
module and runs the token check on each, up to a cap. When the hackathon key stops on Dec 31, or any cap
is reached, every page still reads what was stored, with its date.

## Diagram

```mermaid
flowchart LR
  subgraph Browser
    UI["Vite + React + MUI 9<br/>(static, no key)"]
  end
  subgraph Vercel["Vercel (Hobby)"]
    API_CHECK["/api/check/:mint<br/>activity · exit"]
    API_TAPE["/api/tape/:date"]
    API_WALLET["POST /api/wallet"]
    API_CARD["/api/card/...<br/>(share images)"]
    CRON["/api/cron/tape<br/>(once a day)"]
    CHECKS["checks<br/>(pure functions)"]
    CG["CoinGecko module<br/>server/coingecko.ts"]
  end
  subgraph Neon["Neon Free (Postgres)"]
    CACHE[("cg_cache, cg_usage")]
    STORE[("checks, tape_days,<br/>tape_entries, usage_counters")]
  end
  COINGECKO["CoinGecko API<br/>pro-api.coingecko.com"]
  UI --> API_CHECK & API_TAPE & API_WALLET & API_CARD
  API_CHECK & API_WALLET & CRON --> CHECKS
  CHECKS --> CG
  CG <--> CACHE
  CG --> COINGECKO
  API_CHECK & API_TAPE & API_CARD & CRON --> STORE
```

## How a token check flows

1. The page calls `GET /api/check/:mint/activity` and `GET /api/check/:mint/exit` at the same time, so
   each answer fills in when it is ready instead of one spinner for both.
2. The route checks the mint's shape (Validation rules), then looks for a stored check of that mint made
   within `CHECK_FRESH_MINUTES` with the current `METHODOLOGY_VERSION`. If there is one, it is returned
   with its time, and nothing else runs.
3. Otherwise the route asks the per-visitor and site-wide caps for one uncached answer (claimed before any
   call, given back if the token isn't found or its pools can't be read). The page asks for both answers at
   once, so each answer claims one of twice the daily caps. Past a cap, it returns the latest stored check of that
   mint, if any, with the cap's plain message (data dictionary, Caps).
4. The module fetches what the answer needs, each response from the cache if it is younger than its
   endpoint's cache time: token info and token pools first (they pick the main pool), then the pool data,
   the trade sample and top traders for activity, or top holders, every pool's data, liquidity events
   and the holders chart for exit. Calls for one answer run a few at a time (`CG_CONCURRENCY`).
5. The checks compute the signals, the label, the confidence and the evidence list (methodology.md),
   and the route stores the answer in `checks` with the inputs' cache keys and fetch times.
6. The page shows each answer with its window, its confidence, the evidence links and the time it was
   made. "Data by CoinGecko API" and "not financial advice" are on the page and in every response that
   becomes a card.

A cold check of a busy token was about 7 seconds for its 4 trade pages alone on Dec 6, so the activity
route has `ROUTE_BUDGET_MS` to finish; past it, it stores and returns what it has with confidence lowered
(each input not back is named, "the trade sample wasn't back within the time a check may take"), never a
timeout page. Such an answer is `partial` and is checked again on the next visit; its slow call goes on
and fills the cache for that visit (`server/checks/gather.ts`, `withDeadline`).

The route is `server/routes/check.ts` (Dec 9). It answers `200` with the answer (`shared/check.ts`,
`CheckView`: the label, lines, confidence, gaps, signals, evidence, coverage (without the cache keys, which stay stored), context, its time and
whether it is fresh), or with the latest stored answer and a `notice` when refused; without a stored
answer, `400` for a bad mint, `404` for a token not found, `429` at a cap or the per-minute budget, and
`503` when paused or CoinGecko can't be reached, each as `{ error, message }`.

## How Today's tape flows

1. Vercel Cron calls `/api/cron/tape` once a day, at `TAPE_HOUR_UTC` (Hobby runs it within that hour),
   with `Authorization: Bearer $CRON_SECRET`; any other caller gets `401` before anything else is read.
   Each UTC hour runs once (`usage_counters` `tape:run:<hour>`), so a cron event delivered twice doesn't
   check the same tokens twice.
2. The job opens today's `tape_days` row (one per UTC date; a second call the same day resumes it rather
   than starting again), reads trending pools for Solana over 24 hours, keeps the first `TAPE_SIZE`
   distinct tokens (each pool's base, or its quote when the base is wrapped SOL, USDC or USDT; never a
   pool of two of those), and writes them as `tape_entries` in their trending order.
3. It runs the token check on each entry, `CG_CONCURRENCY` entries at a time, through the same code as a
   visitor's check (`server/store.ts`), with its own allowance of calls (`CAP_TAPE_CALLS_PER_DAY`) on top
   of the per-minute and monthly guards, and reuses an answer stored within `CHECK_FRESH_MINUTES`. It
   starts no new entry once `TAPE_BUDGET_MS` of the function's 300 seconds is spent, or after a refusal,
   and cuts calls still in flight 40 seconds later. Entries not reached stay `pending`, and a second
   scheduled run an hour later (`TAPE_RETRY_HOUR_UTC`) finishes them; what it can't finish leaves the day
   `partial` (spike 10 decides whether one run is enough). A token CoinGecko doesn't know is `skipped`.
   The job also deletes expired cache rows and old counters.
4. The page `/` reads only `tape_days` and `tape_entries` joined to `checks` (`/api/tape/latest`), ranked
   by how concentrated each token's activity is, with the date and time the tape was made. Past tapes
   stay at `/tape/:date` (`/api/tape/:date`). A visit makes no CoinGecko call. Vercel's CDN keeps the
   latest tape and today's 10 minutes (`s-maxage=600`) and a finished past day a day (`s-maxage=86400`).

## How a wallet check flows

1. The visitor pastes an address or connects a wallet read-only (`@solana/kit-plugin-wallet` with
   `@solana/react`, which only hands over the public address; spike 8). Nothing is signed, and no Solana
   RPC is called.
2. `POST /api/wallet` takes `{"address": "…"}` as JSON. The address travels in the body, never in a URL,
   so it stays out of request logs and browser history (changed from `GET /api/wallet/:address` on Dec 9,
   when it was built). The route checks the request's and the address's shape before any call or claim,
   then claims one wallet check from the visitor's cap. The sample wallet doesn't count, and a check whose
   holdings were already in the cache gives its claim back, so "Check again" finishes a check cut short
   without counting twice.
3. It reads the wallet's balances through the module (the 100 largest Solana holdings by value, each with
   its token's reserve in pools). SOL, wrapped SOL, USDC and USDT are counted but not checked; a token with
   less than `T_mainpool_depth` in pools is left out, because its price can't be trusted (spike 11).
4. It runs the token check on the `WALLET_TOKENS_MAX` largest remaining holdings, `CG_CONCURRENCY` at a
   time, from stored checks where fresh, each new answer claiming one of the site's daily checks
   (`check:all`) and stored with source `wallet`. It starts no token after `WALLET_BUDGET_MS` and cuts calls
   in flight `WALLET_IN_FLIGHT_MS` later; a token not reached is named, with why. It returns the share of
   the counted value in tokens whose activity is "mostly a few wallets" and whose exit is "thin", with each
   token's answers linked.
5. The address is not stored with the result, logged or returned. The balances response sits in the cache
   under a SHA-256 of the address for its cache time and is then deleted (Privacy, below).

## Components

| Component | Where | What it does |
| --- | --- | --- |
| The pages | `src/` (Vite, React, React Router, MUI 9) | Today's tape, a token check, the wallet check, the method and scorecard, not found. Static; data only from `/api` |
| The routes | One Vercel Function, `api/index.ts` (Node), routing by path to `server/router.ts` and `server/routes/` | Validate input, apply caps, call the checks and the store, set cache headers. One function, because Vercel makes a function of every file in `api/` and recommends one shared entry with rewrites (Vercel docs, read Dec 8); the warm instance serves every route |
| The CoinGecko module | `server/coingecko.ts` | The only code that imports the SDK or names `pro-api.coingecko.com` (a test walks the repo to prove it) |
| The checks | `server/checks/` (`activity.ts`, `exit.ts`, `confidence.ts`, `context.ts`) | Pure functions over the module's typed results; tested on recorded fixtures; formulas word for word from `methodology.md` |
| The store | `server/db/` (Drizzle schema, queries); migrations in `db/migrations/` | Postgres on Neon through its serverless driver |
| The tape job | `/api/cron/tape`, a route of the same function (`server/routes/`) | Today's tape, once a day |
| Share cards | `/api/card/token/:mint`, `/api/card/tape/:date` (`server/routes/share.ts`, drawn by `server/card.ts`) | 1200 × 630 PNGs of a check or a tape, drawn with satori and resvg from stored rows only: no CoinGecko call, no cap claimed, nothing written. The words are the page's own (`src/check/words.ts`, `src/tape/words.ts`). A card is drawn only at its one versioned URL (`?v=<made at>`): any other query is sent there with a `307`, so varying the query can't make the function draw a card again. The CDN keeps a check's card and today's tape card 15 minutes (`s-maxage=900`) and a finished past day's a day |
| Share links | `/s/token/:mint`, `/s/tape/:date`, rewritten to the same function | A small HTML page with the card's Open Graph and X tags (every value escaped), the card's URL carrying `?v=<made at>` so a new check gets a new image, and a `<meta http-equiv="refresh">` sending a visitor to the page; no script. The CDN keeps it 5 minutes (`s-maxage=300`), or 30 seconds while there is nothing to draw yet, so a check made just after a first visit gets its card. The pages' "Copy share link" and "Post on X" use it; "Post on X" opens X's post intent with the finding, the attribution and the disclaimer filled in, and nothing is posted unless the visitor posts it |
| Thresholds | `server/thresholds.ts` | The `T_*` values from `methodology.md`, with `METHODOLOGY_VERSION` |

### Pages and their paths

| Path | Page | Reads |
| --- | --- | --- |
| `/` | Today's tape, with search on top | `/api/tape/latest` |
| `/tape/:date` | A past day's tape | `/api/tape/:date` |
| `/token/:mint` | A token check | `/api/check/:mint/activity`, `/api/check/:mint/exit` |
| `/wallet` | The wallet check (paste or connect, or the sample wallet) | `POST /api/wallet` |
| `/method` | The methodology and the validation results | Static, built from the docs (`shared/scorecard.ts`) |
| `/s/token/:mint`, `/s/tape/:date` | A share link: Open Graph tags, then the check or the tape | The function (`server/routes/share.ts`) |
| anything else | Not found | — |

## The CoinGecko module

- **One client:** `new Coingecko({ proAPIKey: process.env.COINGECKO_API_KEY, environment: 'pro',
  maxRetries: 2, timeout: CG_TIMEOUT_MS })`, created once per function instance. No retry loops of our
  own; the SDK's retries count against the per-minute budget like any call.
- **One function per endpoint** (`tokenInfo`, `tokenPools`, `pool`, `trades`, `topHolders`,
  `topTraders`, `holdersChart`, `liquidityRemovals`, `walletBalances`, `trendingPools`, `search`,
  `keyUsage`), each with the parameters the methodology fixes (`holders: '40'`, `per_page` at most 300
  for trades and 50 for events, `include_volume_breakdown`, `include_composition`), bounded paging, and a
  typed result of `{ status, data, fetchedAt }`.
- **Statuses, never exceptions to the caller:** `ok`; `missing` (an empty Beta answer); `not_tracked`
  (`400` "not tracked for this network or DEX"); `not_found` (`NotFoundError`); `rate_limited`
  (`RateLimitError` after the SDK's retries); `refused` (one of our caps); `error` (`APIError` or a
  timeout). The checks treat every status but `ok` as missing data.
- **The cache:** every `ok`, `missing`, `not_tracked` and `not_found` answer is stored in `cg_cache`
  keyed by endpoint and parameters, with the endpoint's cache time (data dictionary, Cache times). When a
  live call fails, an expired row is returned as `stale` with its age, and the page says how old it is.
- **The budgets,** checked before each call, in one conditional update so two requests can't both pass:
  a site-wide per-minute ceiling (`CG_CALLS_PER_MINUTE_MAX`, well under the key's 500), a monthly stop
  (`CG_CALLS_PER_MONTH_STOP`) compared with our own count and, once an hour, with `/key`'s usage, and the
  callers' daily caps. A caller can bring its own daily allowance of calls (the tape job's
  `CAP_TAPE_CALLS_PER_DAY`, `usage_counters` key `tape`). The SDK's retries and the `/key` read are real
  requests too: the client's `fetch` counts every request, and those no budget claimed are added to the
  minute and the month after each call (PR 11).
- **Freshness:** every result says `live`, `cached` or `stale`, with `fetchedAt`, so a check can store
  its inputs' cache keys and times. A refused or failed call carries `refusal` or `liveStatus` beside a
  stale answer. A wallet's answer is stored without its address, deleted once expired and never stale.
- **The key** is read only here, from a server-side environment variable. It is never logged, put in an
  error message or a response, or sent anywhere but CoinGecko. Logs carry the endpoint, status, time
  and cache hit, never the key or a full URL with parameters that include a wallet address.

## Caps and the cost guard

The free plans pause instead of billing, so a cap reached during judging would mean a dead site. The
guards, from the cheapest:

1. **Stored checks first.** A check younger than `CHECK_FRESH_MINUTES` is served as is; Today's tape and
   past tapes are read from the database and cached at the CDN.
2. **The response cache,** per endpoint (data dictionary).
3. **Per visitor:** `CAP_CHECKS_PER_VISITOR_PER_DAY` uncached token checks and
   `CAP_WALLETS_PER_VISITOR_PER_DAY` wallet checks, counted against a random visitor cookie.
4. **Site-wide:** `CAP_CHECKS_PER_DAY` uncached checks a day across all visitors, so clearing cookies
   can't spend the month.
5. **Per minute and per month:** the module's budgets above.
6. **Vercel's firewall:** a rate-limit rule on `/api/check`, `/api/wallet` and `/api/card` per IP, if
   Hobby's firewall allows it (spike 7).
7. **Neon:** short queries, no polling, one connection per request through the serverless driver; the
   CDN cache keeps the database asleep between visits to the tape.

Each cap answers with a plain sentence and the last stored result where there is one (data dictionary,
Caps). After the key ends, `KEY_ENDED=true` turns every live call into `refused` with "Live checks
ended with the hackathon on Dec 31; this is the last check, made on <date>."

## Privacy

The note (in the footer and on the wallet check) says, in plain words:

- CleanTape keeps no account and asks for no email.
- A random visitor ID in a cookie counts today's checks for the caps; it is kept for a day.
- Page views are counted with Vercel Web Analytics (`@vercel/analytics`, from Dec 14), which sets no
  cookie and keeps no IP address: it records the page, the referrer, the country, and the browser and
  device type. `src/analytics.ts` sends the page's path with any `utm_` tag only, dropping every other
  query parameter and the hash, so nothing typed into the address bar rides along.
- A wallet address you check is used to read its holdings from CoinGecko, kept only in the cache, under
  a one-way hash, for `CACHE_WALLET_MINUTES`, then deleted. It is not logged or shared, and the results
  are not stored with it.
- Connecting a wallet only shares its public address. CleanTape never asks you to sign anything and
  never asks for a private key or a seed phrase.
- Token checks and tapes are public: anyone can open a share link.

## Security

- Every response that includes text from CoinGecko (names, symbols, labels, URLs) is rendered by React's
  escaping, never as markup; links go only to `https:` URLs on an allowlist (Solscan, CoinGecko,
  GeckoTerminal); share cards draw names as text, cut to `NAME_MAX_CHARS`.
- Input is checked before any call: a mint or address is base58 of 32 to 44 characters; a search is 1 to
  64 printable characters; a date is `YYYY-MM-DD` and not in the future.
- Headers on every page: a content security policy (scripts from the site only, `frame-ancestors 'none'`
  except the stretch embed route), `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  strict-origin-when-cross-origin`. CORS headers only on Solana Action routes, if the Blink is built.
- The cron route needs `CRON_SECRET`; no route writes anything a visitor sends except the cap counters.

## Controls

| Control | Where | Effect |
| --- | --- | --- |
| `CHECKS_ON` | Environment variable | `false`: no uncached check; stored checks and tapes still show |
| `TAPE_ON` | Environment variable | `false`: the cron job returns at once |
| `KEY_ENDED` | Environment variable | `true`: no live CoinGecko call; every page reads stored results with their dates |
| `CG_CALLS_PER_MONTH_STOP` | Environment variable | Lower it to stop live calls earlier |
| The caps | Environment variables | Data dictionary, Settings |

Changing an environment variable needs a new deploy to take effect on Vercel, and Pim's go-ahead for
Production.

## Deployment

- One Vercel project (Hobby) linked to `pimcabanlit/cleantape`, created by Pim (build plan, Phase 2,
  task 1), with a preview deploy for every pull request and production from `main`. Production deploys
  need Pim's go-ahead.
- `COINGECKO_API_KEY`, `DATABASE_URL` and `CRON_SECRET` are set by Pim, server-side only (never
  `VITE_`), for Preview and Production, not Development; locally they live in the git-ignored `.env`.
- One Neon project (Free) with two branches: `production` and `preview`. Previews share the `preview`
  branch instead of a branch per preview, because Free allows 10 branches per project. Neither holds
  anything personal beyond the cache's hashed wallet rows.
- Migrations are SQL files written by `drizzle-kit generate` into `db/migrations/` and applied by a
  script in the build (`npm run db:migrate`), against the branch the deploy uses; never `drizzle-kit
  push`. An applied migration is never edited. Spike 7 confirms this works on Vercel's build.
- `vercel.json` holds the cron schedule, the function durations (at most 300 seconds) and the headers. Its `ignoreCommand` skips the build when a commit changes only `docs/`, `test/` or Markdown files, so docs PRs cost no build and no Neon wake.
- The `/api` functions run on Node with fluid compute, in the region nearest the Neon database.

## Cost plan

Everything is on free plans; the budget is calls and usage, not money (build plan, Budget).

| Driver | How it grows | Held down by |
| --- | --- | --- |
| CoinGecko calls (500 a minute, 500k a month, 150k planned through Dec 31) | About 10 a cold token check, about 200 a day for the tape, about 30 for a wallet check | Stored checks, the response cache, the caps, the monthly stop, fixtures in development |
| Vercel invocations and CPU (1M and 4 CPU-hours a month on Hobby) | Per page view and check | Static pages, CDN-cached tape and cards, one function per answer |
| Neon compute (100 CU-hours a month) | Each wake runs at least 5 minutes | CDN caching of the tape, short queries, no background polling |
| Neon storage (1 GB) | Cache rows, checks, tapes | Cache rows deleted when expired by the tape job; trade samples stored as counts and evidence links, not every trade |
