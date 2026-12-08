# Validation recordings

Recorded CoinGecko responses for the tokens in [docs/validation.md](../../../docs/validation.md). The tests
score these files; no test calls the live API (`CLAUDE.md`, REVIEW.md rule 2).

## Layout

One folder per token, `<symbol>-<first 4 characters of the mint>`:

| File | What it holds |
| --- | --- |
| `recording.json` | The token, its mint and main pool, when it was recorded and how, and for each call its file, endpoint, parameters, HTTP status and time taken. Recordings made by the script also give each call's path and the trade window |
| `tokenInfo.json` | `GET /onchain/networks/solana/tokens/{mint}/info` |
| `tokenPools.json` | `GET /onchain/networks/solana/tokens/{mint}/pools`, page 1, with `base_token,quote_token,dex` |
| `pool.json` | `GET /onchain/networks/solana/pools/{main pool}` with `include_volume_breakdown`, `include_composition` |
| `pools.json` | `GET /onchain/networks/solana/pools/multi/{up to 20 pools}` with `include_composition` |
| `trades[-n].json` | `GET /onchain/networks/solana/pools/{main pool}/trades/range` over the window in `recording.json` (the last 24 hours since the Dec 8 change; the last hour before it), 300 a page, `include_anomalous`, at most 4 pages, newest first |
| `topTraders.json` | `GET /onchain/networks/solana/tokens/{mint}/top_traders`, `traders: 'max'`, `include_address_label` |
| `topHolders.json` | `GET /onchain/networks/solana/tokens/{mint}/top_holders`, `holders: '40'`, `include_pnl_details` |
| `holdersChart.json` | `GET /onchain/networks/solana/tokens/{mint}/holders_chart`, 7 days |
| `liquidityRemovals[-n].json` | `GET /onchain/networks/solana/pools/{pool}/liquidity_events`, `kind: 'remove'`, 50 a page, at most 2 pages, for the main pool and up to two more PumpSwap pools |

A file holds the response body as received (`data`, and `included` or `meta` where the endpoint sends
them). A call that failed holds `{ "status": <HTTP status>, "error": <the error body> }` instead, so a
`400` "not tracked for this DEX" is recorded as itself.

No headers are kept, and no request ever carried the key in a file: the Dec 8 recordings were made through
the claude.ai CoinGecko connector, which holds the key on CoinGecko's side. Everything here is public
onchain data (token, pool, trade and holder addresses as CoinGecko publishes them).

## Recording through the module

Tokens 1, 2 and 7 to 11 are recorded by `npm run record:validation` (`scripts/record-validation.ts`, the
list in `scripts/validation-tokens.json`, each token's main pool picked as a check picks it), on a machine whose git-ignored `.env` holds the key. The script
runs the CleanTape CoinGecko module against a throwaway in-memory Postgres, wraps its fetch to keep each
response body as received, keeps no header, and stops without writing if any recorded text contains a
`CG-`-shaped string (every CoinGecko key has that shape). About 12 calls a token. `test/fixtures.test.ts` checks every folder here.

