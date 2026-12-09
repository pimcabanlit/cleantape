# CleanTape concept

The problem CleanTape solves, what it does, the principles it keeps, its parts, and how it differs from
what already exists. Everything else in `docs/` follows from this page: every formula
(`methodology.md`), the tokens it is checked against (`validation.md`), how it is built
(`architecture.md`), its data (`data-dictionary.md`), how it looks (`look-and-feel.md`) and the order of
work ([build-plan.md](build-plan.md)).

**Status (Dec 6):** v1, written from the strategy file's recommended case as reviewed on Dec 6, the first
live spikes (build plan, Spike log) and the ten decisions Pim accepted on Dec 6 (build plan, Decisions
already made).

- **Track:** Long Tail, **Analytics, Data & Media**: "turn market data into something people read, watch
  and share". The bar is insight: what the numbers mean, not just the numbers.
- **Track lens:** "Is the insight original and accurate, and would people share it?"
- **Data:** CoinGecko's onchain data for Solana (pools, trades, top holders, top traders, liquidity
  events, holder history, wallet balances). **Solana:** onchain data and a read-only wallet check.

## The problem

Every screener shows a Solana token's 24-hour volume, its trade count and its holder count, as if each
number were a crowd of people. On the long tail of new tokens, they often aren't.

On Dec 6, the day's trending list had a token (QAURA, a day old) with 253,470 trades in 24 hours worth
$2.77M, on a pool holding $38.8k. In the last hour, 243 wallets made 6,828 trades: 28 trades each, at
about $3.40 a trade. The pool turned over about 71 times its own depth in a day. Nothing on a screener
says that, so the volume reads as demand.

Someone deciding whether a token is worth their attention has two questions a screener doesn't answer:

1. **Is this activity real?** Many people trading, or a handful of wallets trading with themselves,
   bots making tiny trades, or market makers doing their job?
2. **Could the pool absorb the big holders leaving?** If the top holders sold, is there enough
   liquidity for them to get out, or does the price have nowhere to go but down? And who are those
   holders: people who bought on the market, or wallets that received tokens some other way?

Answering them by hand means reading hundreds of trades on an explorer, adding up holders' positions
and comparing them with every pool's depth. Few people do, and the ones who do don't publish how.

## What CleanTape does

CleanTape answers those two questions about any Solana token, in plain words, with the evidence linked
and the method published.

1. **Two plain answers, never a score.** "Activity: mostly a few wallets / mixed / spread across many
   traders" and "Exit: thin / tight / deep". Each comes with its numbers, the window they cover, a
   confidence and links to the evidence. One composite score would invite "should I buy?" and hide which
   half is weak.
2. **The activity answer** reads the pool's own counts over matching windows (trades, traders, buyers
   and sellers, buy and sell volume, from 5 minutes to 24 hours, all in one response), a bounded sample
   of recent trades and the token's top traders. It shows trades per trader, the average trade size,
   how much of a sample came from the top 5 wallets, turnover against depth, and traders who buy and
   sell in near-equal counts at near-equal prices (bots or market makers, described as such).
   CoinGecko's own anomalous-trade count is one line of evidence, not the headline: it flagged 1 of
   1,871 trades sampled on Dec 6.
3. **The exit answer** compares the top 40 holders' positions, with pool and LP accounts taken out,
   against the depth of every pool the token trades in. Holders who bought on the market are shown
   apart from **wallets that didn't buy on the market** (a team, a treasury, an exchange, a lock), which
   CoinGecko's data can't tell apart and CleanTape says so. It adds the pool's locked-liquidity share,
   recent liquidity removals where CoinGecko tracks them, and holder growth over 7 days.
4. **Today's tape**, the front page: once a day, the trending Solana pools are checked the same way and
   ranked by how concentrated their activity is. Each day's tape is kept, with its date, and each token
   links to its check. This is the page people read and share.
5. **The token check:** search any Solana token or pool and get both answers, cached so a token checked
   recently is instant, and filled in section by section when it isn't.
6. **The wallet check:** paste a Solana address or connect a wallet (read-only, nothing to sign), and
   CleanTape runs the token check on what the wallet holds, then says how much of its value sits in
   tokens whose activity is concentrated or whose exit is thin. A sample wallet for anyone without one.
7. **Share:** every token check and every day's tape has a link and a card that unfurls on X and in
   chats, with the two answers, the date and "Data by CoinGecko API".
8. **The method and the scorecard:** a methodology page with every formula, the CoinGecko fields it
   reads and its known false positives, and the validation set: about ten known tokens, what CleanTape
   was expected to say about each (written before it computed anything), what it said, and whether it
   was right.

### Example

A trader sees ZEREBRO trending and opens CleanTape. The activity answer reads **"Mostly a few wallets"**:
in a sample of recent trades, 5 wallets made 81% of them, and one top trader has bought 12,002 times and
sold 12,639 times at average prices a cent apart. CleanTape calls that what it looks like, a market maker
or an arbitrage bot, and doesn't call it wash trading. Over 24 hours the pool turned over about 1.1 times
its depth, so this is an old, deep pool with bots on it, not a launch being pumped.

The exit answer reads **"Thin, with lower confidence"**: the top 40 holders own $19.4M against $2.08M of
pool depth, about 9 times what the pools could absorb. But 29 of those 40 never bought on the market,
and the largest, holding 46% of supply, is one of them. CleanTape shows them apart and lowers its
confidence, because a lock or a treasury and a team waiting to sell look the same in this data. A click
on any holder opens its account on Solscan.

The same check on QAURA reads differently: 28 trades per trader in the last hour at about $3.40 each,
71 times the pool's depth in a day, 100% of the liquidity locked, and all 40 top holders with a buy
history. On JUP or the SOL/USDC pool, the answers are "spread across many traders" and "deep", and
nothing is flagged. (Numbers from the Dec 6 spikes; the live site shows each check's own time.)

## Principles

1. **Signals, not accusations.** CleanTape describes what the data shows and links it. It never calls a
   token a scam, a team insiders or a trader a wash trader, and never says buy, sell or avoid. Every
   answer is labelled as CleanTape's own, with "not financial advice".
2. **Every number comes from code.** No timer, random number, hand-written script or model invents a
   figure. A sample or demo state says so. (A written summary is a stretch goal, and could only cite
   numbers CleanTape computed.)
3. **Every answer links to its evidence.** A trade, a holder, a liquidity event or a pool: each figure
   that drives an answer has a link a person can check on an explorer.
4. **Windows match and are always shown.** Counts and volumes in one comparison come from the same
   window, and each answer says which window and how long the trade sample really covers.
5. **Honest about what it can't see.** Missing data is shown as missing, never as zero, and lowers the
   confidence by published rules: an empty Beta endpoint, top traders not covered for the token, a DEX
   whose liquidity events aren't tracked, a trade sample that covers only minutes, holders with no buy
   history.
6. **Context before alarms.** Arbitrage bots, market makers and normal Jupiter routing look busy on deep,
   old pools; that isn't the same as a few wallets pumping a day-old token. Pool age, depth, the token's
   other pools and turnover keep healthy markets from being flagged.
7. **Published thresholds, checked on known tokens.** The cut-offs between answers are fixed, written in
   `methodology.md`, chosen on the validation set and shown with how often they were right. A deep
   control (JUP, BONK, SOL/USDC) must never be flagged.
8. **Untrusted text stays data.** Token names, symbols and metadata are written by strangers: escaped on
   every page and card, links checked, never followed as instructions.
9. **Free plans, kept up.** Every CoinGecko call goes through one server-side module with a cache per
   endpoint and caps per visitor, per minute and per month, so the site stays up through judging, and
   after the hackathon key ends on Dec 31 it still shows its stored results with their dates.
10. **Wallets are read-only and private.** The wallet check needs an address, never a signature, a
    private key or a seed phrase. An address is kept only as long as its cache, and the page says so.

## The parts

| Part | What it does | Built on |
| --- | --- | --- |
| The CoinGecko module | Every CoinGecko call, with the key, the one client, the cache per endpoint, the caps, back-off and plain error states | `@coingecko/coingecko-typescript` on the server (Vercel Functions); the cache in Postgres (Neon) |
| The activity check | Trades per trader, average trade size, buy and sell balance, turnover against depth, top-5 share of a trade sample, micro-trade share, near-equal buy and sell traders, the anomalous count | Pool data with the volume breakdown, trades by time range, top traders |
| The exit check | The top 40 holders against all pools' depth, the top 10 likewise, market buyers apart from wallets that didn't buy on the market, locked liquidity, liquidity removals, holder growth | Top holders (`holders: '40'`), token pools, pool data, liquidity events, holders chart, token info |
| Confidence and coverage | What each answer read and what was missing, and the confidence that follows | Rules in `methodology.md` |
| Today's tape | The day's trending Solana pools, checked once a day, stored and ranked | A Vercel cron job, trending pools, the two checks, Postgres |
| The token check page | Search, both answers with numbers, window, confidence and evidence links, the detail, "how this is computed" | Vite, React and MUI 9 |
| The wallet check | Holdings by paste or a read-only connect, the token check on each (capped), the share of value in concentrated or thin tokens | Wallet balances; `@solana/kit-plugin-wallet` with `@solana/react` |
| Sharing | A link and a social card per check and per day's tape | Server-made card images, cached |
| Method and scorecard | Formulas, fields, false positives, and the validation set's results | `methodology.md` and `validation.md`, shown on the site |

## Positioning

| Alternative | What it does | What CleanTape adds |
| --- | --- | --- |
| Screeners (DEX Screener, Birdeye, GeckoTerminal) | Show volume, trades, holders and liquidity as raw numbers | Says what the numbers mean: whether the activity comes from many people or a few wallets, and whether the liquidity could absorb the holders, with the evidence and the method |
| Token safety checkers (RugCheck and the like) | Check the contract: mint and freeze authority, LP lock, top-holder share | Reads the trading itself and weighs holders' positions against every pool's depth; separates market buyers from wallets that didn't buy on the market |
| The Builder Kit's `trading-screener` recipe | Screens Solana tokens with megafilter, scores them from top holders and top traders, ends in Buy / Watch / Avoid | A different question (is it real, can it exit), no trade call, two answers instead of a score, evidence links, a daily tape, a published validation set, its own look, no shared code |
| The Builder Kit's `consumer-wallet` recipe | Prices a wallet's holdings and shows token safety and PnL | The wallet check doesn't price a wallet; it asks how much of it sits in tokens whose activity or exit is weak, using the same two checks |
| QuantumOrb (quantumorb.app, read Dec 9) | A holder scanner for new memecoins: merges the top 20 holders into the operators behind them, checks the creator's past launches, the first buyers and the owner's powers, estimates the fall if linked wallets sell, and ends in a 0 to 100 score with CLEAN / OK / RISKY / DANGER; a live pump.fun launch radar, a Telegram bot and its own token | Reads the **trading**, not only the holders: whether the volume comes from many people or a few wallets, with market makers and arbitrage set aside rather than counted as fake. Two answers and no verdict on the token; each linked to its trades and holders; a published validation set. Tokens already trading (the day's trending pools), not launches; no token of its own |
| StalkChain's Solana data (app.stalkchain.com, read Dec 9) | A connector that gives AI assistants tracked traders' wallets, positions and PnL, with alerts when tracked traders buy; nine Solana checks among them a wash-trade score and an exit quote ("if I sell $10k, what do I get", from Jupiter) | The exit question is the **top holders'** exit against every pool's depth, the risk to everyone else holding, not a quote for one's own sale. A public page anyone opens without an account or an AI, with its method and validation published (StalkChain's page doesn't say how its wash-trade score is computed). Built for reading and sharing, not for following traders |
| Reading trades and holders on an explorer | Thorough, if you know how | Takes an hour per token, and the method stays in one person's head |

What none of them has, and CleanTape leads with: **both questions answered side by side for any Solana
token, each answer linked to the trades and holders behind it, a method and a scored validation set
published, and a daily page of the trending tokens that anyone can open and share.**

The submission says it in one line: "CleanTape checks whether a Solana token's trading is real and
whether its pools could absorb the big holders leaving, in two plain answers with the evidence linked,
built from scratch on CoinGecko's onchain data."

## What CleanTape is not

- **Not trading advice.** No buy, sell, watch or avoid, no price target, no score to rank tokens to
  trade. Its answers are CleanTape's own reading of public data.
- **Not an accusation engine.** It doesn't name scammers, insiders or wash traders, and it says when a
  pattern has an innocent explanation (market makers, arbitrage, locks, treasuries).
- **Not a contract audit.** It reports token info's mint and freeze authority as CoinGecko gives them,
  but doesn't read programs or simulate sells.
- **Not real time.** Today's tape is daily and checks are cached; each answer shows when it was made.
- **Not a wallet.** It never asks for a signature, a private key or a seed phrase, and stores an address
  only as long as its cache.
