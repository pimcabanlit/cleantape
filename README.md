# CleanTape

**Is this Solana token's trading real, and could its pools absorb the big holders leaving?**

CleanTape answers those two questions for any Solana token from CoinGecko's onchain data. Each answer
comes with its numbers, its time window, its confidence and links to the trades and wallets behind it.
Every morning it checks the day's trending Solana tokens.

**[Live site](https://cleantape.vercel.app)** ·
**[Check a token](https://cleantape.vercel.app/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN)** ·
**[Wallet check](https://cleantape.vercel.app/wallet)** ·
**[Scorecard](https://cleantape.vercel.app/method#scorecard)** ·
**[Forward test](https://cleantape.vercel.app/method#forward-test)** ·
**[Demo video (2:58)](https://youtu.be/aEaOzP3TRuQ)** ·
[Methodology](docs/methodology.md) ·
[Validation set](docs/validation.md) ·
[Forward test rules](docs/forward-test.md)

[![checks](https://github.com/pimcabanlit/cleantape/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/pimcabanlit/cleantape/actions/workflows/checks.yml)
[![Solana: mainnet, read-only](https://img.shields.io/badge/Solana-mainnet%2C%20read--only-9945FF?logo=solana&logoColor=white)](#how-solana-is-used)
[![data by: CoinGecko API](https://img.shields.io/badge/data%20by-CoinGecko%20API-8DC63F)](#how-the-coingecko-api-is-used)
[![validation: 14 of 17 right](https://img.shields.io/badge/validation-14%20of%2017%20right-61FEC3)](docs/validation.md)
[![forward test: final, no clear link](https://img.shields.io/badge/forward%20test-final%2C%20no%20clear%20link-302B63)](docs/forward-test.md)
[![Long Tail: Analytics, Data & Media](https://img.shields.io/badge/Long%20Tail-Analytics%2C%20Data%20%26%20Media-0F0C29)](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data)

Free, no sign-in, no wallet needed. An entry in the **Long Tail** hackathon by CoinGecko API and
Superteam Earn, Analytics, Data & Media track. Built from scratch during the hackathon (from Dec 1,
2026), not from the Builder Kit recipes.

![Today's tape: the day's trending Solana tokens, ranked by how concentrated their trading is](docs/screenshots/todays-tape.jpg)

*Today's tape, drawn from the Dec 8 recordings the tests use. The live page shows today's.*

## Try it

| Page | What it does | Try |
| --- | --- | --- |
| **Today's tape** | The day's trending Solana tokens, each with both answers, ranked by how concentrated the trading is. Made once a day by a cron job | https://cleantape.vercel.app |
| **Token check** | Both answers for any mint address, with the evidence | [JUP](https://cleantape.vercel.app/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN) |
| **Wallet check** | How much of a wallet sits in tokens with concentrated trading or a thin exit. Read-only: paste an address or connect a wallet | https://cleantape.vercel.app/wallet |
| **Method** | How each answer is computed, and the scorecard with its misses | https://cleantape.vercel.app/method |

Every check and every tape has a share link that unfurls as a card on X and in chat apps. The X post is
filled in with the finding, the attribution and "not financial advice", and nothing is posted until you
post it.

## The two answers

**Who is trading it?** *Mostly a few wallets*, *mixed*, or *spread across many traders*.

CleanTape compares the main pool's own 24-hour counts (trades, traders, volume) with a sample of its
latest trades over a matching window. It measures:

- how much of the sample came from the five busiest wallets;
- trades per trader and the average trade;
- how many trades were under $5;
- how often the pool's whole value turned over.

On an established market, wallets that buy and sell in near-equal amounts at near-equal prices (market
makers, arbitrage bots) are set aside and named. So are wallets that cut one order into many one-way
trades (scheduled orders). That is what stops normal Jupiter routing and market making from being
flagged.

**Could the big holders get out?** *Thin*, *tight* or *deep*.

CleanTape takes the top 40 holders, with pool accounts, liquidity vaults and the burn address taken out.
It values the holders who bought on the market against the depth of every pool the token trades in.
Thin means they hold more than twice what the pools could absorb, or that liquidity was pulled from the
pool in the last 7 days. Wallets that never bought on the market are shown apart and don't set the
label, because a lock, a treasury and an exchange look the same as a seller.

Each answer says what lowered its confidence (a short sample, missing Beta data, a pool too small to
read) instead of guessing. Labels are CleanTape's own reading of public data, never a buy or sell call,
and never an accusation about a token or a wallet.

![A token check: the finding as the title, then both answers with their numbers and evidence](docs/screenshots/token-check.jpg)

*JUP's check, recorded live on Dec 9.*

## For judges

Each judging criterion, what CleanTape does for it, and where to check it on the live site or in this
repo.

| Criterion | What CleanTape does | Where to check |
| --- | --- | --- |
| **Usefulness** | Answers the two questions anyone looking at a trending Solana token has: is its trading real, and could the big holders get out? Today's tape answers them for the day's trending tokens every morning, so it is worth opening daily. The wallet check answers them for the tokens a wallet holds | [Today's tape](https://cleantape.vercel.app), and the [wallet check](https://cleantape.vercel.app/wallet) with its sample wallet |
| **CoinGecko data at work** | Every answer is computed from 11 CoinGecko onchain endpoints. A trade sample is compared with the pool's own 24-hour counts over a matching window, the top holders are valued against every pool's depth, and pulled liquidity is read from liquidity events. One server module holds the key, a cache per endpoint and the caps. Empty Beta data lowers the confidence instead of failing the check | [How the CoinGecko API is used](#how-the-coingecko-api-is-used), [`server/coingecko.ts`](server/coingecko.ts) |
| **Execution** | Works end to end on the live site, with no sign-in. Over 400 tests run on recorded CoinGecko responses with no key and no network, and every page is checked in Chromium at phone and laptop sizes for contrast, keyboard focus and reduced motion. CI scans every commit for secrets, and a scan of the whole history is clean. A fresh clone runs from this README | [Run it yourself](#run-it-yourself), [the CI runs](https://github.com/pimcabanlit/cleantape/actions) |
| **Solana integration** | Every answer is about a Solana token: its pools on Solana DEXes, its trades and its holders' accounts, each linked to Solscan. The wallet check reads any Solana address through CoinGecko's Solana wallet data, or connects a Wallet Standard wallet read-only with `@solana/kit` | [How Solana is used](#how-solana-is-used), [JUP's check](https://cleantape.vercel.app/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN) |
| **Design and demo** | The tape's and each check's title is its finding, in a plain sentence. The two answers come first and the detail after. The look was chosen from three directions, and every page is checked for WCAG AA contrast | [The 3-minute demo video](https://youtu.be/aEaOzP3TRuQ), the screenshots in this README, [docs/look-and-feel.md](docs/look-and-feel.md) |
| **Original** (track lens) | Reads the trading behind the volume and the holders against the pools' depth, together. Market makers, arbitrage bots and split orders are set aside and named, so normal Jupiter routing isn't flagged. Wallets that never bought on the market are shown apart and never called insiders | [The two answers](#the-two-answers), [docs/methodology.md](docs/methodology.md) |
| **Accurate** (track lens) | A validation set whose expected answers were written on Dec 6, before any scoring: 14 of 17 answers right, with the misses shown and explained. No deep control (JUP, BONK, SOL/USDC) is flagged. A forward test locks each day's tape before its outcome, with an OpenTimestamps proof anchored in Bitcoin, and grades it 72 hours later; the result is published whatever it shows. The final result over Dec 9, 10 and 11 (56 tokens with an exit ratio) finds no clear link between the exit ratio and the fall. Where data is missing, the answer says so instead of guessing | [The Method page](https://cleantape.vercel.app/method), [docs/validation.md](docs/validation.md), [docs/forward-test.md](docs/forward-test.md) |
| **Shareable** (track lens) | Every check and every tape has a link that unfurls as a 1200 × 630 card. The X post is filled in with the finding, the attribution and "not financial advice", and is posted only by you | The share bar on any token page or tape |

The listing's rules: CleanTape was built from scratch from Dec 1 (the commit history shows it), not from
a Builder Kit recipe (how it differs: [docs/concept.md](docs/concept.md#positioning)). No key is in the
repository, and CI runs gitleaks on every commit. Every number shown comes from code over CoinGecko data,
and the sample wallet is labelled as one.

## How the CoinGecko API is used

All CoinGecko data comes through one server-side module, [`server/coingecko.ts`](server/coingecko.ts).
It uses the official TypeScript SDK on the Analyst plan. The browser never calls CoinGecko, and the key
never leaves the server.

| Endpoint | What CleanTape reads from it | Cached |
| --- | --- | --- |
| `GET /onchain/networks/solana/trending_pools` | The day's trending pools for Today's tape | 60 min |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Name, symbol, authorities, launchpad | 6 h |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | The main pool, and every pool for depth | 30 min |
| `GET /onchain/networks/solana/pools/{pool}` (with volume breakdown and composition) | The pool's 1 h and 24 h counts, reserves and locked liquidity | 10 min |
| `GET /onchain/networks/solana/pools/multi/{pools}` | Every pool's depth in one call | 10 min |
| `GET /onchain/networks/solana/pools/{pool}/trades/range` | The trade sample, up to 4 pages of 300 | 10 min |
| `GET /onchain/networks/solana/tokens/{mint}/top_holders` (Beta) | The top 40 holders and whether each bought on the market | 60 min |
| `GET /onchain/networks/solana/tokens/{mint}/top_traders` (Beta) | Traders over the token's life | 60 min |
| `GET /onchain/networks/solana/tokens/{mint}/holders_chart` | Holder growth over 7 days (context only) | 6 h |
| `GET /onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity removed in the last 7 days | 30 min |
| `GET /onchain/wallets/{address}/balances` | A wallet's holdings, for the wallet check | 10 min |
| `GET /key` | The monthly usage cross-check | 60 min |

A cold token check takes about 10 calls, and Today's tape about 200 a day. Answers are stored, and a
check made in the last 15 minutes is served without a call. There are caps per visitor, per minute and
per month, so the free plans pause instead of failing. Beta endpoints that return nothing lower the
answer's confidence instead of failing the check. Pages and share cards show "Data by CoinGecko API".

The forward test's grades read one more endpoint, `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour`,
once per graded token, through CoinGecko's MCP connector rather than the app ([docs/forward-test.md](docs/forward-test.md)).

## How Solana is used

- **The subject:** every answer is about a Solana token, its pools on Solana DEXes (PumpSwap, Raydium,
  Meteora and others) and its holders' accounts. Evidence links open each trade's transaction and
  each wallet's account on Solscan.
- **Solana wallet data:** the wallet check reads a wallet's holdings from CoinGecko's Solana wallet data
  (`/onchain/wallets/{address}/balances`), newly live on the CoinGecko API, so it works on any Solana
  address without a Solana RPC node of CleanTape's own.
- **Read-only wallet connect:** the wallet check discovers Wallet Standard wallets with
  `@solana/kit-plugin-wallet` and `@solana/react` (`@solana/kit` 8), and uses only the connected public
  address. Nothing is signed, and no private key or seed phrase is ever asked for.

## How accurate is it

- **The validation set: 14 of 17 answers right.** Twelve Solana tokens with known stories: drained
  pools, micro-trades, look-alike mints, bots, and deep markets that must not raise an alarm. What
  CleanTape should say about each was written on Dec 6, before it computed anything. Each token was then
  scored on recordings of CoinGecko's data. There were two misses and one unclear answer, and the
  Method page shows them first-class, with why
  ([docs/validation.md](docs/validation.md)).
- **The forward test, finished.** Each day's production tape was copied into
  [`forward-test/`](forward-test) before anyone could know what happened next. The tapes of Dec 9, 10 and
  11 were graded 72 hours later against each token's price, by rules written down before the first grade
  ([docs/forward-test.md](docs/forward-test.md)). The main question: does a higher exit ratio go with a
  bigger fall? The result is on the Method page whatever it shows. **The final result, Dec 9, 10 and 11
  (59 tokens graded): no clear link.** Spearman's correlation is +0.02 across the 56 with an exit ratio
  (one-sided p 0.57, where support needed a negative correlation under 0.05), and 4 of the 41 tokens
  called thin fell by more than half within 72 hours, against 2 of the 14 called tight or deep. A thin exit
  is a risk, not a forecast. Each lock also has an
  [OpenTimestamps](https://opentimestamps.org) proof anchored in Bitcoin, so anyone can check it existed
  before its outcome without trusting this repository.
- **Every formula and threshold** is in [docs/methodology.md](docs/methodology.md), with its known false
  positives.

![The Method page's scorecard, misses included](docs/screenshots/method-scorecard.jpg)

## Run it yourself

Needs Node 24 or later and a CoinGecko API key with Analyst access.

```sh
git clone https://github.com/pimcabanlit/cleantape.git
cd cleantape
npm ci
cp env.example .env     # then fill in COINGECKO_API_KEY and DATABASE_URL (any Postgres; Neon's free plan works)
npm run db:migrate      # applies db/migrations/ to DATABASE_URL
npx vercel dev          # the pages and the /api function at http://localhost:3000 (needs a Vercel account)
```

- `npm run dev` serves the pages alone at http://localhost:5173, without the API.
- `npm run check` runs the types, all the tests and the production build.
- The tests use recorded CoinGecko responses (`test/fixtures/`), so they need no key and no network.

Deploying: import the repo into Vercel (its `vercel.json` sets the build, the rewrites and the daily
cron). Then set `COINGECKO_API_KEY`, `DATABASE_URL` and `CRON_SECRET` as server-side environment
variables, never with a `VITE_` prefix.

## How it's built

- **Stack:** Vite, React 19 and MUI 9 for the pages. One Vercel Function ([`api/index.ts`](api/index.ts)
  → [`server/router.ts`](server/router.ts)) for the API. Neon Postgres with Drizzle for stored answers,
  the cache and the caps. Satori and resvg draw the share cards.
- **Where things are:**
  - [`server/checks/`](server/checks): the two answers' formulas.
  - [`server/thresholds.ts`](server/thresholds.ts): the thresholds, each tested against the methodology.
  - [`server/routes/`](server/routes): the API.
  - [`src/pages/`](src/pages): the pages.
  - [`docs/`](docs): the concept, architecture, data dictionary, methodology, validation, forward test
    and build plan, written before the code they describe.
- **Tests:** about 400 Vitest tests. They cover every formula on hand-made inputs, every validation
  token through the real SDK against its recordings, each cap and failure state, every page, and a walk
  of the repo checking that only `server/coingecko.ts` touches the API or the key.

![A share card, drawn from a stored check](docs/screenshots/share-card.jpg)

## Privacy

- CleanTape has no accounts and asks for no email.
- A random visitor ID in a cookie counts the day's checks for the caps, and is kept for a day.
- Page views are counted with Vercel Web Analytics, which sets no cookie and keeps no IP address. It
  records the page (with any `utm_` tag, nothing else from the link), the referrer, the country, and the
  browser and device type.
- A checked wallet address is sent to CoinGecko to read its holdings. It is kept only in the cache, under
  a one-way hash, for 10 minutes. It is never logged, and the results are not stored with it. The page
  sends the address in a POST body, never in a link.

## Not financial advice

Labels, findings and confidence are CleanTape's own, computed from public data by the published method.
They describe the trading and the holders, not the people behind them, and they are not advice to buy or
sell anything.

Data by CoinGecko API.

## For contributors and coding agents

Start with [`CLAUDE.md`](CLAUDE.md) (rules and decisions) and [`docs/setup.md`](docs/setup.md)
(accounts, keys and tools). Never commit a key: `.env` is git-ignored, and CI runs gitleaks.
