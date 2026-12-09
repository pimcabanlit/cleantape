// The constants in docs/data-dictionary.md ("Limits" and "Cache times"). A change here changes that page
// in the same PR; test/limits.test.ts reads the page and compares.
export { SEARCH_MAX_CHARS } from '../shared/validate.js';

export const CG_TIMEOUT_MS = 15_000;
export const CG_CONCURRENCY = 4;
export const ROUTE_BUDGET_MS = 25_000;
export const TAPE_BUDGET_MS = 240_000;
export const TRADE_PAGES_MAX = 4;
export const TRADES_PER_PAGE = 300;
export const EVENT_PAGES_MAX = 2;
export const EVENTS_PER_PAGE = 50;
export const TOKEN_POOLS_MAX = 20;
/** Never 'max', which returned 10 holders on Dec 6. */
export const TOP_HOLDERS = '40';
export const WALLET_TOKENS_MAX = 10;
/** The wallet check starts no new token after this; calls still in flight are cut WALLET_IN_FLIGHT_MS later. */
export const WALLET_BUDGET_MS = 40_000;
export const WALLET_IN_FLIGHT_MS = 15_000;
export const WALLET_HOLDINGS_PER_PAGE = 100;
export const EVIDENCE_MAX = 60;
export const NAME_MAX_CHARS = 64;
export const SYMBOL_MAX_CHARS = 16;
export const CACHE_KEEP_EXPIRED_HOURS = 48;
export const CACHE_WALLET_MINUTES = 10;
export const CHECK_FRESH_MINUTES = 15;
/** How often the monthly stop reads CoinGecko's own count from /key. */
export const KEY_USAGE_EVERY_MINUTES = 60;

/** Every CoinGecko endpoint the module calls, by its module function's name. */
export const ENDPOINTS = [
  'trendingPools',
  'search',
  'tokenInfo',
  'tokenPools',
  'pool',
  'pools',
  'trades',
  'topTraders',
  'topHolders',
  'holdersChart',
  'liquidityRemovals',
  'walletBalances',
  'keyUsage',
] as const;
export type Endpoint = (typeof ENDPOINTS)[number];

/** How long each endpoint's answer is kept in cg_cache (data dictionary, Cache times). */
export const CACHE_MINUTES: Record<Endpoint, number> = {
  trendingPools: 60,
  search: 60,
  tokenInfo: 360,
  tokenPools: 30,
  pool: 10,
  pools: 10,
  trades: 10,
  topTraders: 60,
  topHolders: 60,
  holdersChart: 360,
  liquidityRemovals: 30,
  walletBalances: CACHE_WALLET_MINUTES,
  keyUsage: 60,
};
