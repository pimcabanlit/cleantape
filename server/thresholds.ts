// The methodology's thresholds (docs/methodology.md, Thresholds), set once on the validation set on Dec 9
// (Phase 3, task 4). A change here changes that table in the same PR and bumps
// METHODOLOGY_VERSION, so a stored check made under other thresholds is never served as fresh;
// test/thresholds.test.ts reads the table and compares.

export const METHODOLOGY_VERSION = '2026-12-09.2';

/** Main pool: the least depth (USD) a pool needs to be the main pool. */
export const T_mainpool_depth = 10_000;
/** Sanity limits: a liquidity event worth more than this many times the pool's largest volume or reserve is dropped. */
export const T_event_sanity = 10;
/** The trade sample's pages and the liquidity removals' pages. */
export const T_pages = 4;
export const T_event_pages = 2;
/** Context: an established market's least depth (USD) and least age (days). */
export const T_established_depth = 250_000;
export const T_established_age = 30;
/** The trade sample: the least span (minutes) and the least number of trades before confidence drops. */
export const T_span = 15;
export const T_sample_min = 100;
/** A6: a micro-trade is under this (USD); the share that earns the "mostly micro-trades" line. */
export const T_micro = 5;
export const T_micro_share = 0.7;
/** A7: round-trip wallets. */
export const T_rt_min = 20;
export const T_rt_count = 0.2;
export const T_rt_price = 0.02;
/** A9: order-splitting wallets. */
export const T_split_min = 20;
export const T_split_oneway = 0.9;
/** Activity rules. */
export const T_few = 0.5;
export const T_spread = 0.3;
export const T_traders = 200;
/** The turnover line. */
export const T_turnover = 20;
/** Exit rule 1. */
export const T_pulled = 0.8;
export const T_empty = 1_000;
/** Exit rules 2 and 3. */
export const T_thin = 2;
export const T_deep = 0.5;
export const T_deep_one = 0.1;
