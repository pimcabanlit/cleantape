# Build plan

How CleanTape gets from an empty repo to a Long Tail submission in the Analytics, Data & Media track. It
lists what is already decided, any question still open, the order of work with a test for when each
task is done, the budget, the risks and their fallbacks, the judge's walkthrough and the submission
checklist. The spike log at the end holds what was measured, with dates.

- **Submission deadline:** **Tue Dec 15, 2026, 23:59 UTC** (Wed Dec 16, 7:59 AM Manila), on the
  [listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data).
  **Target: submit on Sun Dec 13, evening Manila (by about 9 PM, 13:00 UTC).** Moved on Dec 11 from Tue
  Dec 15, because Pim travels on Dec 15 (Pim chose Sunday evening). Mon Dec 14 is the buffer.
- **Judging:** six criteria (usefulness, Coingecko data at work, execution, Solana integration, design
  and demo) and the track's own lens: **"is the insight original and accurate, and would people share
  it?"** Places go only to projects that meet the bar, and a Builder Kit recipe "with a new skin and
  little else" is not considered. Winners on Dec 22. The hackathon key stops working on **Dec 31**, so
  the site must keep working on its cache, and say so, after that.
- **The other entry due the same week:** Overnight (Netlify Unwrapped Week 2) is due Tue Dec 15,
  3:59 PM Manila, with a target of Mon Dec 14, 10 PM. **Overnight has Pim's attention first until it is
  submitted.** Since Dec 11, CleanTape's video is recorded on Sun Dec 13, after the interim forward-test
  result is on the site (about 10 AM Manila), and the entry is submitted that evening.
- **Where it stands (Sun Dec 6, 2 PM Manila):** the repo has its configuration (`CLAUDE.md`,
  `REVIEW.md`, the PR template, CI with gitleaks, the secret-blocking hook, `.mcp.json`, three vendored
  skills, [setup.md](setup.md), [kit-notes.md](kit-notes.md)). The Analyst key is claimed and works
  (Pim's local `.env` and the claude.ai CoinGecko connector). **The first spikes were run today against
  the live API (Spike log, below), and they change the plan:** CoinGecko's anomalous-trade flag is rare
  on the pools sampled, so it can't be the headline; the pool's own trade and trader counts and the top
  holders' positions carry the signal instead. No app code, no Vercel project and no Neon project yet.

What CleanTape is and why goes in `concept.md`; every formula, its fields, its window and its known false
positives in `methodology.md`; the known tokens and whether CleanTape was right about them in
`validation.md`; the request flow, the one Coingecko module, the cache and the caps in
`architecture.md`; the tables, settings and limits in `data-dictionary.md`; every listing rule against its
status in `requirements-map.md`; the look in `look-and-feel.md` (Phase 1, task 1 writes them). The
guardrails and the Coingecko and Solana rules are in [CLAUDE.md](../CLAUDE.md). This plan is the order of
work. Update a task's status in the same PR that finishes it.

## The idea in one paragraph

A working version, from the strategy file's case as reviewed on Dec 6 and today's spikes; `concept.md`
settles it. Screeners show a Solana token's 24-hour volume, trade count and holder count as if they were
all real people trading. On the long tail they often aren't: today's trending list had a token with
152,000 buys in a day, 28 trades per trader in the last hour at about $3 a trade, and a pool that turned
over 71 times its own depth in 24 hours. **CleanTape answers two questions about a Solana token, in
plain words, with the evidence linked: "Is this activity real?" and "Could the pool absorb the big
holders leaving?"** The first reads the pool's own counts (trades, traders, buy and sell volume over 5
minutes to 24 hours, all from one response, so the windows match), a bounded sample of its trades and its top traders, and shows
how much of the activity comes from a handful of wallets and from micro-trades. The second compares the
top 40 holders' positions, with pools and LP accounts taken out, against the depth of every pool the
token trades in, and separates holders who bought on the market from wallets that received tokens
another way (team, treasury, exchange, lock), which CleanTape can't tell apart and says so. Every number
comes from code, every label is a described signal with its window and confidence, never an accusation,
and nothing says buy or sell. **Today's tape**, a daily page of the trending Solana pools checked the same
way, is what people read and share; the **token check** is the tool behind it; the **wallet check** runs
the same checks on the tokens a Solana wallet holds, read-only.

How it differs from the Builder Kit's `trading-screener`, which also reads top holders and top traders:
that recipe ranks tokens to trade and ends in Buy / Watch / Avoid. CleanTape asks whether the activity and
the liquidity a screener shows are real, shows the evidence behind each answer, publishes how often it is
right (the validation set), and never gives a trade call. It shares no code or layout with the recipe.

## Decisions already made

| Topic | Decision |
| --- | --- |
| Name | **CleanTape** |
| Track (Dec 6) | **Analytics, Data & Media**: people mainly read what it produces (the listing's rule of thumb). One project, one track |
| Concept (Dec 6) | The strategy file's recommended case, narrowed by the Dec 6 review: two questions (is the activity real, can the liquidity absorb the big holders), signals not accusations, a validation set. Today's spikes narrow it further (The idea in one paragraph) |
| Separate from Overnight and Unwrap (Dec 6) | Its own repo, hosting and env vars; reading their docs for lessons is fine, copying their app code is not (REVIEW.md rule 10) |
| Hosting at no cost (Dec 6) | **Vercel Hobby** for the site and API routes, **Neon Free** for Postgres. Both pause a feature over a limit instead of billing, so every Coingecko call is cached and every route capped |
| Stack (Dec 6) | **TypeScript only**; **Vite, React and MUI 9** (the same stack and tools as Overnight), Vercel Functions for `/api`, Neon with Drizzle and migration files. To confirm in Phase 2, task 1 |
| No LLM at first (Dec 6) | Every number and every sentence comes from code and templates. A written summary is a stretch goal (Phase 6) |
| The Coingecko SDK (Dec 6) | `@coingecko/coingecko-typescript`, one client in one server-side module, `maxRetries: 2`; method names checked on each endpoint's docs page (`CLAUDE.md`) |
| Key and tools (Dec 6) | The Analyst key is claimed and in Pim's local `.env`; the local MCP servers and the claude.ai CoinGecko connector work ([setup.md](setup.md)) |
| Commits (Dec 6) | Authored as Pim with the Claude co-author trailer |
| Spending needs a yes (Dec 6) | Production deploys, env var changes, database resets and any paid service need Pim's go-ahead |
| The verdict's shape (Pim, Dec 6) | **Two plain answers, no composite score.** "Activity: mostly a few wallets / mixed / spread across many traders" and "Exit: thin / tight / deep", each with the numbers, the window and the links behind it. One score invites "should I buy?", which is the trading recipe's question, and hides which half is weak |
| The headline signal (Pim, Dec 6) | **The measured signals, not the strategy file's Volume Integrity Waterfall.** CoinGecko flagged 1 of 1,871 sampled trades as anomalous (a $0.00000006 dust trade, Spike log, spike 1), so the waterfall's first step is nearly always zero. Trades per trader, average trade size, the share of a sample from the top 5 wallets, turnover against depth, and round-trip traders do move. The anomalous count stays as one line of evidence |
| The front page (Pim, Dec 6) | **Today's tape with search on top:** the trending Solana pools, checked once a day. The track asks what people read and share; a daily page with a link per token is that, and it costs about 200 calls a day (Budget) |
| Solana beyond the data (Pim, Dec 6) | **Onchain data and a read-only wallet check** (paste an address, or connect) in the plan; **a Blink that shares a token check** as the first stretch goal; **no SPL Memo "proof"**. The wallet check is useful on its own and needs no signature. A Blink must return a transaction to sign, and X only unfurls registered Blinks, so it waits for spike 9. A memo proves only that someone saved a hash, which few people would check |
| How thresholds are set (Pim, Dec 6) | **Fixed, published thresholds, chosen and checked on the validation set** (Phase 3, task 4), with a daily cohort's spread as context only if time allows (Phase 6). Spike 2 shows why a cohort alone misleads: three very different pools all had 48 to 81% of a sample from 5 wallets |
| Holders with no buy history (Pim, Dec 6) | **Shown apart, as "wallets that didn't buy on the market"**, with confidence lowered when they dominate, and never called insiders. On ZEREBRO, 29 of the top 40 holders have no buy history and one holds 46% of supply (Spike log, spike 3): a lock, a treasury or an exchange that CleanTape can't tell apart |
| Look and feel (Pim, Dec 8) | **Night chart**: one indigo night field on every page and card, white text at a few strengths, three answer colours with one meaning each (coral for "a few wallets" or "thin", amber for mixed, mint for spread or deep), light condensed figures and one true chart per answer, drawn from the style of Information is Beautiful's Beautiful News cards (no artwork reused). It replaces Dec 6's "Solana night". Recorded in [look-and-feel.md](look-and-feel.md) with a clickable mockup in `docs/mockup/`. It must look nothing like the Builder Kit recipes |
| Repo visibility (Pim, Dec 6) | **Private until Phase 7**, then public after a full-history gitleaks scan. Pim can still post progress on X (tagging `@coingecko_api` and `@superteam`, as the listing suggests) with screenshots |
| The demo video (Pim, Dec 6) | **Pim records and narrates; Claude writes the script, the shot list and the on-screen captions**, and rehearses the path on the live site first (Phase 7, task 3) |
| Solana RPC (Pim, Dec 6) | **None for the plan.** Wallet balances come from Coingecko, and a read-only connect needs only the address. A Blink or anything that signs (stretch) would need one, decided then |
| Tiny trades from many wallets (Pim, Dec 6) | **Keep the three activity labels and add the line "mostly micro-trades"** when most of a trade sample is under $5, so QI reads "Mixed, mostly micro-trades" (spike 12, [methodology.md](methodology.md)). Calling it "a few wallets" would be wrong, and "mixed" alone would hide the pattern |

## Open decisions (Pim)

Pim answered every question on Dec 6, and each answer is in the table above, marked "(Pim, Dec 6)". New
questions go here, each with the options, a recommendation and the task it blocks.

1. **The sample wallet (Dec 8, blocks Phase 4, task 3's "Done when").** Judges have no wallet to paste, so
   the wallet check needs a public one whose holdings say something and whose owner's data isn't
   exposed. Options: (a) **a fresh wallet Pim owns**, funded with about $10 to $20 spread over four or five
   tokens, at least one from Today's tape: nobody else's data and a result worth showing, but it costs a
   little and makes that address Pim's in public; (b) **an organization's published wallet** (a DAO or
   project treasury): free and public by design, but often all stablecoins and majors, so the result is
   "nothing to flag"; (c) **an exchange hot wallet** (spike 11): public and labelled, but thousands of
   holdings make it unlike any visitor's wallet. Recommended: (a), labelled on the page as "a sample
   wallet set up by CleanTape's maker".
   **Decided Dec 11 (Pim): (c).** Pim chose not to buy SOL, so (a) is out. The sample wallet is the
   exchange hot wallet Solscan labels "Coinbase 1" (`H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS`, in
   `shared/wallet.ts`), and the page says it is an exchange's public wallet. Spike 11's wallet ("Binance 2")
   was tried first on the preview: one "ETH" token of $185M made up 99% of its value, so every share read
   "under 1%". Coinbase 1's largest checked holdings are WIF, TRUMP, IO, Fartcoin and BONK.

## Phases

Each task has a **Done when** line: the check that proves it, not a description of the work. A phase is
done when every task in it is. Days are Manila time. Production deploys, env var changes and database
resets wait for Pim's go-ahead (see `CLAUDE.md`). **Plan very carefully, understand deeply, absorb
thoroughly and review/test accordingly.**

The rules for every phase:

- **Fixtures first.** The Coingecko module and every signal are built and tested on recorded responses
  in `test/fixtures/` with the key removed. No test or CI job calls the live API; a preview does only
  when a person opens a page, under the same caches and caps as production.
- **Expected answers before results.** Each validation token's expected answer is written down, with the
  evidence behind it, before CleanTape computes anything about it, so the result can be scored rather
  than admired (the Overnight lesson).
- **The page never waits on a cold chain of calls it doesn't need.** Today's tape is computed once a day
  and served from the database. A token check is cached; an uncached one shows each section as it
  arrives, with its window, rather than one spinner for 10 seconds.
- **Previews are free, production is Pim's.** Every PR gets a Vercel preview deploy; production changes
  only with Pim's go-ahead.

### Phase 1: Foundations and spikes (Sun Dec 6 to Mon Dec 7)

1. **Docs and decisions.** This plan, then `concept.md`, `methodology.md`, `validation.md` (the list and
   expected answers of task 2), `architecture.md`, `data-dictionary.md`, `requirements-map.md` and
   `look-and-feel.md` with a clickable mockup in `docs/mockup/`, each reviewed and merged, with
   `CLAUDE.md` and the README pointing to them.
   Done when: the PRs are merged, every open decision has Pim's answer, and `CLAUDE.md` lists the docs
   as the source of truth.
   Status (Dec 6): this plan is written from the first spikes (PR 1), and Pim accepted all ten of its
   recommendations the same day (Decisions already made). [concept.md](concept.md) and
   [requirements-map.md](requirements-map.md) are written (PR 3). The look is between three directions
   on a design canvas, for Pim to pick. [methodology.md](methodology.md) (every signal, rule,
   confidence step and provisional threshold) and [validation.md](validation.md) are written (PR 4). [architecture.md](architecture.md) and
   [data-dictionary.md](data-dictionary.md) are written (PR 5), before any code: Phase 2 and spikes 7,
   8, 10 and 11 may change them. [look-and-feel.md](look-and-feel.md) and the clickable
   [mockup](mockup/index.html) are written (PR 6) from the look Pim chose. Task 1 is done once PRs 3 to 6
   merge.
   Status (Dec 8): Pim chose Night chart, a direction drawn from the Beautiful News cards; look-and-feel.md
   and the mockup are rewritten for it (PR 8).
2. **The validation set.** About 10 Solana tokens, chosen to test both answers and the false positives
   the strategy review warned about, each with its expected answer and the evidence for it (Solscan
   links to the trades, holders or liquidity events a person checked by hand), written before
   CleanTape's code computes anything about them:
   - two or three fresh tokens whose volume is mostly micro-trades from a few wallets (today's QAURA and
     QI pools are candidates: expected "mostly a few wallets");
   - two older tokens with heavy bot or arbitrage trading on deep pools (ZEREBRO and ACT: expected
     "concentrated, but deep and long-lived", **not** "fake");
   - two deep, widely held tokens (for example JUP and BONK) and the SOL/USDC pool as a control:
     expected "spread across many traders, deep";
   - one or two whose liquidity was pulled or drained (found through liquidity removals on PumpSwap,
     where they are tracked): expected "exit: thin";
   - one with a large holder that didn't buy on the market (ZEREBRO again): expected "exit: unclear,
     one wallet outside the market holds 46%".

   Because live data moves every hour, each token's responses are recorded through the module the day
   its expectation is written, and the tests score those recordings; a live re-check before launch is
   reported separately.
   Done when: `validation.md` lists each token with its expected answers, evidence links and the date,
   and its recordings are in `test/fixtures/validation/` with gitleaks passing.
   Status (Dec 6): eleven tokens with expected answers, evidence and Solscan links are in
   [validation.md](validation.md) (PR 4). The recordings wait for the CoinGecko module (Phase 2, task 3),
   drained pools first, since they may leave CoinGecko's data within days.
   Status (Dec 8): the four drained pools (tokens 3 to 6) are recorded in `test/fixtures/validation/`,
   through the claude.ai CoinGecko connector, before they could leave CoinGecko's data (validation.md,
   Recordings). The seven tokens scored on activity are recorded through the module in one pass, so each
   token's pool counts and trade sample come from the same minutes: a 4-page trade sample is too large to
   pass through the connector (Phase 2, task 3).
   Status (Dec 8, later): **done.** The seven were recorded through the module by `npm run
   record:validation` on Pim's machine at 01:23 UTC (71 calls), and gitleaks and `test/fixtures.test.ts`
   pass on every folder. QAURA and QI changed since their expectations were written (validation.md,
   Status), so their expectations get a second look before Phase 3 scores them.
3. **Spikes.** Answer each question in the Spike log with what was run and a date. They decide the
   architecture before code depends on it. Spikes 1 to 6 were answered on Dec 6 with the claude.ai
   CoinGecko connector (about 30 calls). Still open:
   7. **Vercel and Neon on the free plans.** A tiny Vercel Function on a preview deploy that calls the
      module (with the key set by Pim as a server-side env var, Preview and Production only) and reads
      Neon: cold-start time, the time for a full uncached token check (about 10 calls, 7 seconds for 4
      trade pages measured today), whether Neon's wake adds to it, and the bundle size with the SDK.
      Hobby functions run up to 300 seconds; cron jobs run **once a day, within the hour set** (Vercel
      docs, read Dec 6). Check whether Vercel's newer "Schedules" have the same Hobby limits.
   8. **A read-only wallet in Vite.** `@solana/kit-plugin-wallet` with `@solana/react` in a Vite and
      React page: connect Phantom, Solflare or Backpack, read the address, sign nothing, no RPC.
   9. **A Blink for a token check** (only if Phase 6 starts). Whether an Action can share a token check
      without a meaningful transaction (Actions return a transaction to sign; check the current spec
      for link-only actions), what Dialect's registry needs for X to unfurl it and how long its review
      takes, and whether dial.to and the Blinks Inspector render it.
   10. **The day's job inside 300 seconds.** Today's tape for 20 pools is about 200 calls; at 0.6 to
       1.7 seconds a call (measured today), it needs a few calls at a time, inside 500 calls a minute,
       or splitting across runs.
   11. **Wallet balances on a sample wallet.** `/onchain/wallets/{address}/balances?networks=solana` on
       the demo wallet ([setup.md](setup.md), still to choose: a public wallet with real SPL holdings and
       nobody's private data): how many holdings come back (the kit says the top 50 by value), how many
       have a pool to check, and how many calls a full wallet check costs.

   Done when: every spike has an answer and a date in the Spike log, and the Budget's estimates are
   replaced by measured numbers.

### Phase 2: Skeleton and the Coingecko module (Tue Dec 8)

1. **App skeleton.** Vite, React and MUI 9, with React Router for the pages (Today's tape, a token check,
   the wallet check, methodology, not found); Vercel Functions under `/api`; Neon with Drizzle and the
   first migration; `npm run check` (types, tests, build) in CI; a Vercel project linked to the repo
   with preview deploys on every PR (Pim creates the project and sets the key, one step at a time). The
   look's base first: the MUI theme from `look-and-feel.md`'s tokens, the fonts, the top bar, the
   "Data by Coingecko API" footer and the "not financial advice" note.
   Done when: a PR's preview deploy shows each page with placeholder content at 375px and 1280px, the
   migration applies to a Neon branch, `npm run check` passes in CI, and no `VITE_` variable holds a
   secret.
   Status (Dec 8): the code is in (PR 10): the pages with placeholders in Night chart, one Vercel
   Function (`api/index.ts`, routing in `server/`, `/api/health` pinging the database), the Drizzle
   schema and its first migration, `vercel.json` (rewrites, headers, the function's 300 s) and 42 tests.
   Locally every page passed at 375px and 1280px, with motion on and reduced, under the site's CSP: one
   h1, no console error, no sideways scroll. Still to do: Pim creates the Vercel and Neon projects, so
   the preview deploy and the migration on a Neon branch can be checked (spike 7 runs there).
2. **The Coingecko module.** One server-side module (for example `server/coingecko.ts`) holds the key,
   the one client and every call the app makes: token info, token pools, pool data (with the volume
   breakdown), trades by time range (bounded pages, a minimum trade size option), top holders (`holders:
   '40'`, never `max`, which returned 10 today), top traders, holders chart, liquidity events (50 a page,
   and "not tracked for this DEX" mapped to missing data), wallet balances, trending pools, and `/key`
   for usage. Each response is cached in Postgres with a time per endpoint (`data-dictionary.md`); a
   per-visitor daily cap, a site-wide per-minute budget below 500, and a monthly stop below 500k read
   from `/key`. `RateLimitError`, `NotFoundError` and `APIError` caught by type and mapped to plain
   states; an empty Beta answer is "missing", never zero.
   Done when: tests on the recorded fixtures cover each call, a cache hit, each cap refusing, each error
   state and the "not tracked" and empty-Beta cases, and a test walks the repo and finds no other import
   of the SDK and no other reference to `pro-api.coingecko.com`.
   Status (Dec 8): built in PR 11 (`server/coingecko.ts`, `server/caps.ts`, `server/limits.ts`,
   `server/settings.ts`), with 36 new tests. The real SDK runs against a fake fetch serving QRL's
   recordings, so the paths and parameters are the SDK's own. Covered: every call, cache hits, expiry,
   stale answers, each budget refusing (key unset, key ended, per minute, racing calls, per month by our
   count and by `/key`'s, the tape's allowance), 404, 429 after retries, "not tracked", other 400s, an
   empty Beta answer, paging, wallet privacy and the logs. The repo walk finds the SDK, the host and the
   key in `server/coingecko.ts` only. A live check of the module waits for the key on the preview
   (spike 7).
3. **Recorded fixtures.** A script records responses through the module (never with the key in a file),
   strips headers and anything key-like, and writes `test/fixtures/`. Used for the validation set and
   every test.
   Done when: the fixtures for every validation token exist, the hook's self-test and gitleaks pass on
   them, and the tests run with no network and no key.
   Status (Dec 8): done. `scripts/record-validation.ts` runs the module on an in-memory Postgres, keeps
   each body as received and no header, and refuses to write anything shaped like a key; the eleven
   validation folders are in `test/fixtures/validation/` (PR 12).

### Phase 3: The two checks (Wed Dec 9 to Thu Dec 10)

1. **Is the activity real?** From the pool data, over matching windows: trades per trader (1 hour and
   24 hours), average trade size, buy and sell volume balance, and turnover against the pool's depth.
   From a bounded sample of recent trades (at most 4 pages, its real time span always shown): the share
   of trades from the top 5 wallets, the share under a micro-trade size, and CoinGecko's own anomalous
   count. From top traders: wallets that buy and sell in near-equal counts at near-equal prices (bots or
   market makers, described as such, not as wash trading). Context that stops false alarms: the pool's
   age and depth, a CoinGecko listing with exchange tickers, and whether the token's other pools agree.
   Each signal has its formula, fields, window and known false positives in `methodology.md` first.
   Done when: each signal is a small tested function over fixtures, it returns its value, window,
   confidence and evidence links, and its formula matches `methodology.md` word for word.
   Status (Dec 8): **done in code.** `server/thresholds.ts` holds every `T_` (a test reads the
   methodology's table), `server/checks/` the signals A1 to A8, the main pool, depth, age, the rules and
   the evidence, and `test/activity.test.ts` checks each one by hand-made inputs and every recording end
   to end through the module. Building it on the recordings corrected the methodology in seven places
   (its Changes section). The recorder now picks the main pool itself and samples the last 24 hours, and
   Pim recorded the seven tokens again that way on Dec 8: no deep control comes out "mostly a few
   wallets", and every one is seen as an established market.
2. **Could the pool absorb the big holders leaving?** The top 40 holders with LP-labelled accounts and
   every pool address of the token removed; their total value against the depth of all the token's
   pools; the same for the top 10; holders who bought on the market (with their unrealized profit)
   shown apart from wallets with no buy history; the pool's locked-liquidity share; recent liquidity
   removals where CoinGecko tracks them (PumpSwap yes, Raydium and Meteora no, as of Dec 6); and holder
   growth over 7 days. A price-impact estimate ("if the largest holder sold") only for constant-product
   pools, labelled as an estimate, or not at all if `methodology.md` can't justify it.
   Done when: as task 1, plus tests that an LP account or a pool address is never counted as a holder,
   and that a token whose top holder has no buy history shows "unclear" with lowered confidence.
   Status (Dec 8): **done in code.** `server/checks/exit.ts` holds E1 to E9, the exit pool, the depth of
   all pools, the rules and the evidence, and `test/exit.test.ts` checks each one on hand-made inputs and
   every recording through the module. "Unclear" is the methodology's wording: wallets that didn't buy
   on the market are set apart on their own line, and when they hold most of the value the confidence
   is low with the sentence that CleanTape can't tell whether they are locked, an exchange or free to
   sell. No price-impact estimate: the methodology can't justify one across CLMM and DLMM pools. Four
   methodology changes came from the recordings (its Changes, 8 to 11). All four drained pools are
   thin with their removals linked; JUP and BONK are never thin.
3. **Confidence and coverage.** Each answer says what it read and what was missing: a Beta endpoint
   empty, top traders not covered (tokens created before Sep 1, 2023, stablecoins, wrapped tokens),
   liquidity events not tracked for the DEX, a trade sample covering only minutes. Confidence drops
   with each gap by rules in `methodology.md`; a gap is never filled with a guess.
   Done when: tests drop each input in turn and see the confidence and the sentence change, and no
   answer is shown at full confidence with an input missing.
   Status (Dec 8): **done in code.** Both answers carry `coverage` (each input's status, freshness, fetch
   time, cache key and pages) and name every input that failed, came back empty or was refused in a gap
   whose sentence says which and why (methodology, Changes, 12). Tests drop each input of each answer in
   turn, as an error and as an empty Beta answer, and see the confidence leave high and a new sentence;
   liquidity events "not tracked for this DEX" stay a fact, not a gap, as the methodology says.
4. **Score the validation set.** Run both checks over the recorded validation set and write the results
   next to the expectations in `validation.md`: right, wrong or unclear, with why. Thresholds are set
   here, once, and published.
   Done when: every validation token has a result and a reason, no deep control (JUP, BONK, SOL/USDC)
   gets "mostly a few wallets" or "thin", every miss is explained, and a test pins the results so a later
   change that alters one fails until `validation.md` is updated (REVIEW.md rule 3).
   Status (Dec 9): **done.** 12 of the 15 scored answers are right, 1 is unclear and 2 are wrong, each
   explained in `validation.md`, Results: QAURA changed after its expectation was written, and SOL/USDC's
   confidence is one step lower than expected because of a second, real gap. No deep control gets "mostly
   a few wallets" or "thin". Thresholds are published with a reason each (`methodology.md`,
   Thresholds): `T_spread` went from 25% to 30% for JUP, and the rest were kept. A sanity limit on
   lopsided pools brought SOL's depth from $9.4 billion to $15.0M (Changes, 13).
   `test/validation.test.ts` pins every answer.
   Dec 9, evening: the live site called JUP "mixed" on its busiest pool, where order-splitting bots made
   a third of the sample. Token 12 records that pool; A9 sets one-way wallets aside on an established
   market (methodology, Changes, 15). 14 of the 17 scored answers are now right, and no other answer moved.
   Dec 9, later: the Method page shows the scorecard (`shared/scorecard.ts`, `src/components/Scorecard.tsx`):
   every token with what it tests, both expected answers, what CleanTape said, the verdict and the reason,
   misses included. `test/scorecard.test.ts` fails when it and the Results table disagree.

### Phase 4: The pages (Fri Dec 11 to Sat Dec 12)

1. **The token check.** The signature screen: the token's name and pools (escaped, never trusted), the
   two answers first, each with its numbers, window, confidence and the evidence behind it (a link to
   each sampled trade's transaction, each holder's account and each liquidity event on Solscan), then
   the detail, and a "how this is computed" drawer naming the endpoints and formulas. "Data by Coingecko
   API" and "not financial advice" on the screen.
   Done when: on a preview, each validation token's check shows its answers with working evidence links
   at 375px and 1280px, an uncached check fills in section by section, and a token with missing Beta data
   shows its lowered confidence.
   Status (Dec 9): **the route is in code**, the page is next. `GET /api/check/:mint/:answer`
   (`server/routes/check.ts`) serves a stored answer made within `CHECK_FRESH_MINUTES`, or claims one from
   the caps, gathers the inputs within `ROUTE_BUDGET_MS`, stores the answer with its gaps and context (a
   second migration) and returns it; a refusal returns the latest stored answer with its words.
   `test/check.test.ts` runs it on every validation recording.
   Status (Dec 9, later): **the page is in code** (`src/pages/TokenPage.tsx`, `src/components/check/`,
   `src/check/`), written from each validation token's real answer as the route returns it
   (`test/fixtures/views/`). Checked in Chromium at 375px and 1280px against those answers: one h1, no
   sideways scroll, no console error. What is left of "Done when" is the same check on a preview, which
   needs `COINGECKO_API_KEY` and `DATABASE_URL` on Vercel (Pim's go-ahead).
2. **Today's tape.** A once-a-day Vercel cron job (Hobby: once a day, within the hour) checks the day's
   trending Solana pools (20, from `trending_pools` over 24 hours) and stores the results; the page reads
   only the database, ranks the tokens by how concentrated their activity is, and links each to its
   check. Each day's tape is kept, so a token's history and "how the tape changed" build up over the
   hackathon.
   Done when: the job runs on a preview (triggered by hand) within the time and call budget of spike
   10, the page shows that day's tape with its date and time, and a visit to it makes no Coingecko call.
   Status (Dec 9): **the job and its routes are in code**, the page is next. `server/tape.ts` takes the
   day's tokens from trending pools, checks each through the same code as a visitor's check
   (`server/store.ts`, moved out of the route) inside its own call allowance and `TAPE_BUDGET_MS`, and
   resumes in the retry an hour later; `GET /api/cron/tape` runs it for the bearer of `CRON_SECRET` only,
   once per UTC hour; `GET /api/tape/latest` and `/api/tape/:date` read it, cached at Vercel's CDN.
   `vercel.json` schedules it at 00:00 and 01:00 UTC. `test/tape.test.ts` runs it on seven validation
   recordings served as one trending list: 6 tokens checked in about 62 calls (the recordings' tokens,
   less SOL/USDC, which has no token for the tape), the same answers a token check gives.
   Status (Dec 9, later): **the page is in code** (`src/pages/TapePage.tsx`, `src/components/tape/`,
   `src/tape/`), written from a tape the route returns for all eleven validation recordings
   (`test/fixtures/views/tape-*.json`). Checked in Chromium at 375px and 1280px against it: one h1, no
   sideways scroll, no console error. What is left of "Done when" is the job run by hand on a preview,
   which needs `COINGECKO_API_KEY`, `DATABASE_URL` and `CRON_SECRET` on Vercel (Pim's go-ahead).
   Status (Dec 9, evening): **done on production.** With the key and the cron secret set and production
   redeployed, the job run once by hand from Vercel's Cron Jobs page made the day's tape: 19 trending
   tokens, all checked, in 17 seconds ([setup.md](setup.md)). Follow-up: Vercel now marks Cron Jobs
   "Legacy" in favour of Schedules; check before Dec 15 whether Schedules keep Hobby's once-a-day limit
   and the bearer secret, and move only if the crons stop being supported.
   Dec 9, later: the title says both halves ("Of 19 trending tokens, 3 are traded mostly by a few
   wallets, and 11 have a thin exit"), each key phrase in its answer's colour, and the paragraph under
   it says what a thin exit means (methodology, exit rules 1 and 2).
3. **The wallet check.** Paste a Solana address, or connect a wallet read-only (spike 8), and CleanTape
   reads its holdings from Coingecko's wallet balances and runs the token check on each one it can (up
   to a cap, cached), then says how much of the wallet's value sits in tokens whose activity is
   concentrated or whose exit is thin. A sample wallet button for judges with no wallet. The address is
   not stored beyond the cache time, and the page says so.
   Done when: the sample wallet's check works on a preview, a connect asks for no signature, an invalid
   address is refused before any call, and the privacy note matches what is stored.
   Status (Dec 9, evening): **in code** (`server/wallet.ts`, `server/routes/wallet.ts`,
   `src/pages/WalletPage.tsx`, `src/wallet/`). `POST /api/wallet` takes the address in a JSON body, so it
   is never in a URL or a log; a bad address is refused before any call or claim (tested); the connect is
   spike 8's, with no signer and no RPC (tested); the privacy note says what `cg_cache` keeps (a hash, 10
   minutes). `test/wallet-check.test.ts` checks a made-up wallet holding seven validation tokens, and the
   page was checked in Chromium at 375px and 1280px. What is left of "Done when": the sample wallet, still
   Pim's to choose (Open decisions 1, by Dec 11; its button stays hidden until then), checked on a preview.
   Status (Dec 11): **the sample wallet is in** (Open decisions 1: an exchange's public hot wallet), with
   its button, a line saying what it is and a link to it on Solscan. What is left of "Done when": its
   check on a preview, recorded in the PR.
4. **Sharing.** A share link per token check and per day's tape, with a social card image (the two
   answers, the date and "Data by Coingecko API") so it unfurls on X and in chats.
   Done when: a token check's link shows its card in a link-preview checker, with the attribution, and
   the card's numbers match the page's.
   Status (Dec 9, night): **in code.** `/s/token/:mint` and `/s/tape/:date` carry the Open Graph and X
   tags and send a visitor on; `/api/card/...` draws the 1200 × 630 card from stored answers with satori
   and resvg (new dependencies, MPL-2.0, `npm audit` clean), with the page's own words; the pages offer
   "Copy share link" and "Post on X" (X's post intent, with the finding, "Data by CoinGecko API" and "not
   financial advice"). `test/share.test.ts` checks the card's words against the page's, a hostile name
   cut and escaped, the tags, the versions, each refusal and that no route calls CoinGecko. What is left
   of "Done when": a link-preview check on a preview or production.
   Status (Dec 11): **done.** On production, opengraph.xyz shows both cards at 1200 × 630: Dec 11's tape
   ("Of 20 trending tokens, PINO is traded mostly by a few wallets, and 12 have a thin exit") and PINO's
   check ("5 wallets made 86% of the trades, and its market buyers hold 10× what its pools could absorb"),
   each matching its page and the Dec 11 lock.

### Phase 5: Guardrails and polish (by Sat Dec 12)

1. **Caps and the cost guard.** Each cap from the module (per visitor, per minute, per month) refusing
   with a plain message on the page; checks of a token already checked in the cache time served from the
   cache; the wallet check's per-wallet token cap; input validation on every public route; a Vercel
   firewall rate-limit rule on the routes that call Coingecko, if the Hobby plan allows one (its WAF
   allows 3 custom rules). After Dec 31 the key stops: the site serves the last stored results and says
   when they were made.
   Done when: tests show each cap refusing with its message, a monthly stop at the configured number
   leaving only cached reads, and an expired key leaving the site readable.
2. **States.** Loading, a token not found, a token with no pools on Solana, an unsupported DEX for
   liquidity events, empty Beta data, a rate limit, Coingecko down (the last stored result with its time),
   a wallet with no tokens, each in the look's style.
   Done when: every page has been opened in each state at 375px and 1280px, with a screenshot, against
   `look-and-feel.md`, with no console errors.
   Status (Dec 10): **mostly done.** `scripts/check-pages.ts` opens 29 states (the tape done, running,
   past, failed, loading, first, a missing day and unreadable; a token's form, two recorded checks, loading,
   not found, a bad address, a stored answer under a cap, each cap and pause refusing, CoinGecko down and
   one answer missing; the wallet's form, done, partial, loading, no tokens, its cap and CoinGecko down; the
   Method page and a missing page) at both widths, with screenshots. It found the title saying "checking"
   after both answers were refused (fixed). Not yet opened as their own states: no pools on Solana, an
   unsupported DEX and empty Beta data, which the recorded checks cover only in part. Later on Dec 10: BONK
   (empty top traders), SOL (a wrapped native token, which top traders leave out) and FEPE (no pool left to
   trade in) were added from their recordings. An unsupported DEX was already covered: six of the twelve recorded exit
   answers, JUP's among them, show liquidity events as not tracked for their DEX. **Done.**
3. **Accessibility and the pre-delivery check.** Keyboard reachable, readable contrast (WCAG AA), a
   focus ring, reduced motion respected, charts readable without colour, and `ui-ux-pro-max`'s
   pre-delivery checklist run on every page.
   Done when: an automated page check (Playwright, every page, both widths, reduced motion on and off)
   passes, and the checklist's findings are fixed or written down.
   Status (Dec 10): **the page check passes** (116 of 116: 29 states, 2 widths, reduced motion off and on;
   8,496 texts measured for contrast). It found `--faint` at 4.2:1 on cards at the field's lightest corner,
   now `#AEAADD` (4.9:1). `ui-ux-pro-max`'s pre-delivery checklist is next.
   Status (Dec 10, later): **done.** The pre-delivery checklist was run. Its checks that a script can make are
   now in the page check: 44px targets on a phone, a name on every control and picture, a phone on its side,
   and reflow at 200% and 400% zoom (640px and 320px). It found the evidence links 26px tall, now 44px. The
   rest was checked by hand: no emoji icons, one icon style, the theme's tokens only, MUI's pressed states,
   labelled fields, and meaning never carried by colour alone. Two things don't apply: there is no light
   mode, and there are no gestures. One limit is written down in look-and-feel.md: the type is sized in
   px, so it grows with zoom but not with the browser's text-size setting on its own. The page check passes
   224 of 224 (32 states × 7 ways of opening).

4. **The forward test** (added Dec 9, replacing growing the hand-picked validation set toward 30 tokens).
   Each day's production tape is copied into `forward-test/` before any outcome exists, and the tapes of
   Dec 9, 10 and 11 are graded 72 hours later against CoinGecko's pool OHLCV, by the rules written first
   in `docs/forward-test.md`. The result goes on the Method page and the front page, whatever it shows.
   Done when: three days are locked (SHA-256 pinned in the doc and `test/forward-test.test.ts`), graded by
   a tested script through `server/coingecko.ts`, and the result is shown with its numbers and its limits.
   Status (Dec 9): **Dec 9 locked** (19 tokens, made 11:27 UTC, gradable from Dec 12, 11:28 UTC).
   Status (Dec 9, later): **the grading is in code** (`shared/forward-test.ts`, `shared/forward-files.ts`,
   `scripts/forward-result.ts`), tested on hand-made numbers; `forward-test/result.json` waits for the first
   recordings. The candles are read through the CoinGecko connector (the doc's Changes, Dec 9).
   Status (Dec 10): **Dec 10 locked** (20 tokens, made 00:17 UTC with methodology 2026-12-09.2, gradable
   from Dec 13, 00:18 UTC).
   Status (Dec 10, later): Pim chose to also record each lock's SHA-256 in a Solana mainnet memo, so the
   locks have a timestamp that doesn't depend on GitHub.
   Status (Dec 11): **Dec 11 locked**, the last counted day (20 tokens, made 00:17 UTC with methodology
   2026-12-09.2, gradable from Dec 14, 00:18 UTC; 3 exits with no market buyers recorded without a ratio).
   Status (Dec 11, later): **the memos became OpenTimestamps proofs** (`forward-test/<day>.json.ots`, sent
   Dec 11 at about 01:40 UTC), since Pim chose not to fund a Solana wallet; the local signing page and its
   two packages are removed. Each proof is upgraded once Bitcoin confirms it.
   Status (Dec 11, afternoon): **all three proofs upgraded**: each reaches Bitcoin block 979,626 (Dec 11,
   01:53 UTC), before any grading window closes ([forward-test.md](forward-test.md), Locks on Bitcoin).
   Status (Dec 11, evening): **the result is on the pages.** The Method page's forward-test section and a
   line on the tape page read `forward-test/result.json`, in plain words whatever it shows, labelled interim
   until all three days are graded (forward-test.md, Changes). The interim result with Dec 9 and 10 goes up
   Sun Dec 13 morning, before the video; Dec 11's grade makes it final on Dec 14.
   Status (Dec 12): **Dec 9 is graded.** Its 19 pools' hour candles were read through the connector after
   the window closed and are recorded as received in `forward-test/ohlcv/2026-12-09/`. On that day alone the
   correlation is +0.13 (p 0.71, no support), and 2 of 14 thin tokens fell by more than half against 2 of 5
   others. Two pools stopped trading inside the last day (BITCAT 13 hours and ALM 7 hours before the end), so
   their last close stands, as the rules say. The pages publish the result with Dec 10 added, on Dec 13.
   Status (Dec 13): **Dec 10 is graded**, its 20 pools recorded the same way in
   `forward-test/ohlcv/2026-12-10/`. The interim result over Dec 9 and 10 (39 tokens): correlation +0.02
   (p 0.54, no support so far); 4 of 29 thin tokens fell by more than half against 2 of 10 others. Dec 11's
   grade on Dec 14 makes it final.
   Status (Dec 14): **Dec 11 is graded, and the result is final.** Its 20 pools are recorded in
   `forward-test/ohlcv/2026-12-11/`; no call failed and no pool stopped trading. Over the three days, 59 tokens
   were graded and 56 had an exit ratio: correlation +0.02 (p 0.57), so the test found no support for a
   higher exit ratio going with a bigger fall; 4 of 41 thin tokens fell by more than half against 2 of 14
   others (Fisher p 0.83). Described only: the three tokens left out for having no exit ratio (QEPE, bob,
   SHRINCS) and DEADFRESH, whose ratio came with no label, all fell by more than 60%. The section's title
   drops "yet" now that the result is final.

**Feature freeze: end of Sat Dec 12** (moved from Dec 14 on Dec 11). After this, only bug fixes and
submission material.

### Phase 6: Stretch goals (only if Phases 1 to 5 are done before the feature freeze)

Each is its own PR, off the critical path, merged before the feature freeze or cut, in the reverse of this
order if time runs short.

1. **A Blink that shares a token check** (after spike 9): the check's card in dial.to and the Blinks
   Inspector, CORS only on the Action routes, `actions.json` at the root, anything to sign built on the
   server, simulated, shown in plain words, devnet unless Pim decides otherwise.
2. **Embeds for writers** (the listing's third idea, and a reason to come back): an `<iframe>` of a
   token's two answers that stays current, with the attribution, for newsletters and posts.
3. **The cohort as context:** each signal's value against the same day's spread over the liquid
   Solana pools (`megafilter` with `good_gt_score`), shown as "higher than X of 100 liquid pools today",
   never as the verdict itself.
4. **A written summary:** two or three sentences per check from a model, citing only the computed
   numbers, checked against them before showing, with a daily cap. Needs a model provider and its cost,
   which is Pim's decision.
5. **Live updates** over Coingecko's WebSocket for the tokens on today's tape (billed per message,
   0.1 credits each per the strategy file; check the docs first). Last, because the daily tape already
   answers the question.

### Phase 7: Launch and submission (Sun Dec 13, Manila; buffer to Mon Dec 14)

1. **Fresh-visitor test.** In a logged-out browser on a phone and a laptop: Today's tape, a token check,
   an evidence link, the wallet check with the sample wallet, a share link, the methodology drawer.
   Done when: every step works with no help, and each problem found is fixed or written down.
2. **Make the repo public.** A full-history gitleaks scan first, then Pim makes `pimcabanlit/cleantape`
   public. README complete: setup steps, `env.example`, "How Coingecko API is used", "How Solana is
   used", two to four screenshots, built from scratch and not on a recipe, and the validation results.
   Done when: the scan is clean, the repo opens logged out, and a fresh clone runs from the README.
   Status (Dec 9): **public since Dec 9, 9:06 PM Manila** (Pim), after a search of the whole history for
   anything shaped like a CoinGecko key, a database URL or the cron secret found none (CI's gitleaks scans
   each push). **README written for judges** (what it does, the pages to try, the two answers, accuracy
   with the validation set and the forward test, every CoinGecko endpoint with its cache, how Solana is
   used, privacy, how it differs, how to run it, how it's built, four screenshots in `docs/screenshots/`).
   Left: a full-history gitleaks run, and a fresh clone run from the README.
   Status (Dec 11): **done.** A full-history gitleaks 8.30.0 scan (all 114 commits) found 2,400
   "generic-api-key" findings, every one JUP's public mint in one-line JSON recordings, which the
   allowlist missed because it checked the whole line. `.gitleaks.toml` now checks the finding itself
   (still only a key ending in "address" or "_mint" and a 32 to 44 character base58 value), and the scan
   finds nothing. A fresh clone from GitHub, following "Run it yourself": `npm ci`, `.env` from
   `env.example`, `npm run db:migrate` (no `DATABASE_URL`, so nothing applied, as it says) and
   `npm run check` (28 files, 417 tests, build) all pass. `npx vercel dev` needs a Vercel account and
   wasn't run.
3. **Production deploy and the video.** With Pim's go-ahead, the production deploy, then one run of
   the day's job on it. Then the video, at most 3 minutes (Judge's walkthrough), uploaded where anyone
   with the link can watch it.
   Done when: the app is live, today's tape is from production, the walkthrough works on it, and the
   video plays logged out.
4. **Submit.** On the listing, from the checklist below.
   Done when: the submission is confirmed, by Sun Dec 13, about 9 PM Manila, as the target.

## Budget

Everything runs on free plans that pause instead of billing, so the budget is a set of call and usage
ceilings that keep the site up through Dec 31, not money.

| Use | Ceiling | How it is held down |
| --- | --- | --- |
| Coingecko calls, Analyst key (500 a minute, 500k a month; about one call counted per request on Dec 6) | **150k through Dec 31**, under a third of the month | Each response cached with a time per endpoint; today's tape about 200 calls a day; a token check about 8 to 12 calls uncached; per-visitor daily cap; a monthly stop read from `/key`; development on fixtures, not live calls |
| Vercel Hobby (1M invocations, 4 active CPU-hours, 100 GB transfer a month) | Under a quarter of each | Pages static; reads from the database; the day's job once a day; share cards cached |
| Neon Free (100 compute-hours a month per project, 1 GB, sleeps after 5 idle minutes) | Under half | Short queries; the cache and the tape are small rows; no polling |
| Pim's time | Short go-aheads, the video on Sun Dec 13 and the submission that evening (Pim travels on Dec 15) | One step at a time; Claude configures sites in Pim's Chrome where it can |

If calls run high, the cut order is: the wallet check's per-wallet cap (fewer tokens), today's tape size
(20 to 10 pools), uncached token checks for visitors (cached and today's-tape tokens only).

## Risks

| Risk | Fallback |
| --- | --- |
| A false alarm on a healthy token, the track's accuracy lens | Two answers with evidence instead of one score; deep controls in the validation set that must not be flagged; context for arbitrage and market makers; "signals, not accusations" wording (REVIEW.md rule 3); published validation results |
| Read as a reskin of the `trading-screener` recipe | A different question (is it real, can it exit), no trade call, a different look, evidence links, a daily tape and a validation set; the README says it was built from scratch |
| CoinGecko's anomalous flag is near zero, so the strategy file's headline is empty | Measured on Dec 6 (spike 1); the headline moved to signals that move, and the anomalous count is one line of evidence |
| A busy pool's trade sample covers only minutes (4 pages was 11 minutes on QAURA) | The window always shown; the 1-hour and 24-hour counts come from the pool data, not the sample; the sample's span lowers confidence when short |
| Beta endpoints return little or nothing (top holders, top traders, holders chart) | Missing shown as missing with lower confidence, never as zero; `holders: '40'` (not `max`); top traders' coverage rules in `methodology.md` |
| Liquidity events not tracked on most big Solana DEXes (Raydium, Meteora on Dec 6) | The exit answer rests on holders against depth and locked liquidity; removals are extra evidence where tracked, and the page says when they aren't |
| Holders outside the market (team, treasury, exchange, lock) look like an exit risk | Shown apart as "wallets that didn't buy on the market", with confidence lowered; never called insiders |
| Free plans pause during judging | Caps and caches above; demo paths served from the database; a monthly stop below the limit; usage checked daily in the last week |
| The key leaks | The hook, gitleaks in CI, deny rules, server-only env var, no `VITE_` secrets, a full-history scan before the repo goes public; if it leaks anyway, rotate through CoinGecko support at once |
| The key stops on Dec 31, during or after judging | Stored results keep every page readable, with their dates; the page says live checks ended with the hackathon key |
| An uncached token check is slow (about 10 calls, several seconds) | Sections fill in as they arrive; today's tape tokens are precomputed; cache hits are instant |
| Two entries due the same week, one builder's attention | CleanTape submitted Sun Dec 13 evening, leaving Mon Dec 14 for Overnight; feature freeze Dec 12; no stretch goals |
| Data moves hourly, so a demo moment found on Dec 10 may be gone by Dec 13 | Each day's tape is stored, so the video can show a recorded day with its date; the live site still checks any token now |
| Untrusted token names and metadata (scripts, look-alike names, links) | Escaped everywhere, URLs scheme-checked, never put in a prompt as instructions (REVIEW.md rule 5) |

## Judge's walkthrough

A demo video of at most 3 minutes is required, and judges may also open the live site. The video follows
the same path the home page leads a visitor through, on real data with its date on screen.

| Time | What the judge sees | What it proves |
| --- | --- | --- |
| 0:00–0:20 | Today's tape: "A screener says this token traded $2.7M today. 152,000 buys. Was any of it real?" The day's trending Solana tokens, ranked by how concentrated their activity is | The problem in one line, and a page worth opening every day |
| 0:20–1:10 | A token check: "mostly a few wallets": 28 trades per trader in the last hour, an average trade of $3, half a sample from 5 wallets; one click opens a trade on Solscan | The insight, with evidence a judge can check, from CoinGecko's pool, trade and trader data |
| 1:10–1:40 | The exit answer: the top holders' positions against the pool's depth, with the wallets that didn't buy on the market shown apart and locked liquidity noted | The second question, and honesty about what can't be known |
| 1:40–2:00 | A deep control (for example JUP): spread across many traders, deep, no alarm | Accuracy: it doesn't cry wolf on healthy markets |
| 2:00–2:30 | The wallet check with the sample wallet: how much of a real Solana wallet sits in tokens with concentrated activity or a thin exit | Solana integration that a holder would use next week |
| 2:30–2:50 | The share card unfurling, and the methodology drawer: endpoints, formulas, the validation results | Shareable, transparent, and CoinGecko data at work |
| 2:50–3:00 | "Built from scratch on CoinGecko's onchain data for Solana. Data by Coingecko API" | The close and the attribution |

## Submission checklist

From [hackathon_facts](https://claude.ai/artifact/PJjCm7Q1kfZhxMDxejrBCA) and the
[listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data).

- [ ] Submitted on the Analytics, Data & Media listing, and only there (one project, one track)
- [ ] Link to the live app, public and working without sign-in
- [ ] Public GitHub repo, full-history gitleaks scan clean
- [ ] Demo video of at most 3 minutes (YouTube, Loom or X), viewable by anyone with the link
- [ ] The video's link in the README: under the live link at the top, and in the "For judges" table's
      Design and demo row
- [x] README: setup steps and `env.example` (no real keys), "How Coingecko API is used", "How Solana is
      used", two to four screenshots or GIFs
- [x] README says it was built during the hackathon (from Dec 1) and not on a Builder Kit recipe, with
      commit history to show it
- [ ] "Data by Coingecko API" wherever Coingecko data is shown (pages, share cards, embeds), following
      the attribution guide
- [ ] Scores and labels marked as CleanTape's own, with "not financial advice"
- [ ] Coingecko data at the core, and Solana used: onchain data and the wallet check
- [ ] No leaked key and no fabricated results; demo or sample states say so
- [ ] A privacy note: what is stored (wallet addresses, for how long) and that nothing is sold or shared
- [ ] Caps and caches set to keep the site up through Dec 31, and readable after the key ends

## Spike log

The answers to Phase 1, task 3, with what was run. Spikes 1 to 6 ran on Sun Dec 6, about 1:30 PM Manila,
through the claude.ai CoinGecko connector (Pim's Analyst key, SDK client), about 30 calls in all; `/key`
read 22 calls used for the month after about 23 requests (a few of them refused with `400`).
Live data: the numbers are a snapshot of that hour.

| Spike | Date | What was run | Answer |
| --- | --- | --- | --- |
| 1. How common are anomalous trades? | Dec 6 | `trades.getRange` with `include_anomalous: true` over the last hour, up to 4 pages of 300, on three trending pools: QAURA/SOL (PumpSwap, created Dec 5), ZEREBRO/SOL (Raydium, 2024), TRUMP/USDC (Meteora, 2025) | **Rare: 1 of 1,871 trades, worth $0.00000006.** QAURA 0 of 1,200, ZEREBRO 1 of 477 (a dust sell), TRUMP/USDC 0 of 194. A waterfall that starts by subtracting anomalous volume would show almost nothing on these pools. Each trade has `tx_from_address`, `tx_hash`, `kind`, `volume_in_usd` and `is_anomalous`, so evidence links are possible. Pages: about 1.7 s each on the busy pool, 0.6 to 0.8 s on the others |
| 2. Do the windows match, and what moves? | Dec 6 | Trending pools for Solana (24 h), and the pool data for QAURA with `include_volume_breakdown` | **Yes: the pool data gives every window in one response.** `transactions` has buys, sells, buyers, sellers and unique traders for 5 m, 15 m, 30 m, 1 h, 6 h and 24 h, and `buy_volume_usd`, `sell_volume_usd`, `net_buy_volume_usd`, `volume_usd` for the same windows, plus `locked_liquidity_percentage` (100 on QAURA). What moves: QAURA, last hour, 6,828 trades by 243 traders (28 a trader) and $23,493, about $3.40 a trade; 24 hours, 253,470 trades by 11,240 traders and $2.77M on $38.8k of depth, about 71 times its depth. ZEREBRO, 24 hours: 23,055 trades by 865 traders on a $2.05M pool, about 1.1 times its depth. The trade sample is short on busy pools: 4 pages of QAURA covered 11 minutes, with 49 wallets and the top 5 making 48% of the trades. But the top-5 share was also 81% on ZEREBRO and 63% on TRUMP/USDC over an hour, so that number alone doesn't separate a bot-pumped launch from a deep, old pool with arbitrage bots: it needs the context of task 1 |
| 3. Top holders: how many, labels, PnL | Dec 6 | `topHolders.get` for QAURA and ZEREBRO with `holders: 'max'`, then `'40'` and `'20'`, `include_pnl_details: true`; token pools for each, and the exit ratio | **Ask for `'40'`: `'max'` returned only 10.** `'40'` returned 40 with PnL for 39 (the LP account has none). The only label seen was `LP`; every other holder's label was null. Fields: amount, percentage, value, average buy price, buy and sell counts, realized and unrealized PnL, an explorer URL. The exit test, top 40 without the LP and pool addresses, against the depth of all the token's pools: **QAURA $96,378 against $38,497 (2.5 times)**, all 40 with buy history, $28,476 of unrealized profit. **ZEREBRO $19.4M against $2.08M (9.35 times)**, but 29 of the 40 have no buy history and the largest, unlabelled, holds 46% of supply; their unrealized profit is only $35,873. So positions and profit tell different stories, and wallets outside the market must be shown apart |
| 4. Top traders | Dec 6 | `topTraders.get` with `traders: 'max'` and `include_address_label: true` for QAURA and ZEREBRO | **50 traders each, no labels.** Fields: realized and unrealized PnL, balance, average buy and sell price, buy and sell counts, amounts and USD. Bots show plainly: a ZEREBRO trader with 12,002 buys and 12,639 sells at average prices of $0.2604 and $0.2636 (a market maker or arbitrage bot, not wash trading). QAURA's top trader bought once and sold 94 times for $137k realized |
| 5. Liquidity events: coverage | Dec 6 | `liquidityEvents.get` on QAURA and CLAUDIA (PumpSwap), ZEREBRO (Raydium), TRUMP/USDC and STRK/USDC (Meteora) | **Tracked on PumpSwap only, of these.** Raydium and Meteora answered `400` "Liquidity events are not tracked for this network or DEX". `per_page` is at most 50. QAURA had none (its LP is 100% locked); CLAUDIA had 23 since Nov 9, all small (about $79 added, $77 removed). Each event has kind, amounts, prices, `volume_in_usd`, `tx_from_address` and `tx_hash`. So a liquidity-drain signal works for PumpSwap tokens only, and the exit answer can't depend on it |
| 6. Holders chart, token info, megafilter, call accounting | Dec 6 | `holdersChart.get` (7 days), `tokens.info.get`, `megafilter.get` (Solana, `good_gt_score`, depth over $50k, volume over $100k), `key.get` | **All work.** Holders chart: QAURA from 3,109 to 12,251 holders in about a day (98 points); ZEREBRO flat at about 52,300 (409 points). Token info: GT score, mint and freeze authority, holder count with the top 10, 11 to 20 and 21 to 40 shares, developer holding, launchpad details (QAURA graduated from pump.fun on Dec 5). Megafilter returned 20 pools a page, led by SOL/USDC. `/key`: plan "Other", 500 a minute, 500,000 a month; about one call counted per request |
| 12. Validation evidence | Dec 6 | Token pools for JUP, ZEREBRO, ACT and QI; pool search for QAURA, BONK and SOL/USDC; QAURA's pool data; a 2-page QI trade sample; megafilter for PumpSwap pools with under $5k of reserve and over $20k of 24-hour volume, then removals for the first 12 (about 30 calls, 1:45 to 2:15 PM Manila) | **Four things the methodology now handles.** (a) **Look-alike mints:** "QAURA" matched three mints, one with a $27.4M pool, and a second "QI" with its liquidity pulled; a token is its mint, never its symbol. (b) **Pulled liquidity is common on PumpSwap:** all 12 pools found had $17M to $34M of 24-hour volume, a reserve of $0, and one to six removals within hours of creation, the largest worth $137k to $194k (one more read $11.56B). (c) **Bad values:** one removal read $11.56 billion, so a sanity limit drops impossible values. (d) **Pool dates:** old pools (SOL/USDC, BONK) show `pool_created_at` 2026-05-01 00:00, a re-index date, so age comes from the token, not the pool. Also: QI's sample was 600 trades in 6 minutes from 116 wallets, the top 5 only 19%, 589 under $5, which led to Pim's Dec 6 decision to add a "mostly micro-trades" line. BONK's mint is `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` |
| 7. Vercel and Neon on the free plans | Dec 8 (first half) | `/api/health` (one `select 1` on Neon through `drizzle-orm/neon-http`) on PR 12's preview and on production, timed with `fetch` from Pim's browser in Manila; the function runs in Vercel's default `iad1`, Neon in AWS us-east-1. Neon's state was read on its Computes page before the cold call | **Cold starts are small enough to ignore.** A cold function with Neon awake: 1.4 to 1.6 s for the whole request, the query 56 to 75 ms. A cold function with Neon **suspended** (after 5 idle minutes, as the Free plan does): 2.3 s, of which Neon's wake and query took 773 ms. Warm: 0.3 to 0.4 s from Manila (mostly the trip to Virginia), the query 6 to 12 ms. The migration applied in 2.3 s on a fresh branch and 98 ms on production. **Still open (second half, needs the key on Vercel):** a full uncached token check through the module, the bundle size with the SDK, and whether Vercel's newer Schedules keep Hobby's once-a-day limit |
| 8. A read-only wallet in Vite | Dec 8 | `@solana/kit-plugin-wallet` 0.23 (`walletWithoutSigner`, chain `solana:mainnet`, `autoConnect: false`, `storage: null`) with its React hooks and `@solana/kit` 8.6, on the wallet page of PR 14's preview in Pim's Chrome, and in Vitest with a fake Wallet Standard wallet | **Works in Vite and React with no RPC and nothing to sign.** The client has no payer, identity or RPC; the wallet code loads only on `/wallet` (17.7 kB gzipped); the page's CSP needed no change; connecting made no network request; nothing was written to localStorage. Pim's Chrome has no Solana wallet, so the page said so, and a test wallet registered through the Wallet Standard event connected and showed its address under the real CSP. Vitest resolves the plugin's node build, which skips discovery, so the tests alias its browser build. **Not yet seen:** a real extension (Phantom, Solflare or Backpack) connecting. Whether a real wallet's injection works under the page's strict CSP (`script-src 'self'`) is to confirm with one before the demo (Phase 4, task 3) |
| 9. A Blink for a token check | | Pending, only if Phase 6 starts | |
| 10. The day's job inside 300 seconds | | Pending: needs spike 7 | |
| 11. Wallet balances on a sample wallet | Dec 8 | `wallets.balances.get` with `networks: 'solana'`, `per_page: 100`, on a public exchange hot wallet (Solscan labels it as one; an organization's wallet, so no one's private data), through the connector, 8:37 AM Manila | **One call gives everything the wallet check needs to pick its tokens.** Up to 100 holdings a page (default 50), sorted by value, each with its mint, balance, `value_usd`, `coingecko_coin_id` and the token's `total_reserve_in_usd`, so holdings without a pool are filtered with no extra call. This wallet: 4,244 holdings, the first 100 returned in 4.4 s, 47 of them with $10k or more of reserve. Its top holding, an unlisted "ETH" token, was valued at $185M: a holding's value is only as good as its price source, so the wallet check counts only holdings whose token has at least `T_mainpool_depth` of reserve, and says how many it left out. **Cost:** 1 call plus a token check per holding checked, so up to about 100 calls cold with `WALLET_TOKENS_MAX` at 10 (architecture.md said about 30, which assumed most tokens cached); stored checks and the response cache bring a repeat to 1 call. The demo wallet is still to choose (Open decisions) |
| 13. Every pool's depth in one call | Dec 8 | `pools.multi.getAddresses` with up to 20 of a token's pool addresses and `include_composition`, while recording the drained pools | **Works:** one call returns every pool's reserve and composition, so the exit answer's depth over all pools costs 1 call, not one per pool. The module uses it (Phase 2, task 2) |

## Sources

Checked on Dec 6, 2026.

- [hackathon_facts](https://claude.ai/artifact/PJjCm7Q1kfZhxMDxejrBCA) (from the listing Pim saved),
  the CleanTape configuration checklist, [kit-notes.md](kit-notes.md), and the strategy file
  `CoinGecko_Long_Tail_Winning_Strategy.md` (sections 8 to 16) with the Dec 6 review of it.
- Overnight's `docs/build-plan.md` (`pimcabanlit/overnight`, Dec 6): the structure of this plan, read
  for lessons only.
- CoinGecko's TypeScript SDK reference through the CoinGecko MCP server's `search_docs`: trades by pool
  and by token (time range, `include_anomalous`, `trade_volume_in_usd_greater_than`), liquidity events,
  pool data (`include_volume_breakdown`, `include_composition`), token pools, top holders, top traders,
  holders chart, token info, trending pools, megafilter, wallet PnL, `/key`. Live calls as in the Spike
  log.
- Vercel docs: [Hobby plan](https://vercel.com/docs/plans/hobby) (functions up to 300 s, 4 active
  CPU-hours, 1M invocations, WAF custom rules up to 3, a paused feature waits 30 days) and
  [cron jobs usage and pricing](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) (Hobby:
  once a day, triggered within the hour set).
- Neon's free plan, as recorded in [setup.md](setup.md).
