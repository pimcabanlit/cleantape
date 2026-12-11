# The forward test

CleanTape's validation set (`docs/validation.md`) grades tokens chosen by hand, after the fact. The forward
test grades tokens nobody chose: every token on the production site's daily tape, whose list comes from
CoinGecko's trending pools. Each day's calls are copied into this repo, unchanged, before anyone can know
what happens next. The way they will be graded is written here first, on Dec 9, before the first grade.

This file is the pre-registration. Once committed, its rules don't change. If one turns out to be wrong,
the change is added under "Changes" with its date, and the result is shown both ways.

## What is locked

`forward-test/<day>.json` holds one day's tape as production served it at `/api/tape/<day>`: for each
token its rank, mint, the pool the tape read, the DEX, the 24-hour volume, both answers with their
confidence, and the exit ratio (E4, methodology). It also records when the tape was made, the methodology
version that made it, and when it may be graded.

- The tape is made by the production site's cron (00:00 UTC, with a retry at 01:00, `vercel.json`).
  Dec 9's, the first in production, was made at 11:27 UTC.
- Each lock is copied from the production API the same day and committed at once. GitHub records when the
  commit was pushed. The answers themselves are stored in the database with the time they were made, and
  CleanTape has no way to edit a stored answer.
- A lock file never changes after it is committed. `test/forward-test.test.ts` holds each file's SHA-256
  and fails if one is edited.
- A later methodology change does not regrade an earlier day. Each day is graded on the calls it made.

| Day | Tokens | Exit: thin / tight / deep | Activity: few wallets / mixed / spread | Methodology | SHA-256 of the lock |
| --- | --- | --- | --- | --- | --- |
| Dec 9 | 19 | 14 / 5 / 0 | 1 / 2 / 16 | 2026-12-09.1 | `4e011cfb4d88401bdad59efe291476171b28f453f1c36005698b55b790881495` |
| Dec 10 | 20 | 15 / 5 / 0 | 0 / 2 / 18 | 2026-12-09.2 | `fe5df8a92f3cc4757b8e3e58b17e521ccc7955ed152fbb97fe9b8d2f5933c2af` |
| Dec 11 | 20 | 12 / 4 / 0, 4 unanswered | 1 / 3 / 16 | 2026-12-09.2 | `23f636a69f71011f4d02f1a58943c0c97febe7d8508c4aa2ffab1e0c85c19a13` |

Dec 11 is the first lock with exits left unanswered. QEPE, bob and SHRINCS had no top holders returned, so
no market buyers were counted: production shows their exit ratio as 0, and the lock records it as `null`,
as the rule below says ("Tokens without an exit ratio"), so they are left out of the primary test.
DEADFRESH had 2 top holders returned, too few for a label, but 1 market buyer and its depth, so its ratio
(0.14) is kept as production served it: the rule leaves out only tokens with no buyers or no depth.

## Which days count

The test is the tapes of **Dec 9, 10 and 11**, each graded 72 hours after it was made, so the last grade
is ready by Dec 14. Later tapes are locked and graded the same way, but they are shown apart and are not
part of this test's result: choosing after the fact which days to include is how a test gets bent.

## The outcome

One number per token: **the change in the token's US dollar price over the 72 hours after its tape**, in
the pool the tape read.

- Source: CoinGecko's pool OHLCV (`GET /onchain/networks/solana/pools/{pool}/ohlcv/hour`, read
  through `server/coingecko.ts`), with `aggregate=1`, `currency=usd`, `token=<the mint>`,
  `include_empty_intervals=true`, `limit=100` and `before_timestamp` just past the end. One call per token.
- Start: the close of the last whole hour before the tape was made (for Dec 9, the 10:00 to 11:00 UTC
  candle's close).
- End: the close of the hour candle exactly 72 hours after the start candle.
- Collapse: an end price more than 50% below the start.
- Also recorded, not tested: the deepest fall in the window (the lowest low against the start).
- A pool that stopped trading has its gaps filled with its last close, as CoinGecko fills them; that is
  said next to the token. A token whose OHLCV can't be read is left out and named.

## What would count as support

Trending memecoins often fall, whatever CleanTape says, so the test compares tokens with each other, not
with zero.

1. **Primary.** The higher a token's exit ratio, the more its price falls. Measured by Spearman's rank
   correlation between the exit ratio and the 72-hour change, across every graded token of the three days.
   Support means a negative correlation with a one-sided p-value under 0.05, from 10,000 random shuffles of
   the outcomes (seed 20261209). Otherwise the result is "no clear link yet", shown with its numbers.
2. **Secondary.** The share of tokens called thin that collapse, against the share of the rest (tight and
   deep). Reported as counts with a one-sided Fisher exact p-value. With about three times as many thin
   tokens as others, this comparison is weak, and is said to be.
3. **Activity, described only.** Dec 9 has 3 tokens not called "spread", too few to test. Their 72-hour
   change is shown next to the rest, with no claim.

Tokens without an exit ratio (no market buyers counted, or no depth) are left out of the primary test and
named. The result is published whatever it shows, on the Method page and the front page, with the lock
files and the grading script linked.

## What it can't show

- Three days of one market's trending tokens is a small sample. A link here is evidence, not proof, and
  no link here doesn't mean the exit ratio is useless.
- Price falls have many causes. The exit ratio describes holdings against depth; it doesn't predict who
  sells or when.
- The grade reads one pool's price. A token that moved its trading to another pool is graded on the pool
  the tape read, and that is said next to it.

## How it is graded

- `shared/forward-test.ts` holds the rules above as code: the window, one token's grade, Spearman's
  correlation, the shuffled p-value, Fisher's test and the result. `test/forward-grade.test.ts` checks
  each on hand-made numbers.
- Each counted token's candles are recorded as CoinGecko returned them in
  `forward-test/ohlcv/<day>/<mint>.json`, once its 72 hours have passed.
- `npx tsx scripts/forward-result.ts` computes `forward-test/result.json` from the locks and the
  recordings, and `test/forward-result.test.ts` fails while the two differ. The pages show that file.

## Locks on Bitcoin

Added Dec 10 as Solana memos, and changed on Dec 11, before any grade, to OpenTimestamps; neither changes
a rule above. The memos would have needed a funded Solana wallet, and Pim chose not to buy SOL for them.

Each lock has a proof next to it, `forward-test/<day>.json.ots`, made with
[OpenTimestamps](https://opentimestamps.org): the lock's SHA-256 is sent to public calendar servers, which
put it, with many others, into a Bitcoin transaction. Once that transaction is in a block, the proof
leads from the file's hash to the block, whose time doesn't depend on this repository, on GitHub or on
CleanTape. So anyone can check that a lock existed before its 72 hours ran out, and so before its outcome.

- To check one: on opentimestamps.org, drop the `.ots` file, then the lock it names. Or, with the
  OpenTimestamps client, `ots verify forward-test/<day>.json.ots` (it asks a Bitcoin node).
- A proof is first only "pending": the calendars have the hash but Bitcoin doesn't yet. It is upgraded
  with `ots upgrade forward-test/<day>.json.ots` a few hours later, and the upgraded file committed. An
  upgrade adds the path to the block; it changes nothing about the lock.
- `test/forward-test.test.ts` checks that each lock has a proof, and that the proof is for exactly that
  file's SHA-256, the one pinned above.

All three proofs were sent to three calendars (alice and bob at opentimestamps.org, finney at
eternitywall.com) on Dec 11, at about 01:40 UTC: after their tapes, and before the first window closes
(Dec 12, 11:28 UTC).

| Day | Grading window closes (UTC) | Bitcoin block | Block time (UTC) |
| --- | --- | --- | --- |
| Dec 9 | Dec 12, 11:28 | [979,626](https://mempool.space/block/000000000000000000001758f84e8c6cbd025db301f05fea436ffe56c34f7f57) | Dec 11, 01:53 |
| Dec 10 | Dec 13, 00:18 | [979,626](https://mempool.space/block/000000000000000000001758f84e8c6cbd025db301f05fea436ffe56c34f7f57) | Dec 11, 01:53 |
| Dec 11 | Dec 14, 00:18 | [979,626](https://mempool.space/block/000000000000000000001758f84e8c6cbd025db301f05fea436ffe56c34f7f57) | Dec 11, 01:53 |

The proofs were upgraded on Dec 11 at about 06:45 UTC with the alice calendar's answers, which reach
Bitcoin block 979,626, mined at 01:53:17 UTC on Dec 11: before every grading window closes. Each proof's
path ends at that block's Merkle root (`0021b71d…0e9610fd`, as mempool.space shows it), checked when the
proofs were upgraded. The bob and finney attestations are still pending in the files; one Bitcoin
attestation is enough to check a proof.

## Changes

- **Dec 9, before any grade:** the candles are read through the claude.ai CoinGecko connector, on the same
  API and plan as `server/coingecko.ts`, and recorded as received, instead of through the module. The
  module runs only where the key is (Vercel, or Pim's machine), and reading through it would mean a
  production route or a run on Pim's machine for each day. The request is the one described under "The
  outcome".
- **Dec 11, before any grade:** the result is also shown while it is incomplete, because Pim submits on
  Dec 13 (travelling on Dec 15). From Dec 13 the Method page and the front page show the result of the
  days graded so far (Dec 9 and 10), labelled interim, with the days still to come named. Dec 11's grade on
  Dec 14 makes it final. Nothing else changes: the same three days, the same tests and the same threshold,
  and the interim result is never presented as the final one.
