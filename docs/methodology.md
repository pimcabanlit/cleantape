# Methodology

How CleanTape turns CoinGecko's onchain data into its two answers: every signal's formula, the fields it
reads, its window, its known false positives, how confidence drops when data is missing, and the rules
that pick each answer. The code follows this page word for word (build plan, Phase 3), and a change here
needs the validation set's results before and after (REVIEW.md, `CLAUDE.md`).

**Status (Dec 9):** v1, written from the Dec 6 spikes and the validation evidence gathered the same day
([validation.md](validation.md)), and corrected on Dec 8 and 9 while both answers were built and scored
on the recordings (Changes, below). Both answers are in code (`server/checks/`, Phase 3, tasks 1 to 3).
The thresholds, marked `T`, were set once on the validation set on Dec 9 (Thresholds, below): 12 of the
15 scored answers are right, one is unclear and two are wrong, each explained in validation.md.
Pim settled its one open question on Dec 6 (Decided questions, below).

## Conventions

- **A token is its mint address, never its symbol.** Names and symbols are written by strangers and
  copied freely: on Dec 6 a search for "QAURA" returned three pools for three different mints, one with a
  $27M pool the real token never had, and a second "QI" was trading with its liquidity pulled. Search
  results show the mint, and two tokens sharing a symbol are shown apart.
- **The main pool** is the token's pool with the highest 24-hour volume among those with a depth of at
  least `T_mainpool_depth` ($10k), read from the token's pools list, where depth is half of
  `reserve_in_usd` (the list has no composition). When no pool has that depth, the busiest pool that
  holds anything and traded in 24 hours is read instead, and confidence drops one step: small tokens are
  the ones most worth checking, and on Dec 8 QAURA's and QI's pools held under $2k. The activity answer
  reads the main pool; the exit answer reads every pool the token has. When the main pool holds under
  half the token's 24-hour volume, the answer says so and confidence drops one step.
- **The exit pool** is the pool the exit answer's rule 1, E7 and E8 read: the main pool, or when no pool
  holds anything or traded (a drained token), the pool with the largest reserve, then the most 24-hour
  volume, then the first listed.
- **Windows.** Counts and volumes compared with each other always come from the same window of the same
  response (the pool data's `transactions` and `volume_usd` for 5 m, 15 m, 30 m, 1 h, 6 h and 24 h). The
  trade sample's real span is measured from its first and last trade and always shown ("600 trades over
  6 minutes").
- **Depth.** What absorbs a sell is the quote side of a pool (SOL, USDC), not its total value. Depth is
  the quote-side value from the pool data with `include_composition`, or half of `reserve_in_usd` where
  composition is missing (true for a balanced constant-product pool, an approximation elsewhere). The
  Dec 6 spike ratios used the full reserve, so they are about half of what this rule gives.
- **Missing is not zero.** An empty Beta answer, a `400` "not tracked", or a field absent from a response
  is recorded as missing, shown as missing, and lowers confidence (Confidence, below). It never enters a
  formula as 0.
- **Sanity limits.** A value that can't be true is dropped and noted, not used: a pool whose two sides
  differ by more than `T_event_sanity` (10) times, whose smaller side is counted as its depth instead
  (on Dec 8 SOL had pools reading $1.9 billion of "MONERO" against $179k of SOL); a liquidity event whose
  stated `volume_in_usd` is more than `T_event_sanity` (10) times twice its other side's value (on Dec 6
  one PumpSwap removal read $11.56 billion; its SOL side was worth $78k), a negative reserve, a trade
  with a zero or missing price.
- **Untrusted text.** Names, symbols, labels and URLs from any response are escaped where shown and
  never used in a formula, a file name or a prompt.
- **Wording.** Labels describe what the data shows. Words such as scam, rug, insider, wash trading or
  manipulation are never used about a token, a wallet or a team.

## Inputs

All through the one CoinGecko module, on Solana (`network: 'solana'`). Cache times are in
`data-dictionary.md`.

| Input | Endpoint (SDK method) | Fields used | Notes |
| --- | --- | --- | --- |
| Token info | `tokens.info.get` | `coingecko_coin_id`, `gt_score`, `mint_authority`, `freeze_authority`, `holders` (count, distribution), `launchpad_details` | Context only |
| Token pools | `tokens.pools.get` | Each pool's address, DEX, `reserve_in_usd`, `volume_usd.h24`, `pool_created_at` | Up to 20 pools per page; pool addresses are removed from holders |
| Pool data | `pools.getAddress` with `include_volume_breakdown` and `include_composition` | `transactions` (buys, sells, buyers, sellers, unique traders) and `volume_usd`, `buy_volume_usd`, `sell_volume_usd` for each window; `reserve_in_usd`; composition; `locked_liquidity_percentage`; `pool_created_at` | One response gives every window |
| Trade sample | `pools.trades.getRange` over the last 24 hours with `include_anomalous: true`, 300 a page, at most `T_pages` (4) pages, newest first | `tx_from_address`, `kind`, `volume_in_usd`, `block_timestamp`, `tx_hash`, `is_anomalous`, the token's price (`price_from_in_usd` or `price_to_in_usd`, whichever side is the token) | Analyst+; 4 pages was 6 to 11 minutes on busy pools on Dec 6, so a busy pool's sample is its latest minutes and a quiet pool's reaches back up to a day |
| Top traders (Beta) | `tokens.topTraders.get` with `include_address_label` | Buy and sell counts, average buy and sell price, realized PnL, address | Only tokens created after Sep 1, 2023; no stablecoins or wrapped native tokens |
| Top holders (Beta) | `tokens.topHolders.get` with `holders: '40'`, `include_pnl_details: true` | Address, label, amount, percentage, value, buy count, average buy price, unrealized PnL | `'max'` returned 10 on Dec 6; the only label seen was `LP` |
| Holders chart (Beta) | `tokens.holdersChart.get`, 7 days | Holder count over time | Exit context only (E9) |
| Liquidity events | `pools.liquidityEvents.get` with `kind: 'remove'`, 50 a page, at most `T_event_pages` (2) pages | Kind, `volume_in_usd`, `block_timestamp`, `tx_hash`, `tx_from_address` | Tracked on PumpSwap; Raydium and Meteora answered `400` on Dec 6 |

## Context: is this an established market?

Busy trading by a few wallets means different things on a day-old pool and on a deep, old one. A token
counts as an **established market** when both hold:

- its market's depth is at least `T_established_depth` ($250k): half of each pool's `reserve_in_usd`,
  summed over the token's pools list (its first page, up to 20 pools), and
- the token is at least `T_established_age` (30) days old, or it has a `coingecko_coin_id` (listed on
  CoinGecko's main site).

The token's age is a lower bound: the earlier of its launchpad graduation date (`launchpad_details`) and
its earliest pool's `pool_created_at`. Pool dates can't be trusted as launch dates (on Dec 6, SOL/USDC and
BONK showed 2026-05-01 00:00, a re-index date), but a re-index only makes a pool look younger, so the
bound never overstates the age. The holders chart covers only 7 days, so it can't date a token.

## The activity answer: is this activity real?

### Signals

| # | Signal | Formula | Window | Known false positives |
| --- | --- | --- | --- | --- |
| A1 | Trades per trader | (buys + sells) ÷ unique traders | 1 h and 24 h, pool data | Arbitrage and market-making bots trade hundreds of times a day on healthy pools (ZEREBRO 26 a trader in 24 h, SOL/USDC 16). Read with A2 and context, never alone |
| A2 | Average trade size | `volume_usd` ÷ (buys + sells) | 1 h and 24 h, pool data | Small tokens attract small retail trades; low-priced tokens (BONK, $20 average) look small. A2 matters with A5 |
| A3 | Turnover | `volume_usd.h24` ÷ the pool's depth | 24 h, pool data | Major pairs turn over many times a day (SOL/USDC about 21 times its quote depth on Dec 6). Shown as a fact; it never sets the answer on an established market |
| A4 | Buy and sell balance | `buy_volume_usd` ÷ (`buy_volume_usd` + `sell_volume_usd`), and buyers ÷ sellers | 1 h and 24 h | A launch or a sell-off is lopsided for real reasons. Shown, not scored |
| A5 | Top-5 share | Trades by the 5 busiest wallets ÷ trades in the sample, after setting aside round-trip wallets (A7) and order-splitting wallets (A9) on an established market | The sample's real span | A short sample on a busy pool can catch one bot's burst; the span is shown and lowers confidence under `T_span` (15 minutes) |
| A6 | Micro-trade share | Trades under `T_micro` ($5) ÷ trades in the sample | The sample's real span | Tokens priced so that normal trades are small; shown with A2 |
| A7 | Round-trip wallets | A wallet with at least `T_rt_min` (20) trades, of which buys and sells are each at least `T_rt_count` (20%), and whose average buy and sell prices differ by at most `T_rt_price` (2%) of the larger price. Found in top traders when covered and in the sample | Top traders: all time; sample: its span | This is what market makers and arbitrage bots do, and what volume bots do. On an established market they are set aside and described as "market makers or arbitrage bots"; elsewhere they count, described as "wallets that buy and sell in near-equal amounts" |
| A8 | Anomalous trades | Trades with `is_anomalous` ÷ trades in the sample | The sample's real span | Rare: 1 of 1,871 on Dec 6 (a dust trade). One line of evidence, never the headline |
| A9 | Order-splitting wallets | A wallet with at least `T_split_min` (20) trades in the sample, of which at least `T_split_oneway` (90%) go one way, all buys or all sells: one order cut into many small trades | The sample's span | Scheduled orders (DCA, TWAP) and accumulating or unwinding funds do this on large tokens. On an established market they are set aside and described as "wallets cutting one buy or sell into many small trades"; elsewhere they count, since a dev selling in slices or a bot buying in slices is what a young token's reader needs to see. A wallet that is also round-trip counts as A7 only |

### Rules

Checked in order; the first that matches is the answer. All three labels are Pim's (Dec 6).

0. **No label** when the main pool's data is missing or the sample holds no trades: the answer says
   "no trades in the last 24 hours" (or what was missing), at low confidence.
1. **Mostly a few wallets:** A5 ≥ `T_few` (50%), with the trades A5 counts (after any set-aside) at least
   `T_sample_min` (100).
2. **Spread across many traders:** A5 ≤ `T_spread` (30%), A6 ≤ `T_micro_share` (70%), and 24-hour
   unique traders ≥ `T_traders` (200).
3. **Mixed:** anything else.

Alongside the label, one line names the strongest pattern, if any: "mostly micro-trades" when A6 ≥
`T_micro_share` (Pim, Dec 6), "x% from market makers or arbitrage bots" when
A7 set wallets aside, "x% of the sample's trades came from n wallets cutting one buy or sell into many small trades" when
A9 set wallets aside, "turnover x times its depth" when A3 ≥ `T_turnover` (20) on a market that isn't
established.

Evidence linked with the answer: the five busiest wallets (Solscan account links) with their trade
counts, three sample trades from each (transaction links), the round-trip wallets with their buy and sell
counts and prices, the order-splitting wallets with their buy and sell counts, the sample's span, and the pool data's counts for each window.

## The exit answer: could the pools absorb the big holders leaving?

### Signals

| # | Signal | Formula | Notes and known false positives |
| --- | --- | --- | --- |
| E1 | Holders counted | Top 40 holders, minus any labelled `LP` or `Pool Authority`, any address equal to one of the token's pool addresses, and the burn address `1nc1nerator11111111111111111111111111111111` | Exchange, treasury, vesting and lock accounts can't be removed by address, and their labels vary (`Wallet 3`, `1`, `2` on Dec 8); E3 sets them apart instead |
| E2 | Market buyers | Counted holders with a buy count of at least 1 | Their value and unrealized PnL are shown |
| E3 | Wallets that didn't buy on the market | Counted holders with no buy history | A team, a treasury, an exchange, a lock or an airdrop look the same here. Never called insiders. ZEREBRO, Dec 6: 29 of 40, the largest holding 46% of supply |
| E4 | Exit ratio | E2's total value ÷ the depth of all the token's pools | Concentrated-liquidity pools (CLMM, DLMM) hold depth in a price range, so a large sell can cost more than the ratio suggests; said in the detail. When CoinGecko returns no top holders, E4 to E6 have no value ("top holders not returned"); until Dec 11 they read 0, which changed no label |
| E5 | The same for the top 10 | The 10 largest market buyers' value ÷ depth | Shows whether a few holders alone could empty the pools |
| E6 | The largest market buyer | Its value ÷ depth, and its share of supply | |
| E7 | Locked liquidity | The exit pool's `locked_liquidity_percentage` | Missing on many DEXes; shown only when present. Not evidence of safety on its own: the four drained PumpSwap pools in the validation set still read 100% on Dec 8, after their reserve was removed |
| E8 | Liquidity removed | Sum of removals in the last 7 days ÷ (that sum + current reserve), exit pool, each removal valued at twice its other side (SOL, USDC) | PumpSwap only, as of Dec 6. Elsewhere shown as "not tracked for this DEX", which is not a gap in the answer |
| E9 | Holder growth | Holders now ÷ holders 7 days ago | Airdrops and dust sends inflate holder counts; context only |

### Rules

0. **No label** when the token has no pool, the exit pool's data is missing, or (after rule 1) top
   holders are empty or fewer than 20, or the depth is missing.
1. **Liquidity pulled:** when E8 ≥ `T_pulled` (80%) or the exit pool's reserve is under `T_empty` ($1k)
   after having been at least 10 times that (its removals plus its reserve, or its 24-hour volume, reach
   10 times `T_empty`), the answer is **Thin**, with the line "liquidity was removed" (or "the pool is
   empty") and the removal transactions linked. (Dec 6: QRL/SOL traded $18.6M in 24 hours and held $0
   after one $183,509 removal.) Holder values are not shown then: they come from a price set by an
   empty pool, not a price anyone could sell at.
2. **Thin:** E4 > `T_thin` (2): market buyers hold more than twice what the pools could absorb.
3. **Deep:** E4 ≤ `T_deep` (0.5), E6 ≤ `T_deep_one` (0.1), and the pools hold at least
   `T_mainpool_depth` ($10k) in all.
4. **Tight:** anything else.

Wallets that didn't buy on the market are always shown on their own line, with their value against the
same depth ("plus $17.8M in 29 wallets that didn't buy on the market"). They don't set the label, and
when they hold more than half of the counted holders' value, confidence is low and the answer says
plainly that CleanTape can't tell whether those tokens are locked, held by an exchange or free to sell.

Evidence linked: each counted holder's account on Solscan with its value, buy count and unrealized PnL,
each pool with its depth, and each removal transaction.

## Confidence

Each answer starts at **high** and drops one step (high, medium, low) for each gap that applies to it.
A gap is never filled with a guess, and each one is named on the page.

| Gap | Activity | Exit |
| --- | --- | --- |
| Trade sample under `T_sample_min` trades, or spanning under `T_span` | drops | — |
| No pool has `T_mainpool_depth` of depth, so the busiest pool was read | drops | — |
| Top traders not covered (token before Sep 1, 2023, stablecoin or wrapped token) or empty | drops | — |
| The main pool holds under half the token's 24-hour volume | drops | — |
| Top holders empty or fewer than 20 returned | — | low, and no label: "not enough holder data" |
| Wallets that didn't buy on the market hold more than half of counted value | — | low |
| Composition missing for pools holding more than half the depth, so their depth is half the reserve | — | drops |
| A value dropped by a sanity limit | drops if in its inputs | drops if in its inputs |
| Any other input that failed, came back empty or was refused (token info, the pools, the main or exit pool's data, the trade sample, the holders chart, liquidity events other than "not tracked") | drops, and names it | drops, and names it |
| Liquidity events not tracked for the DEX | — | shown as "not tracked for this DEX", not a gap |
| Data older than its cache time because CoinGecko was unreachable | both drop, and the time is shown | |

## What CleanTape can't see

Said in the "how this is computed" drawer: who owns a wallet; whether a wallet without buy history is
locked, an exchange or a team; trades on other networks or on centralized exchanges; anything before the
trade sample's window except through the pool's counts; the price impact of a real sell on a
concentrated-liquidity pool; and anything CoinGecko doesn't track for a DEX.

## Changes

**Dec 8, building the activity answer on the recordings** (Phase 3, task 1; the results are in the PR):

1. **A7 counts both directions, not equal counts.** The two wallets making most trades on ZEREBRO, ACT,
   SOL/USDC and BONK were the same two addresses on all four pools, trading both ways at prices within
   0.5% of each other, but with buys and sells as uneven as 67 and 170 in an hour. "Counts within 20% of
   each other" missed them, and ZEREBRO and ACT came out "mostly a few wallets". A7 now asks for buys
   and sells each at least 20% of the wallet's trades.
2. **A7 reads both sources.** Top traders rank wallets by all-time profit, so the bots active in the
   sample were often absent from them (ZEREBRO: 1 round-trip wallet in top traders, none of it in the
   sample). Round-trip wallets are now found in top traders and in the sample.
3. **The main pool falls back to the busiest pool** when none has `T_mainpool_depth`, with confidence
   lowered (Conventions).
4. **The trade sample covers the last 24 hours**, newest first, so a quiet pool still has a sample (QAURA
   had no trade in the last hour on Dec 8).
5. **Age is a lower bound** from the launchpad date or the earliest pool (Context).
6. **No label without trades** (Rules, 0).
7. **An established market is judged by all its pools, not the main pool alone** (Context). On the
   24-hour recordings JUP's busiest pool held $243k of depth, just under `T_established_depth`, while its
   20 listed pools held about $1.6M, so its market makers counted against it and JUP came out "mostly a few
   wallets". BONK's busiest pool held $64k, its pools about $357k. Every signal still reads the main
   pool's depth. Known false positive: a young token could pad its pools list with a pool against a
   worthless token of its own, which is why age or a CoinGecko listing is also required.

**Dec 8, building the exit answer on the 24-hour recordings** (Phase 3, task 2):

8. **E8 values each removal at twice its other side.** On a drained pool the token's own price is set by
   an empty pool: QUANTONK's one removal was stated at $11.56 billion, but its SOL side was worth $78k.
   Twice the SOL or USDC side gives a value comparable with a reserve, and the sanity limit now compares
   the stated value with it, rather than with the pool's volume or reserve, which are both near zero by
   the time a drained pool is checked (the four drained pools traded $0 in the 24 hours before Dec 8).
9. **The exit pool** (Conventions): a drained token has no main pool, since nothing in it holds or
   trades, yet its pool is the one rule 1 reads.
10. **`Pool Authority` is a pool account** (E1): SOL's top holders on Dec 8 had 15 accounts labelled
    `LP`, one labelled `Pool Authority`, and seven pool addresses.
11. **Deep needs depth** (Rules, 3): on Dec 8 QAURA's pools held $473 in all and its market buyers $114,
    which made it "deep" by the ratios alone. Under `T_mainpool_depth` in all, the answer is at most
    "tight".

**Dec 8, confidence and coverage** (Phase 3, task 3):

12. **Every input that failed is a gap** (Confidence): token info or the holders chart failing used to
    leave an answer at high confidence. Each answer now lists every input with its status, fetch time
    and cache key, and names each one that failed. A failed read is never reported as "no trades" or
    "no pool".

**Dec 9, scoring the validation set** (Phase 3, task 4):

13. **A pool whose two sides differ over `T_event_sanity` times counts its smaller side as depth**
    (Sanity limits). On Dec 8 five "MONERO / SOL" pools read about $1.7 to $1.9 billion on the MONERO side
    against at most $185k of SOL, which put SOL's depth at $9.4 billion. One side is mispriced, and the
    smaller one never overstates what a sell could get. SOL's depth is now $15.0M, and the gap is named.
14. **`T_spread` is 30%** (Thresholds): JUP's top-5 share after setting bots aside is 28%.

**Dec 9, the live check on JUP** (accuracy, after Phase 4):

15. **One-way bots are set aside on an established market** (A9). The live check of JUP on Dec 9 read
    its busiest pool, Orca's JUP / SOL (`C1Mg…`, $195k of the market's $1.5M depth), and answered "mixed"
    with a top-5 share of 43%. Three wallets made a third of the sample's trades, each almost all one way
    (one 268 trades with 246 sells, one 77 buys, one 48 buys of about $167 each): scheduled orders cut
    into slices, which A7's round-trip test can't see. Setting aside wallets with at least 20 sample
    trades, 90% one way, brings JUP's top-5 share to 12% and its answer to "spread". No other token's
    answer changes. Known false positive: on a token that isn't established, a team selling in slices
    still counts, which is what A5 is for.

## Decided questions

1. **Many wallets making tiny trades (Pim, Dec 6).** QI on Dec 6: 600 trades in about 6 minutes from 116
   wallets, the top 5 making only 19%, but 589 of the 600 under $5. "Mostly a few wallets" would be
   wrong, and "mixed" alone hides the pattern. Pim chose to keep the three labels and add the line
   "mostly micro-trades" whenever A6 ≥ `T_micro_share`, so the answer reads "Mixed, mostly
   micro-trades".

## Thresholds

Set once on the validation set on Dec 9 (Phase 3, task 4), from the Dec 8 recordings; the results are
in [validation.md](validation.md), Results. A change to one is a scoring change: it needs the validation
set's results before and after, bumps `METHODOLOGY_VERSION` in `server/thresholds.ts`, and fails the test
that pins the results until validation.md is updated.

| Name | Value | Used by | Why this value (Dec 9) |
| --- | --- | --- | --- |
| `T_mainpool_depth` | $10k | Main pool, deep | Kept. QAURA's and QI's pools held under $2k on Dec 8 and fall back to the busiest pool with a gap; every deep control's main pool holds over $200k |
| `T_event_sanity` | 10× | Sanity limits | Kept. QUANTONK's removal was stated at 147,000 times its SOL side; SOL's "MONERO / SOL" pools had one side about 10,000 times the other. Real pools on the recordings stay under 10× (SOL/USDC on Meteora, 8.7×) |
| `T_pages`, `T_event_pages` | 4, 2 | Inputs | Kept. 4 pages gave 1,200 trades covering 18 minutes (SOL/USDC) to 6 hours (ACT); FEPE's six removals fit in one page |
| `T_established_depth`, `T_established_age` | $250k, 30 days | Context | Kept. The smallest deep control, BONK, has $357k across its pools; the youngest launches (QAURA, QI) have under $1k |
| `T_span`, `T_sample_min` | 15 minutes, 100 trades | A5, rules, confidence | Kept. After setting bots aside, ZEREBRO keeps 167 trades and ACT 112, so rule 1 can apply to them and still doesn't |
| `T_micro`, `T_micro_share` | $5, 70% | A6 | Kept. QI's trades are 100% micro and QAURA's 75%; the deep controls' highest is BONK's 52% |
| `T_rt_min`, `T_rt_count`, `T_rt_price` | 20 trades, 20%, 2% | A7 | Kept. They find the bots on every established market (50% to 91% of their samples) and none on QI or QAURA |
| `T_split_min`, `T_split_oneway` | 20 trades, 90% | A9 | Set Dec 9 on JUP's live check: its three one-way wallets made 48 to 268 trades at 92% to 100% one way. 20 trades matches `T_rt_min`; 90% leaves room for a few trades the other way. Set aside only on an established market, so no young token's answer changes |
| `T_few`, `T_spread`, `T_traders` | 50%, 30%, 200 | Activity rules | `T_spread` raised from 25% to 30%: JUP's top-5 share after setting bots aside is 28%, the highest of the deep controls (BONK 11%, SOL/USDC 17%), and at 25% JUP came out "mixed". The mixed tokens stay mixed (ZEREBRO 41%, ACT 42%). `T_few` and `T_traders` kept |
| `T_turnover` | 20× | Activity line | Kept. QI turned over 25 times its depth; no young token in the set comes near it otherwise |
| `T_pulled`, `T_empty` | 80%, $1k | Exit rule 1 | Kept. All four drained pools show 100% removed |
| `T_thin`, `T_deep`, `T_deep_one` | 2, 0.5, 0.1 | Exit rules | Kept. No scored exit answer falls near them except through the low-confidence rule (JUP 1.71, ZEREBRO 1.39) |
