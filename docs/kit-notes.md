# Builder Kit notes

The facts from Coingecko's Long Tail Builder Kit that affect CleanTape's code, in our own words, read
on Dec 6, 2026. Cloud sessions can't reach the kit's site, so this file is the copy Claude reads. The
source is the kit's agent file, https://faint-thicket-5vqq.here.now/KIT.md (open it in Pim's Chrome
for anything not here), and its pages: https://faint-thicket-5vqq.here.now/index.html and
https://faint-thicket-5vqq.here.now/resources/index.html.

## Dates

- Build window 1 to 15 Dec 2026. Submissions close **15 Dec, 23:59 UTC**. Winners announced 22 Dec.
- The free Analyst key is claimed through the access form (https://tally.so/r/4arjxO), which asks for
  the Superteam Earn profile, by 12 Dec, 23:59 UTC. It works until 31 Dec 2026.

## Auth

- Base URL `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`.
- Keep the key in `.env` as `COINGECKO_API_KEY`, commit an `env.example`, never commit the key. In a
  browser app, call the API from a server, never with the key in client code. A leaked key removes the
  entry.
- SDKs: TypeScript `@coingecko/coingecko-typescript`, Python `coingecko-sdk`. SDK method names follow
  the paths but aren't always predictable: check the SDK Examples block on each endpoint's docs page.
- Webhooks are not part of hackathon access. WebSocket is.

## Solana specifics

- Onchain network ID: `solana`. Wrapped SOL: `So11111111111111111111111111111111111111112`.
- Wallet endpoints support Solana. `/onchain/wallets/{address}/balances?networks=solana` returns a
  wallet's top 50 holdings by value with balance, price, value, 24h change and **pool liquidity**, native
  SOL included (address `11111111111111111111111111111111`). A null `value_usd` means the token couldn't
  be valued, as with look-alike tokens.
- Also: `/onchain/networks/solana/wallets/{address}/transfers` (token transfers),
  `/onchain/wallets/{address}/pnl?networks=solana` (realized and unrealized PnL per token),
  `/onchain/networks/solana/wallets/{address}/trades` (trade history), and
  `/onchain/networks/solana/tokens/multi/{addresses}` for logos.
- Megafilter's `no_honeypot` check isn't supported on Solana. The kit suggests `checks=good_gt_score`
  plus Token Info's `mint_authority`, `freeze_authority` and holder distribution.
- Top traders (Beta) cover only tokens created after 1 Sep 2023 and exclude stablecoins and wrapped
  native tokens.

## Endpoints most Solana builds use

| Need | Endpoint | Plan |
|---|---|---|
| Token price, 24h change, liquidity by address | `/onchain/simple/networks/{network}/token_price/{addresses}` | All |
| Token name, logo, GT Score, mint and freeze authority, holders | `/onchain/networks/{network}/tokens/{address}/info` | All |
| Token market data and top pools | `/onchain/networks/{network}/tokens/{address}` (`include=top_pools`) | All |
| Trending and new pools | `/onchain/networks/{network}/trending_pools`, `/new_pools` | All |
| Screen pools by liquidity, volume, age, checks | `/onchain/pools/megafilter` | Analyst+ |
| Pool candles | `/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` | All |
| Recent trades | `/onchain/networks/{network}/tokens/{address}/trades` | Paid |
| Top holders, holder history | `/onchain/networks/{network}/tokens/{address}/top_holders`, `/holders_chart` | Analyst+ |
| Top traders of a token | `/onchain/networks/{network}/tokens/{address}/top_traders` | Analyst+ |
| Wallet PnL, trades, balances, transfers | see Solana specifics above | Analyst+ |
| Coin prices and market data | `/simple/price`, `/coins/markets`, `/coins/{id}` | All |
| Price history | `/coins/{id}/market_chart`, `/market_chart/range` | All |
| Trending, gainers and losers | `/search/trending`, `/coins/top_gainers_losers` | All / Paid |
| News and insights | `/news`, `/insights` | Analyst+ |
| Category market caps | `/coins/categories` | All |

Not in the kit's table but checked in Coingecko's docs and changelog: pool trades by time range
(`/onchain/networks/{network}/pools/{pool}/trades/range`, Analyst+), anomalous-trade flags on the trades
endpoints (`include_anomalous`, `is_anomalous`, 20 Oct 2026), and liquidity events by pool (16 Oct
2026). Read each endpoint's page before using it. Full list:
https://docs.coingecko.com/reference/endpoint-overview

## The four reference recipes (learn from them, don't resubmit them)

Source: https://github.com/cg-growth/content/tree/main/hackathon-kits/long-tail-builder-kit, each in
`site/recipes/<slug>/`, with an `xray.json` that maps every UI element to its endpoints. Run locally
with `node dev/server.mjs` after copying `env.example` to `.env`. Reskinned recipes aren't considered
for prizes.

- **Consumer Apps, `consumer-wallet`**: wallet holdings priced from wallet balances, logos, token-info
  safety, wallet PnL.
- **AI Agents, `market-agent`**: news, insights and movers linked to a wallet's holdings, price moves
  since each headline.
- **Trading, `trading-screener`**: megafilter on Solana, then token info, top holders and top traders
  (with their wallet PnL) feed a signal score and a Buy / Watch / Avoid call. **Closest to CleanTape;
  stay clearly different** (`CLAUDE.md`, Status).
- **Analytics, `rwa-analytics`**: tokenized stocks on Solana, every issuer of one stock, issuer
  leaderboard, Solana pools per token.

## Rules that affect code

- Coingecko data must be a core part of the product; other APIs and data are fine.
- The project must use Solana: onchain data, a wallet connection, a transaction, a payment or a
  program.
- Working builds only, built during the hackathon.
- README: setup steps, an `env.example`, "How Coingecko API is used", "How Solana is used", and 2 to 4
  screenshots.
- Attribute Coingecko data wherever it's shown: https://brand.coingecko.com/resources/attribution-guide
- Scores, labels and decisions you compute are yours, not Coingecko fields. Say so in the UI.

## AI tooling the kit recommends

Coingecko Agent Skill, Coingecko MCP server, Docs MCP, Solana skill and Solana MCP server. CleanTape
vendors the two skills into `.claude/skills/` and lists the servers in `.mcp.json` (`docs/setup.md`).

## Solana Actions and Blinks (from solana.com, not the kit)

- `npm install @solana/actions`; `actions.json` at the site root, with `Access-Control-Allow-Origin: *`
  on GET and OPTIONS.
- Action routes answer OPTIONS with `Access-Control-Allow-Origin: *`, methods `GET,POST,PUT,OPTIONS`,
  and headers including `Content-Type, Authorization, Content-Encoding, Accept-Encoding`.
- GET returns `title`, `icon` (absolute URL), `description`, `label`; POST receives `account` and
  returns a base64 transaction.
- X only unfurls Blinks registered in Dialect's registry
  (https://docs.dialect.to/blinks/blinks-provider/blink-registry). Test on dial.to and the Blinks
  Inspector (https://www.blinks.xyz/inspector).
- Docs: https://solana.com/developers/docs/tools/actions.md

## Help

- Coingecko docs (with an AI assistant): https://docs.coingecko.com/ ; API support:
  support@coingecko.com
- Builders Telegram group: https://t.me/+uEoXo_kXpe84NjM9
