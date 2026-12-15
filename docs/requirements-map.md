# Requirements map

Every Long Tail listing rule and judging criterion that applies to CleanTape, against what is built.
**Update a row when its status changes**, in the same PR as the change.

Source: the [Analytics, Data & Media listing](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data)
as saved in [hackathon_facts](https://claude.ai/artifact/PJjCm7Q1kfZhxMDxejrBCA), the
[hackathon page](https://superteam.fun/earn/hackathon/long-tail) and the Builder Kit
([kit-notes.md](kit-notes.md)), read on Dec 6, 2026. The listing is the authority; this is a working
summary. Where the listing and the kit differ on a date, the stricter one is planned for. Statuses
checked on Dec 11.

| Status | Meaning |
| --- | --- |
| **Not started** | Planned, no work yet |
| **In progress** | Work started, not yet shown working on a preview deploy |
| **Implemented** | Works on the live site (or, for submission items, done) |
| **Not planned** | Deliberately out of scope |
| **Blocked** | Waiting on something outside the work |

## Key dates

The listing uses UTC; Manila is 8 hours ahead.

| Milestone | UTC | Manila |
| --- | --- | --- |
| Build window opens | Tue Dec 1 | Tue Dec 1, 8:00 AM |
| Last day to claim the free Analyst key | Sat Dec 12, 23:59 | Sun Dec 13, 7:59 AM (claimed Dec 6) |
| Feature freeze (CleanTape's own) | Sat Dec 12, end of day | Sat Dec 12, end of day (moved Dec 11: Pim travels on Dec 15) |
| **Submissions close** | **Tue Dec 15, 23:59** | **Wed Dec 16, 7:59 AM**. Target: submit **Sun Dec 13, evening Manila** (by about 9 PM, 13:00 UTC), since Pim travels on Dec 15 (decided Dec 11) |
| Winners announced | by Tue Dec 22 | by Tue Dec 22 or Wed Dec 23 |
| The free Analyst key stops working | Thu Dec 31 | Thu Dec 31 or Fri Jan 1, 2027 |
| Winners send their CoinGecko account email (plan prizes) | within 14 days of Dec 22 | by about Tue Jan 5, 2027 |

Overnight (Netlify Unwrapped) is due Tue Dec 15, 3:59 PM Manila, and has Pim's attention first until it
is submitted ([build-plan.md](build-plan.md)).

## What to build (listing, Requirements and Not considered)

| Requirement | Status | How CleanTape meets it | Phase |
| --- | --- | --- | --- |
| A working product, not slides, mock-ups or a concept video | Implemented | The live site: Today's tape, the token check, the wallet check, sharing, the method and scorecard ([concept.md](concept.md)) | 2 to 5 |
| Built during the hackathon (from Dec 1) | Implemented | Repo `pimcabanlit/cleantape` created Dec 6; the commit history shows it; the README says so | — |
| Fits the track: people mainly read what it produces | Implemented | Today's tape is a daily page people read and share; each token check is a short read with its evidence ([concept.md](concept.md)) | 4 |
| CoinGecko API data at the core, used meaningfully | Implemented | Every answer is computed from CoinGecko's onchain data: pool data with the volume breakdown, trades by time range, top holders, top traders, liquidity events, holders chart, token info, trending pools, wallet balances. No other market data source ([build-plan.md](build-plan.md), Phase 3) | 2, 3 |
| Uses Solana | Implemented | Solana onchain data throughout, and a read-only wallet check (paste an address or connect a Solana wallet, nothing to sign). A Blink is the first stretch goal | 3, 4, 6 |
| Not a template, starter or Builder Kit recipe with a new skin | Implemented | Built from scratch; answers a different question from `trading-screener` with no trade call, its own look and no shared code; the README says so and links to how it differs from screeners, safety checkers, holder scanners such as QuantumOrb and trader data such as StalkChain ([concept.md](concept.md), Positioning) | all |
| No leaked API keys | Implemented | The key lives only in Pim's local `.env` and the host's server-side env vars; the secret-blocking hook, gitleaks in CI, deny rules; a full-history scan clean on Dec 11 (`CLAUDE.md`, Guardrails) | 1, 7 |
| No fabricated results | Implemented | Every number comes from code over CoinGecko data; demo or sample states say so; expected answers written before results (REVIEW.md) | 3 |
| One project, one track | Implemented | Entered in Analytics, Data & Media only | — |
| Attribution wherever CoinGecko data is shown | Implemented | "Data by CoinGecko API" on every page, share card and embed, following the attribution guide | 2, 4 |
| Key terms: own project only, no sharing or reselling data, no working around rate limits | Implemented | One key, server-side only; the site shows CleanTape's computed answers, not raw data feeds for download; caps keep it inside 500 calls a minute | 2, 5 |

## Who can enter (listing, Eligibility)

| Requirement | Status | Note |
| --- | --- | --- |
| Individuals and teams worldwide, subject to Superteam Earn's terms and CoinGecko's regional eligibility | Implemented | Pim enters solo from the Philippines; to confirm against CoinGecko's excluded-countries list before submitting |
| An existing project only with a separate feature built from Dec 1 | — | Not applicable: CleanTape is new |
| A team may enter several tracks with different projects | — | One project, one track. Overnight and Unwrap are other hackathons |

## Submission (listing, What to submit)

| Field | Status | Value or plan |
| --- | --- | --- |
| Link to the live app | Implemented | https://cleantape.vercel.app, public, no sign-in |
| Public GitHub repo | Implemented | `pimcabanlit/cleantape`, public; the full-history gitleaks scan is clean (Dec 11) |
| Demo video, at most 3 minutes, viewable by anyone with the link | Implemented | https://youtu.be/aEaOzP3TRuQ (2:58, unlisted on YouTube), linked at the top of the README and in its "For judges" table |
| README: setup steps and `.env.example` with no real keys | Implemented | `env.example` with empty values; the README's "Run it yourself" |
| README: "How Coingecko API is used" | Implemented | Each endpoint, what it feeds, its cache time |
| README: "How Solana is used" | Implemented | Onchain data for Solana tokens and pools; CoinGecko's Solana wallet data; the read-only wallet connect |
| README: two to four screenshots or GIFs | Implemented | Today's tape, a token check, the wallet check, a share card |
| Anything else (docs) in the repo | Implemented | `docs/`, including the method, the validation results and the forward test; the README's "For judges" table maps each criterion to its evidence |
| Submitted on the listing before the deadline | Implemented | Submitted Mon Dec 14, 10:28 AM Manila (02:28 UTC), on the Analytics, Data & Media listing only |

## Judging

Six criteria, and the track's own lens. Places go only to projects that meet the bar, and each project
can win one prize.

| Criterion | What judges look for | Status | How CleanTape answers it |
| --- | --- | --- | --- |
| Usefulness | A real problem for a specific user; would someone use it next week? | Implemented | Anyone looking at a trending Solana token asks whether its volume is real and whether they could get out; Today's tape is worth opening daily, and the wallet check is about the tokens you hold |
| CoinGecko data at work | The data drives the product, and it's used well | Implemented | Eleven onchain endpoints, each answering part of a question; matching windows from one response; trades by time range with their evidence; a cache per endpoint so the free key lasts |
| Execution | It works end to end, and a judge can run it from the README | Implemented | Fixtures-first tests, a preview deploy per PR, every page checked in each state, a README a fresh clone runs from (checked Dec 11); a fresh-visitor test on Dec 15 |
| Solana integration | Meaningful use of Solana: onchain data, wallets, payments, programs, Actions or Blinks | Implemented | Solana pools, trades and holders throughout, with Solscan links as evidence; a wallet check by address (CoinGecko's Solana wallet data) or read-only connect |
| Design and demo | Clear UX and a clear 3-minute story | Implemented | Two plain answers first, the detail after; a look chosen from three directions on Dec 8, Night chart (`look-and-feel.md`); the walkthrough scripted before the video; the 3-minute video (https://youtu.be/aEaOzP3TRuQ) |
| Track lens: original and accurate, and would people share it? | — | Implemented | Original: the trading behind the volume and the holders against the depth, with market buyers apart. Accurate: published thresholds checked on a validation set with deep controls that must not be flagged (14 of 17 right), and a forward test with each day's lock timestamped in Bitcoin, interim on the site from Dec 13 and final on Dec 14. Shareable: a daily tape and a card per check |

## Prizes

The track pays $27.31k in total value: 1st $3,000 USDC and a one-year Lite plan, 2nd $2,000 and Lite,
3rd $1,250 and Lite, 4th and 5th an Analyst plan each. Only the USDC is cash; plans are applied to the
winner's own CoinGecko account by Jan 15, 2027.

## Beyond the brief

Things the judges did not ask for, built because they make an analytics answer safe to trust and share:

| Item | Status | Where |
| --- | --- | --- |
| A validation set with expected answers written before results, scored and published | Implemented | `validation.md`; build plan, Phase 1 task 2 and Phase 3 task 4 |
| Confidence that drops by published rules when data is missing; missing never shown as zero | Implemented | `methodology.md`; build plan, Phase 3 task 3 |
| Wallets that didn't buy on the market shown apart, never called insiders | Implemented | `methodology.md`; build plan, Phase 3 task 2 |
| Evidence links on every answer (trades, holders, liquidity events on Solscan) | Implemented | Build plan, Phase 4 task 1 |
| Stays readable after the key ends on Dec 31, with each result's date | Implemented | `architecture.md`; build plan, Phase 5 task 1 |
| A read-only wallet check that never asks for a signature, with a privacy note | Implemented | Build plan, Phase 4 task 3 |

## Gaps to close

In order of risk to the submission:

1. **Accuracy.** The validation set and its expected answers come before any scoring code (Phase 1,
   task 2). A deep control flagged would undercut the track's lens.
2. **Overlap with `trading-screener`.** The look, the question and the README must make the difference
   plain to a judge in seconds.
3. **One builder, two entries.** Overnight ships first; CleanTape's launch and video are on Dec 15, with
   the night to Dec 16, 7:59 AM as buffer only.
4. **Free plans during judging.** Caps and caches must hold Vercel Hobby, Neon Free and the key's 500k
   calls a month through Dec 31 (Phase 5).
