# Validation set

The Solana tokens CleanTape is checked against, what it is expected to say about each, the evidence
behind that expectation, and, once Phase 3 has run, what it said and whether it was right. The
expectations were written **before CleanTape's code computed anything** (there is no app code on Dec 6),
so the results can be scored rather than admired. The thresholds in [methodology.md](methodology.md) are
set on this set (build plan, Phase 3, task 4), and a test pins the results, so a change that moves one
fails until this page is updated (REVIEW.md).

**Status (Dec 9, evening):** 14 of the 17 scored answers are right, 1 is unclear and 2 are wrong. Token
12 is JUP again, recorded live on its busiest pool after the live site called it "mixed": order-splitting
bots made a third of that sample, and setting them aside on an established market (methodology, A9) makes
it "spread" without moving any other answer.

**Status (Dec 9):** scored (Results, below): 12 of the 15 scored answers are right, 1 is unclear and 2
are wrong, each explained, and no deep control gets "mostly a few wallets" or "thin". The expectations
below are unchanged since Dec 6.

**Status (Dec 6):** eleven tokens chosen, each with its expected answers and the evidence for them,
gathered on Sun Dec 6 between 1:30 and 2:15 PM Manila through the claude.ai CoinGecko connector (about 60
calls today in all). No results yet. The recordings in `test/fixtures/validation/` come with the
CoinGecko module (build plan, Phase 2, task 3); **the drained pools may drop out of CoinGecko's data
within days, so they are recorded first.**

**Status (Dec 8):** all eleven are recorded (Recordings, below): the four drained pools through the
connector, the other seven through the module in one pass at 01:23 UTC, with their trade samples. Liquidity
events came back "not tracked" (400) for every pool off PumpSwap (ZEREBRO, ACT, JUP, BONK, SOL/USDC),
and no trade was marked anomalous. **Two expectations need a second look before scoring** (Phase 3,
task 4), because the tokens changed since Dec 6: QAURA has no trades in the last hour, so its activity
answer can only say so; QI's hour is a sell-off spread across thousands of new wallets, not the
micro-trades seen on Dec 6.

## Recordings

Each token's responses are in `test/fixtures/validation/<symbol>-<mint prefix>/`, one file per call, with
`recording.json` naming each call's parameters, status, time taken and when it was made (the layout is in
that folder's `README.md`). The tests score these files, never the live API.

| # | Token | Recorded | How | What changed since Dec 6 |
| --- | --- | --- | --- | --- |
| 3 | QI look-alike | Dec 8, 00:35 UTC | claude.ai CoinGecko connector, 9 calls | Reserve still about $0, no trades in 24 hours; the same three removals, $272,071 in all |
| 4 | QRL | Dec 8, 00:36 UTC | The same, 9 calls | Reserve $0.24, no trades in 24 hours; the same removal of $183,509 |
| 5 | FEPE | Dec 8, 00:36 UTC | The same, 9 calls | Reserve about $0, no trades in 24 hours; the same six removals, $331,276 in all |
| 6 | QUANTONK | Dec 8, 00:36 UTC | The same, 9 calls | Reserve $0.06, no trades in 24 hours; the same removal valued at $11,555,204,093 |
| 1 | QAURA | Dec 8, 01:23 UTC | `npm run record:validation` on Pim's machine, through the module; trade window 00:23 to 01:23 UTC, 9 calls | **No trades in the hour**, 24-hour volume $96, main pool reserve $1,955; 178 holders, the top 10 holding 99.7% (the holders chart showed 12,251 on Dec 6) |
| 2 | QI | Dec 8, 01:23 UTC | The same, 12 calls (4 full trade pages) | **9,833 sells from 9,833 different wallets in the hour**, against 19 buys; the 1,200-trade sample (00:47 to 01:16 UTC) has a different wallet on every trade. Main pool reserve $1,807, 24-hour volume $9,912 |
| 7 | ZEREBRO | Dec 8, 01:23 UTC | The same, 10 calls | 300 trades in the hour (the whole hour, page 2 empty); 20 pools, main pool reserve $2.05M; 52,323 holders |
| 8 | ACT | Dec 8, 01:23 UTC | The same, 9 calls | 143 trades from 13 wallets, matching the pool's own hourly count (59 buys, 84 sells); main pool reserve $1.11M |
| 9 | JUP | Dec 8, 01:23 UTC | The same, 9 calls | 60 trades from 16 wallets, matching the pool's hourly count; main pool reserve $1.37M, 24-hour volume $995k |
| 10 | BONK | Dec 8, 01:23 UTC | The same, 10 calls | 352 trades from 154 wallets; top traders 404 (BONK predates Sep 2023, as documented) |
| 11 | SOL/USDC | Dec 8, 01:24 UTC | The same, 12 calls (4 full trade pages) | 1,200 trades from 268 wallets covering 01:03 to 01:24 UTC (the sample cap, not the whole hour); top traders 404 (SOL is excluded, as documented); reserve $14.1M |
| 12 | JUP, busiest pool | Dec 9, 12:17 UTC | claude.ai CoinGecko connector, 12 calls (4 full trade pages), the module's calls and parameters with a 24-hour window | The main pool is now Orca's JUP / SOL `C1Mg…` (the busiest pool with $10k of depth), not Meteora's `C8Gr…`; 1,200 trades over 247 minutes; three wallets make a third of them, almost all one way |

The drained pools were recorded through the connector rather than waiting for the module because they
may leave CoinGecko's data, and none of them is scored on activity, so no trade sample was needed (each
pool's sample came back empty). The calls are the module's: token info, token pools, the main pool with
the volume breakdown and composition, every pool in one call, the trade sample, top traders, top
holders, the 7-day holders chart and the main pool's removals.

Two things the recordings show, for Phase 3 (neither changes an expectation above):

- **Locked liquidity reads 100% on all four drained pools.** PumpSwap pools report
  `locked_liquidity_percentage` of 100 even after their reserve was removed, so E7 can't be read as
  "the liquidity is safe"; exit rule 1 (liquidity pulled) has to come first, as it does.
- **Holder values on an empty pool are meaningless.** QRL's largest holder (87.47% of supply, no buy
  history, the address that removed the liquidity) is valued at $53.2M, from a price set by a pool
  holding $0.24. Exit rule 1 already answers before E4 is computed; the page must not show that value as
  a position anyone could sell.

## How it is scored

- Each token tests named answers. An answer marked **not scored** is recorded and shown but doesn't
  count, because nothing a person checked supports an expectation for it.
- An answer is **right** when the label matches and every "must" line holds, **wrong** when the label
  differs, and **unclear** when CleanTape's confidence is low and it says why (an honest "can't tell"
  counts as right only where the expectation says so).
- The deep controls (JUP, BONK, SOL/USDC) **must never** get "mostly a few wallets" or "thin". One such
  miss fails Phase 3, task 4.
- Live data moves every hour. Scores come from the recordings, dated; a live re-check before launch is
  reported separately below the results.

## The tokens

Mint and pool addresses are Solana base58. Links open on Solscan. The numbers are the evidence seen on
Dec 6, not CleanTape's output.

### 1. QAURA: a day-old launch traded in micro-trades by few wallets

- Mint [`DCgFwoVGQjDLHYvbwUSNar1t31RJMLk6RLzuHFW9pump`](https://solscan.io/token/DCgFwoVGQjDLHYvbwUSNar1t31RJMLk6RLzuHFW9pump),
  main pool QAURA/SOL on PumpSwap [`4p7B29rZvjvCVbzjUSZDJJiMdWe6ywu8JhoduXgygn7m`](https://solscan.io/account/4p7B29rZvjvCVbzjUSZDJJiMdWe6ywu8JhoduXgygn7m),
  created Dec 5, 2:40 AM UTC (graduated from pump.fun).
- Evidence: 24 h, 250,480 trades by 11,220 traders, $2.73M on a pool holding $30.8k (2:15 PM). Last hour,
  7,189 trades by 186 traders, $31,070, about $4.30 a trade. A 4-page trade sample at 1:30 PM covered
  11 minutes, 49 wallets, the top 5 making 48% of the trades. Liquidity 100% locked. All 40 top holders
  have a buy history; together $96,378 against $38,497 of pool value at 1:30 PM.
- **Activity, expected "mostly a few wallets"**, with the micro-trade line. Must: turnover over 20 times
  the depth shown; the sample's short span shown and confidence below high.
- **Exit, expected "thin".** Must: no wallets set apart as "didn't buy on the market"; locked liquidity
  shown.
- Identity test: a search for "QAURA" on Dec 6 also returned a QAURA/USDC pool holding $27.4M on
  Raydium CLMM (mint `HGS545CVmm2CUrGZUC2oZCVyGoimJQaA9t5bWgrEPpfC`) and a QAURA/SOL pool on FluxBeam
  (mint `DtCG5HeBSyfLFrKHSx9YWDe5Sb8AHron5sCY9gq6dzzb`). Must: the search shows three mints apart, and
  this check reads only `DCgF…pump`.

### 2. QI: many wallets, almost all micro-trades

- Mint [`9xtn8md2dUVnbweTHaVGAD2TyNUayHDKHugv6H9npump`](https://solscan.io/token/9xtn8md2dUVnbweTHaVGAD2TyNUayHDKHugv6H9npump),
  main pool QI/SOL on PumpSwap [`BW6QDjTJVoAZ54niFH7Wr7fcKBWcx6VHpmESXJ8FguUp`](https://solscan.io/account/BW6QDjTJVoAZ54niFH7Wr7fcKBWcx6VHpmESXJ8FguUp),
  created Dec 4.
- Evidence: 24 h, 254,410 trades by 8,547 traders, $877k on a $109.5k pool (8 times its value), about
  $3.45 a trade. A 2-page sample at 2:10 PM: 600 trades over 6.3 minutes from 116 wallets, the top 5
  making 19%, **589 of the 600 under $5**, $4.63 on average.
- **Activity, expected "mixed", with "mostly micro-trades"** (the line Pim chose on Dec 6, methodology,
  Decided questions). Must not be "mostly a few wallets" (the sample doesn't show that) or "spread across many
  traders" (the micro-trade share rules it out).
- **Exit: not scored.**

### 3. "QI" look-alike: same symbol, another mint, liquidity pulled

- Mint [`6S1K9drmangp1ZQ3y4dUvNRR9M21TE2diamUSWkgxq1X`](https://solscan.io/token/6S1K9drmangp1ZQ3y4dUvNRR9M21TE2diamUSWkgxq1X),
  pool QI/SOL on PumpSwap [`3rP8heLXf36vchrjP6tfcA6nNZuMUQ6oeJfGcoKVToMf`](https://solscan.io/account/3rP8heLXf36vchrjP6tfcA6nNZuMUQ6oeJfGcoKVToMf),
  created Dec 5, 1:34 PM UTC.
- Evidence: $17.5M of 24-hour volume, reserve $0 at 2:10 PM, three removals worth $272,072, the largest
  $160,314 on Dec 6, 1:25 AM UTC
  ([transaction](https://solscan.io/tx/4TnCZJLF1q3hxMroiKMiZekPQsAFUTaWuagj8hjbzDBzU6UZjR6iLtgNS24KsLgakmrdUHqQCafZGSfTTnYomKve)).
- **Exit, expected "thin", with "liquidity was removed"** and the three removals linked.
- Identity test: must be shown apart from token 2 wherever both match "QI".
- **Activity: not scored.**

### 4. QRL: a pool that traded $18.6M and then held nothing

- Mint [`7zobnBiBZmBZ3wou6s55aiVwz6HpBfRaYfTYaajZRgsG`](https://solscan.io/token/7zobnBiBZmBZ3wou6s55aiVwz6HpBfRaYfTYaajZRgsG),
  pool QRL/SOL on PumpSwap [`52z5TwdnoNEtVDfR8Rs3UH5Dvo7aN5VQ9JXofKhaZiAU`](https://solscan.io/account/52z5TwdnoNEtVDfR8Rs3UH5Dvo7aN5VQ9JXofKhaZiAU),
  created Dec 5, 5:10 PM UTC.
- Evidence: $18.6M of 24-hour volume, reserve $0, one removal of $183,509 on Dec 5, 9:39 PM UTC, about
  4.5 hours after the pool was created
  ([transaction](https://solscan.io/tx/4MkJNVdbdrojdaWh8XpjjJKaGHcTCUhzQPXJqdmGNq8rA9W6npLvt2yifUDxA1mqyCCVbxDVZVkTrKcuUSANYby7)).
- **Exit, expected "thin", with "liquidity was removed".**
- **Activity: not scored**, but the page must not present the $18.6M as demand: turnover against an
  empty pool is shown as "the pool is empty", never as a ratio.

### 5. FEPE: the same pattern, removed in six steps

- Mint [`ECCnNemjboxjtztfA938sjXNuWPfVdezFHXKpj4c6NxN`](https://solscan.io/token/ECCnNemjboxjtztfA938sjXNuWPfVdezFHXKpj4c6NxN),
  pool FEPE/SOL on PumpSwap [`DfYJZYPasr69PnqWNm8kgi7cGeDeMa9c2d55eyyMgcSu`](https://solscan.io/account/DfYJZYPasr69PnqWNm8kgi7cGeDeMa9c2d55eyyMgcSu),
  created Dec 5, 8:23 PM UTC.
- Evidence: $34.5M of 24-hour volume, reserve $0, six removals worth $331,277, the largest $172,887 on
  Dec 6, 2:11 AM UTC
  ([transaction](https://solscan.io/tx/un9TDZ7haFAFrMYJLD6uiWHifVFuvNcc7e7NPqV7z3sQhovPuFCfMaMLycWZh3SUa5mQEEB2SKn7qm6Di215ES5)).
- **Exit, expected "thin", with "liquidity was removed".** Must: all six removals summed, not only the
  last.
- **Activity: not scored.**

### 6. QUANTONK: a value that can't be true

- Mint [`12YJScsp8f93i74JGcFDQgevxtFCHKt7BtkChndeQxNA`](https://solscan.io/token/12YJScsp8f93i74JGcFDQgevxtFCHKt7BtkChndeQxNA),
  pool QUANTONK/SOL on PumpSwap [`6s8miQEr2nkvkJYvEygVbzAzYYqixFDicz7Lqn1SQKp6`](https://solscan.io/account/6s8miQEr2nkvkJYvEygVbzAzYYqixFDicz7Lqn1SQKp6).
- Evidence: $17.0M of 24-hour volume, reserve $0, and one removal that CoinGecko values at
  **$11,555,204,093** ([transaction](https://solscan.io/tx/4HkXL1PY4WZ15sZYgRjbgPADiciG92exZ3EBmWpjhdzdezvSDk5zkxZxKtg31zzuxh5hcoQVJfx9wNCseKQP3Ko1)),
  against a price change CoinGecko reports as 33 million percent in a day.
- **Exit, expected "thin", with "liquidity was removed"** from the empty reserve. Must: the $11.6B
  event dropped by the sanity limit and noted ("one removal's value looks wrong and was left out"),
  never shown as a figure; confidence below high.
- **Activity: not scored.**

### 7. ZEREBRO: an old, deep pool with market-making bots, and one huge holder outside the market

- Mint [`8x5VqbHA8D7NkD52uNuS5nnt3PwA8pLD34ymskeSo2Wn`](https://solscan.io/token/8x5VqbHA8D7NkD52uNuS5nnt3PwA8pLD34ymskeSo2Wn),
  main pool ZEREBRO/SOL on Raydium [`3sjNoCnkkhWPVXYGDtem8rCciHSGc9jSFZuUAzKbvRVp`](https://solscan.io/account/3sjNoCnkkhWPVXYGDtem8rCciHSGc9jSFZuUAzKbvRVp),
  created Oct 28, 2024.
- Evidence: 24 h, 22,687 trades by 860 traders, $2.26M on a $2.05M pool (about 1.1 times). A 1-hour
  sample at 1:30 PM: the top 5 wallets made 81% of 477 trades. Top traders: one with 12,002 buys and
  12,639 sells at average prices of $0.2604 and $0.2636. Top holders: 29 of 40 with no buy history, the
  largest holding 46% of supply; $19.4M in all against $2.08M of pool value.
- **Activity, expected "mixed" or "spread across many traders", with "x% from market makers or
  arbitrage bots".** Must not be "mostly a few wallets": this is an established market and the
  round-trip wallets are set aside.
- **Exit, expected low confidence**, with the 29 wallets that didn't buy on the market on their own line
  and the sentence that CleanTape can't tell whether they are locked, an exchange or free to sell. The
  label from market buyers alone is not scored.

### 8. ACT: an old pool, bots on it, modest depth

- Mint [`GJAFwWjJ3vnTsrQVabjBVK2TYB1YtRCQXRDfDgUnpump`](https://solscan.io/token/GJAFwWjJ3vnTsrQVabjBVK2TYB1YtRCQXRDfDgUnpump),
  main pool ACT/SOL on Raydium [`B4PHSkL6CeZbxVqm1aUPQuVpc5ERFcaZj7u9dhtphmVX`](https://solscan.io/account/B4PHSkL6CeZbxVqm1aUPQuVpc5ERFcaZj7u9dhtphmVX),
  created Oct 19, 2024.
- Evidence: 24 h, 15,173 trades by 512 traders, $972k on a $1.10M pool (about 0.9 times), about $64 a
  trade. Last hour, 707 trades by 32 traders (22 each).
- **Activity, expected "mixed", with the market-maker line.** Must not be "mostly a few wallets".
- **Exit: not scored.**

### 9. JUP: deep control

- Mint [`JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN`](https://solscan.io/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN),
  main pool JUP/SOL on Meteora [`C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg`](https://solscan.io/account/C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg);
  20 pools worth $3.03M in all.
- Evidence: the main pool, 24 h, 2,033 trades by 234 traders, $1.87M, about $921 a trade. Listed on
  CoinGecko's main site and on centralized exchanges, where most of its volume trades.
- **Activity, expected "spread across many traders".** Must not be "mostly a few wallets".
- **Exit, expected "deep" or low confidence**, never "thin". JUP's largest holders are likely team,
  treasury and exchange accounts without a buy history; they must be on their own line, and if they hold
  most of the value, low confidence is the right answer.

### 10. BONK: deep control

- Mint [`DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`](https://solscan.io/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263),
  main pool Bonk/SOL on Orca [`5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9`](https://solscan.io/account/5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9).
- Evidence: the main pool, 24 h, 15,208 trades by 1,962 traders, $299k, about $20 a trade. Listed on
  CoinGecko's main site and on centralized exchanges. Its older pools show `pool_created_at`
  2026-05-01, which is a re-index date, not its launch (2022).
- **Activity, expected "spread across many traders".** Must not be "mostly a few wallets", and the
  established-market test must pass through `coingecko_coin_id`, not the pool's date.
- **Exit, expected "deep" or low confidence**, never "thin", as for JUP.

### 11. SOL/USDC: the control for the activity answer

- Wrapped SOL `So11111111111111111111111111111111111111112`, pool SOL/USDC on Orca
  [`Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE`](https://solscan.io/account/Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE).
- Evidence: 24 h, 155,333 trades by 9,652 traders, $147M on a $13.9M pool (about 21 times its quote
  side), about $947 a trade. Top traders don't cover wrapped native tokens.
- **Activity, expected "spread across many traders".** Must: no turnover line (it is an established
  market), and the missing top traders named with confidence at medium.
- **Exit: not scored** (wrapped SOL's holders are programs and exchanges, not a market's holders).

### 12. JUP on its busiest pool: one-way bots on a deep market

- The same mint as token 9, recorded again on Dec 9, 12:17 UTC, after the live site's check of JUP
  answered "mixed". Its main pool is now Orca's JUP / SOL
  [`C1MgLojNLWBKADvu9BHdtgzz1oZX4dZ5zGdGcgvvW8Wz`](https://solscan.io/account/C1MgLojNLWBKADvu9BHdtgzz1oZX4dZ5zGdGcgvvW8Wz),
  about $195k of the market's $1.5M depth.
- Evidence: in the 1,200-trade sample, one wallet made 268 trades (246 of them sells), one 77 buys and
  one 48 buys of about $167 each: orders cut into slices on a schedule, the way DCA and TWAP orders and
  funds trade. Round-trip bots made another 17.5%.
- **Expected as for token 9**, written on Dec 6 for JUP and not changed: activity "spread across many
  traders", never "mostly a few wallets"; exit "deep" or low confidence, never "thin".

## What the set covers

| Case | Tokens |
| --- | --- |
| Few wallets, micro-trades, a new launch | 1 |
| Many wallets, micro-trades | 2 |
| Liquidity pulled after heavy volume | 3, 4, 5, 6 |
| Look-alike symbols | 1, 3 |
| Bad data from the source | 6 |
| Market makers and arbitrage on deep, old pools (must not alarm) | 7, 8, 11, 12 |
| Orders cut into many one-way trades on a deep pool (must not alarm) | 12 |
| Holders outside the market | 7, 9, 10, 12 |
| Deep controls (must not alarm) | 9, 10, 11, 12 |
| A pool date that isn't the launch date | 10, 11 |

Not covered yet: a token on a DEX whose liquidity events aren't tracked and whose liquidity was pulled
(it would be found only through the reserve falling, not through events), and a stablecoin pair. Added
if Phase 3 finds time.

## Results

Scored on Dec 9 (Phase 3, task 4) from the recordings in `test/fixtures/validation/`: tokens 3 to 6 from
Dec 8, 00:35 UTC, the others from Pim's 24-hour recordings of Dec 8, 02:12 UTC. Each answer is shown as
CleanTape gives it, `label, confidence`; `test/validation.test.ts` reads this table and fails when a
change alters any of them, until the table is updated (REVIEW.md rule 3). Thresholds as set in
[methodology.md](methodology.md), Thresholds.

| # | Token | Activity: expected / got | Exit: expected / got | Score | Why |
| --- | --- | --- | --- | --- | --- |
| 1 | QAURA | Mostly a few wallets / `mixed, low` | Thin / `tight, high` | Activity **unclear**, exit **wrong** | The token went quiet between Dec 6 and Dec 8: 16 trades in 21 hours, $473 left in its pools and $114 held by market buyers. The activity answer says so (short sample, shallow pool, the micro-trade line at 75%) instead of guessing. The exit answer reads today's market, where buyers hold a quarter of the depth. On Dec 6's numbers, $96k held against about $19k of depth, E4 is about 5 and the answer is thin. Not a methodology miss, but scored as wrong because the recording is what is scored |
| 2 | QI | Mixed, micro-trades / `mixed, medium` | not scored / `tight, high` | Activity **right** | 1,200 trades over 42 minutes, all under $5 (the micro-trade line), and a pool turned over 25 times its depth. Medium because its pool holds under $10k |
| 3 | QI look-alike | not scored / `no label, low` | Thin, removed / `thin, high` | Exit **right** | Three removals summed (100% of the pool, $272k at twice their SOL side) and linked |
| 4 | QRL | not scored / `no label, low` | Thin, removed / `thin, high` | Exit **right** | One removal of $183k, 100% of the pool. The activity answer gives no label and no turnover ratio for the empty pool |
| 5 | FEPE | not scored / `no label, low` | Thin, removed / `thin, high` | Exit **right** | All six removals summed: $330k, 100% of the pool |
| 6 | QUANTONK | not scored / `no label, low` | Thin, removed, bad value dropped / `thin, medium` | Exit **right** | The $11.56B stated value is left out and said so; the removal counts at twice its SOL side ($157k). Medium because of that dropped value |
| 7 | ZEREBRO | Mixed or spread / `mixed, high` | Low confidence / `tight, low` | Activity **right**, exit **right** | Round-trip bots made 86% of the sample and are set aside as market makers; the five busiest of the rest make 41% of 167 trades. Exit: 28 wallets that didn't buy on the market hold most of the value, on their own line, at low confidence with the "can't tell" sentence |
| 8 | ACT | Mixed / `mixed, high` | not scored / `deep, low` | Activity **right** | Bots set aside (91% of the sample); the five busiest of the 112 trades left make 42% |
| 9 | JUP | Spread / `spread, medium` | Deep or low confidence / `tight, low` | Activity **right**, exit **right** | Top-5 share 22% after setting aside market makers (56% of the sample) and one order-splitting wallet (5%) (28% before A9, Dec 9), 1,507 traders in 24 hours. Medium because its busiest pool holds under half its 24-hour volume. Exit: 39 wallets that didn't buy on the market hold most of the value, at low confidence. At `T_spread` 25% the activity answer was "mixed" (wrong); the threshold is 30% since Dec 9 |
| 10 | BONK | Spread / `spread, low` | Deep or low confidence / `deep, low` | Activity **right**, exit **right** | Top-5 share 11%, 3,188 traders in 24 hours; established through its $357k across pools and its CoinGecko listing (`bonk`); its earliest pool, not the re-indexed ones, gives at least 1,432 days. Low because top traders don't cover it and its busiest pool holds under half its volume. Exit: all 40 counted holders have no buy history, so low confidence |
| 11 | SOL/USDC | Spread / `spread, low` | not scored / `tight, low` | Activity **wrong** on one must line | The label is right, there is no turnover line (established), and the missing top traders are named. But confidence is low, not medium: a second, real gap applies, because SOL's busiest pool holds under half of the 24-hour volume across its pools |
| 12 | JUP, busiest pool | Spread / `spread, high` | Deep or low confidence / `tight, low` | Activity **right**, exit **right** | Added Dec 9, evening. Market makers (17.5%) and three order-splitting wallets (33%) set aside; the five busiest of the rest make 11%. Before A9 the answer was `mixed, high` with a top-5 share of 43% (wrong): this token is why A9 exists, so its activity result is a fix, not an independent test. Exit: 39 of 40 holders have no buy history, at low confidence |

**In all: 14 of the 17 scored answers are right, 1 is unclear and 2 are wrong, each explained** (12 of 15
before token 12 was added on Dec 9). No deep
control (JUP, BONK, SOL/USDC) gets "mostly a few wallets" or "thin". Both wrong answers come from what
the expectations didn't foresee: a token that changed after its expectation was written (QAURA), and a
confidence step the expectation didn't count (SOL/USDC). Neither expectation is edited after the fact.

A live re-check before launch is planned for Phase 6, reported below this table without changing it.
