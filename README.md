# CleanTape

An entry in the **Long Tail** hackathon by Coingecko API and Superteam Earn, Analytics, Data & Media
track. CleanTape reads Coingecko's market and onchain data for Solana tokens and shows whether a
token's trading activity and liquidity are what they seem.

CleanTape answers two plain questions about any Solana token, with the evidence linked:

1. **Is the trading real?** Does the volume come from many people, or mostly from a few wallets?
2. **Could the big holders get out?** Could the token's pools absorb its top holders selling?

Every morning **Today's tape** checks the day's trending Solana tokens and ranks them by how concentrated
their trading is.

**Status (Dec 9):** the token check (`/token/:mint`) and Today's tape (`/`) are built; the wallet check
and sharing come next (`docs/build-plan.md`).

## How CleanTape differs

| Tool | Its question | CleanTape |
| --- | --- | --- |
| Screeners (DEX Screener, Birdeye, GeckoTerminal) | Show volume, trades, holders and liquidity as numbers | Says what the numbers mean: who is trading, and whether the pools could absorb the holders |
| Token safety checkers (RugCheck and similar) | Check the contract: who can mint or freeze, the LP lock, top-holder share | Reads the market itself: the trades, and the holders' positions against every pool's depth |
| Holder scanners (QuantumOrb and similar) | Who really holds a new memecoin, ending in a score and a verdict | Reads the trading as well as the holders, sets market makers and arbitrage aside, and gives two answers with evidence instead of a verdict |
| Trader data for AI assistants (StalkChain and similar) | What tracked traders bought and made; a quote for your own sale | Asks whether the top holders' exit fits the pools, the risk to everyone holding, on a public page with no account |
| The Builder Kit's `trading-screener` recipe | Scores tokens and ends in Buy / Watch / Avoid | No trade call, a different question, no shared code |

What CleanTape adds to all of them:

- **Evidence, not verdicts.** Each answer links to the trades and holders behind it on Solscan, and never
  calls a token or a wallet anything.
- **A published method, scored.** Every formula is in `docs/methodology.md`, and `docs/validation.md`
  shows what CleanTape said about known tokens (rugged, wash-traded, healthy) and whether it was right:
  14 of 17 answers on Dec 9.
- **A page people read every day.** Today's tape is free and needs no sign-in or wallet.
- **No buy or sell call**, ever. Labels are CleanTape's own reading of public data, not financial advice.

CleanTape is built from scratch during the hackathon (from 1 Dec 2026). It is not based on the Long
Tail Builder Kit recipes.

## For contributors and coding agents

- Start with `CLAUDE.md` (rules and decisions) and `docs/setup.md` (accounts, keys and tools).
- Never commit a key. Copy `env.example` to `.env` and fill it in locally.

## Sections the submission needs (filled in as the app is built)

- Setup steps
- How Coingecko API is used
- How Solana is used
- Screenshots (2 to 4)

Data by Coingecko API.
