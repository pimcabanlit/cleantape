// The exit answer: could the pools absorb the big holders leaving? (docs/methodology.md, The exit
// answer). Pure functions over the CoinGecko module's results: no call, no clock, no database. Holder
// addresses and labels are CoinGecko's, untrusted: they are compared and passed through, never read.
import type { CgResult, HoldersChart, LiquidityEvent, Paged, Pool, Pools, TokenPools, TopHolder } from '../coingecko.js';
import { T_deep, T_deep_one, T_empty, T_event_sanity, T_mainpool_depth, T_pulled, T_thin } from '../thresholds.js';
import { capEvidence, confidenceFrom, coverageOf, isStale, missingInputs, num, ratio, usable, type Confidence, type Coverage, type Evidence, type Gap, type Line, type Signal } from './common.js';
import { depthOf, pickMainPool } from './market.js';

/** Each signal's name and formula, word for word as methodology.md's table has them (a test compares). */
export const EXIT_SIGNALS = {
  E1: {
    name: 'Holders counted',
    formula:
      'Top 40 holders, minus any labelled `LP` or `Pool Authority`, any address equal to one of the token\'s pool addresses, and the burn address `1nc1nerator11111111111111111111111111111111`',
  },
  E2: { name: 'Market buyers', formula: 'Counted holders with a buy count of at least 1' },
  E3: { name: "Wallets that didn't buy on the market", formula: 'Counted holders with no buy history' },
  E4: { name: 'Exit ratio', formula: "E2's total value ÷ the depth of all the token's pools" },
  E5: { name: 'The same for the top 10', formula: "The 10 largest market buyers' value ÷ depth" },
  E6: { name: 'The largest market buyer', formula: 'Its value ÷ depth, and its share of supply' },
  E7: { name: 'Locked liquidity', formula: "The exit pool's `locked_liquidity_percentage`" },
  E8: {
    name: 'Liquidity removed',
    formula:
      "Sum of removals in the last 7 days ÷ (that sum + current reserve), exit pool, each removal valued at twice its other side (SOL, USDC)",
  },
  E9: { name: 'Holder growth', formula: 'Holders now ÷ holders 7 days ago' },
} as const;

export const BURN_ADDRESS = '1nc1nerator11111111111111111111111111111111';
/** Labels CoinGecko gives accounts that belong to a pool (seen on Dec 8: `LP`, `Pool Authority`). */
const POOL_LABELS = new Set(['lp', 'pool authority']);
/** Rule 1's "after having been at least 10 times that" (methodology, The exit answer: Rules). */
const EMPTY_BEFORE = 10;
const WEEK_MS = 7 * 86_400_000;

export type ExitLabel = 'thin' | 'tight' | 'deep';

export interface ExitInput {
  mint: string;
  tokenPools: CgResult<TokenPools>;
  /** Every pool of the token in one call, with composition. */
  pools: CgResult<Pools> | null;
  /** The exit pool's data (with composition), for E7, E8 and rule 1. */
  pool: CgResult<Pool> | null;
  topHolders: CgResult<TopHolder[]> | null;
  holdersChart: CgResult<HoldersChart> | null;
  /** The exit pool's liquidity removals, newest first. `not_tracked` on most DEXes besides PumpSwap. */
  removals: CgResult<Paged<LiquidityEvent>> | null;
  now: Date;
}

export interface Holder {
  address: string;
  value: number;
  /** Share of supply, 0 to 1. */
  supply: number | null;
  buys: number | null;
  unrealizedPnl: number | null;
}

export interface Removal {
  tx: string;
  at: string;
  /** Twice the other side's value: comparable with a reserve. */
  usd: number;
  /** CoinGecko's own `volume_in_usd`, or null when it failed the sanity limit. */
  stated: number | null;
}

export interface ExitSignals {
  E1: Signal<{ counted: number; returned: number; removed: { pool: number; burn: number } }>;
  E2: Signal<{ count: number; value: number | null; unrealizedPnl: number | null }>;
  E3: Signal<{ count: number; value: number | null; shareOfCounted: number | null }>;
  E4: Signal;
  E5: Signal;
  E6: Signal<{ ratio: number; supply: number | null }>;
  E7: Signal;
  E8: Signal<{ share: number; removedUsd: number; events: number }>;
  E9: Signal;
}

export interface ExitAnswer {
  answer: 'exit';
  mint: string;
  /** The pool rule 1, E7 and E8 read: the main pool, or when every pool is empty, the one that held the most. */
  exitPool: string | null;
  label: ExitLabel | null;
  lines: Line[];
  confidence: Confidence;
  gaps: Gap[];
  /**
   * The depth of all the token's pools (USD), how much of it was estimated from half the reserve, and how
   * many pools had their depth cut to their smaller side by the sanity limit.
   */
  depth: { usd: number | null; estimatedShare: number | null; pools: number; capped: number };
  signals: ExitSignals;
  evidence: Evidence[];
  /** What each input was: status, freshness, fetch time, cache key, and the removals' pages. */
  coverage: Coverage;
}

// ---------------------------------------------------------------------------------------------- inputs

type PoolItem = TokenPools['data'][number];

/**
 * The exit pool: the main pool (methodology, Conventions), or when no pool holds anything or traded, the
 * pool with the largest reserve, then the most 24-hour volume, then the first listed: a drained token's
 * only pool is the one to read.
 */
export function pickExitPool(pools: TokenPools['data']): string | null {
  const main = pickMainPool(pools);
  if (main) return main.address;
  if (pools.length === 0) return null;
  const score = (p: PoolItem) => [num(p.attributes.reserve_in_usd) ?? 0, num(p.attributes.volume_usd?.h24) ?? 0] as const;
  return pools.reduce((best, p) => {
    const [r, v] = score(p);
    const [br, bv] = score(best);
    return r > br || (r === br && v > bv) ? p : best;
  }).attributes.address;
}

/** The depth of all the token's pools: each pool's other side from its composition, or half its reserve. */
export function allPoolsDepth(pools: Pools | null, mint: string): ExitAnswer['depth'] {
  let total = 0;
  let estimated = 0;
  let capped = 0;
  let counted = 0;
  for (const p of pools?.data ?? []) {
    const d = depthOf(p as unknown as Pool['data'], mint);
    if (d.usd === null) continue;
    counted += 1;
    total += d.usd;
    if (d.from === 'half_reserve') estimated += d.usd;
    if (d.from === 'smaller_side') capped += 1;
  }
  if (counted === 0) return { usd: null, estimatedShare: null, pools: 0, capped: 0 };
  return { usd: total, estimatedShare: total > 0 ? estimated / total : null, pools: counted, capped };
}

/** E1: the top holders minus pool accounts (by label or address) and the burn address. */
export function countHolders(holders: TopHolder[], poolAddresses: ReadonlySet<string>): { counted: Holder[]; removed: { pool: number; burn: number } } {
  const counted: Holder[] = [];
  const removed = { pool: 0, burn: 0 };
  for (const h of holders) {
    const r = h as unknown as Record<string, unknown>;
    const address = typeof r.address === 'string' ? r.address : '';
    const label = typeof r.label === 'string' ? r.label.trim().toLowerCase() : '';
    if (address === BURN_ADDRESS) {
      removed.burn += 1;
      continue;
    }
    if (POOL_LABELS.has(label) || poolAddresses.has(address)) {
      removed.pool += 1;
      continue;
    }
    const value = num(r.value);
    if (!address || value === null || value < 0) continue;
    const pct = num(r.percentage);
    counted.push({ address, value, supply: pct === null ? null : pct / 100, buys: num(r.total_buy_count), unrealizedPnl: num(r.unrealized_pnl_usd) });
  }
  return { counted, removed };
}

const isBuyer = (h: Holder) => h.buys !== null && h.buys >= 1;

/** Parses the removals in the 7 days before `now`, valuing each at twice its other side. */
export function parseRemovals(paged: Paged<LiquidityEvent> | null, mint: string, now: Date): { removals: Removal[]; dropped: number; suspect: number } {
  const removals: Removal[] = [];
  let dropped = 0;
  let suspect = 0;
  for (const e of paged?.items ?? []) {
    const a = e.attributes as unknown as Record<string, unknown>;
    const at = typeof a.block_timestamp === 'string' ? Date.parse(a.block_timestamp) : NaN;
    if (Number.isNaN(at) || at < now.getTime() - WEEK_MS || at > now.getTime()) continue;
    const otherIsQuote = a.base_token_address === mint;
    const amount = num(otherIsQuote ? a.quote_token_amount : a.base_token_amount);
    const price = num(otherIsQuote ? a.quote_token_price_in_usd : a.base_token_price_in_usd);
    if (amount === null || price === null || amount < 0 || price <= 0) {
      dropped += 1;
      continue;
    }
    const usd = 2 * amount * price;
    const stated = num(a.volume_in_usd);
    // Sanity limit: a stated value far above what the other side says can't be true (QUANTONK, Dec 6).
    const sane = stated !== null && stated >= 0 && stated <= T_event_sanity * Math.max(usd, 1);
    if (!sane) suspect += 1;
    removals.push({ tx: typeof a.tx_hash === 'string' ? a.tx_hash : '', at: new Date(at).toISOString(), usd, stated: sane ? stated : null });
  }
  return { removals, dropped, suspect };
}

/** E9: the latest holder count ÷ the earliest in the 7-day chart. */
export function holderGrowth(chart: HoldersChart | null): number | null {
  const list = (chart?.list ?? []) as unknown as [string, number][];
  const points = list.map(([t, n]) => [Date.parse(t), num(n)] as const).filter(([t, n]) => !Number.isNaN(t) && n !== null && n > 0);
  if (points.length < 2) return null;
  const first = points.reduce((a, b) => (b[0] < a[0] ? b : a));
  const last = points.reduce((a, b) => (b[0] > a[0] ? b : a));
  return ratio(last[1], first[1]);
}

// ---------------------------------------------------------------------------------------------- answer

const sum = (xs: Holder[], f: (h: Holder) => number | null) => xs.reduce((s, h) => s + (f(h) ?? 0), 0);

/** The exit answer for one token (methodology, The exit answer: Rules, and Confidence). */
export function exitAnswer(input: ExitInput): ExitAnswer {
  const { mint, now } = input;
  const list = usable(input.tokenPools) ? input.tokenPools.data.data : [];
  const exitPool = pickExitPool(list);
  const pool = usable(input.pool) ? input.pool.data.data : null;
  const depth = allPoolsDepth(usable(input.pools) ? input.pools.data : null, mint);
  const holdersIn = usable(input.topHolders) ? input.topHolders.data : [];
  const poolAddresses = new Set(list.map((p) => p.attributes.address));
  const { counted, removed } = countHolders(holdersIn, poolAddresses);
  const buyers = counted.filter(isBuyer).sort((a, b) => b.value - a.value);
  const outside = counted.filter((h) => !isBuyer(h)).sort((a, b) => b.value - a.value);
  const gaps: Gap[] = [];
  const lines: Line[] = [];

  // Rule 1's inputs: the exit pool's reserve, its 24-hour volume and its removals.
  const attrs = (pool?.attributes ?? {}) as Record<string, unknown> & { volume_usd?: Record<string, string> };
  const reserve = num(attrs.reserve_in_usd);
  const volume24 = num(attrs.volume_usd?.h24);
  const tracked = usable(input.removals);
  const { removals, dropped, suspect } = parseRemovals(tracked ? input.removals!.data : null, mint, now);
  const removedUsd = removals.reduce((s, r) => s + r.usd, 0);
  const pulledShare = reserve !== null && removals.length > 0 ? ratio(removedUsd, removedUsd + Math.max(reserve, 0)) : null;
  const pulled = pulledShare !== null && pulledShare >= T_pulled;
  const emptied =
    reserve !== null && reserve < T_empty && (removedUsd + reserve >= EMPTY_BEFORE * T_empty || (volume24 ?? 0) >= EMPTY_BEFORE * T_empty);

  const window = 'top holders now';
  const meaningless = pulled || emptied ? 'the pool was emptied, so holder values are not prices anyone could sell at' : null;
  const valueOf = (v: number | null): number | null => (meaningless ? null : v);
  const buyersValue = sum(buyers, (h) => h.value);
  const outsideValue = sum(outside, (h) => h.value);
  const countedValue = buyersValue + outsideValue;
  // No holders read means no market buyers counted: the ratios don't exist, rather than being 0
  // (docs/forward-test.md, "Tokens without an exit ratio"; Dec 11's lock).
  const hasDepth = depth.usd !== null && depth.usd > 0 && holdersIn.length > 0;
  const E4 = hasDepth ? buyersValue / depth.usd! : null;
  const E5 = hasDepth ? sum(buyers.slice(0, 10), (h) => h.value) / depth.usd! : null;
  const largest = buyers[0];
  const E6 = hasDepth ? { ratio: largest ? largest.value / depth.usd! : 0, supply: largest?.supply ?? null } : null;
  const locked = num(attrs.locked_liquidity_percentage);
  const growth = usable(input.holdersChart) ? holderGrowth(input.holdersChart.data) : null;
  const depthMissing = depth.usd === null ? 'pool depth' : depth.usd <= 0 ? 'the pools hold nothing' : null;
  const noHolders = holdersIn.length === 0 ? 'top holders not returned' : null;

  const signals: ExitSignals = {
    E1: noHolders ? { value: null, window, missing: noHolders } : { value: { counted: counted.length, returned: holdersIn.length, removed }, window },
    E2: { value: { count: buyers.length, value: valueOf(buyersValue), unrealizedPnl: valueOf(sum(buyers, (h) => h.unrealizedPnl)) }, window, ...(meaningless ? { missing: meaningless } : {}) },
    E3: {
      value: { count: outside.length, value: valueOf(outsideValue), shareOfCounted: valueOf(ratio(outsideValue, countedValue)) },
      window,
      ...(meaningless ? { missing: meaningless } : {}),
    },
    E4: meaningless || E4 === null ? { value: null, window: 'top holders now, all pools', missing: meaningless ?? depthMissing ?? noHolders ?? '' } : { value: E4, window: 'top holders now, all pools' },
    E5: meaningless || E5 === null ? { value: null, window: 'top holders now, all pools', missing: meaningless ?? depthMissing ?? noHolders ?? '' } : { value: E5, window: 'top holders now, all pools' },
    E6: meaningless || E6 === null ? { value: null, window: 'top holders now, all pools', missing: meaningless ?? depthMissing ?? noHolders ?? '' } : { value: E6, window: 'top holders now, all pools' },
    E7: locked === null ? { value: null, window: 'exit pool now', missing: 'not reported for this pool' } : { value: locked / 100, window: 'exit pool now' },
    E8: !tracked
      ? { value: null, window: 'exit pool, last 7 days', missing: input.removals?.status === 'not_tracked' ? 'not tracked for this DEX' : 'liquidity events missing' }
      : pulledShare === null
        ? { value: removals.length === 0 ? { share: 0, removedUsd: 0, events: 0 } : null, window: 'exit pool, last 7 days', ...(removals.length === 0 ? {} : { missing: 'reserve' }) }
        : { value: { share: pulledShare, removedUsd, events: removals.length }, window: 'exit pool, last 7 days' },
    E9: growth === null ? { value: null, window: 'holders chart, 7 days', missing: 'holders chart empty' } : { value: growth, window: 'holders chart, 7 days' },
  };

  // Gaps (methodology, Confidence: the exit column).
  const holdersShort = holdersIn.length < 20;
  if (usable(input.tokenPools) && !exitPool) gaps.push({ code: 'no_main_pool', note: 'The token has no pool' });
  if (holdersShort) gaps.push({ code: 'holders_missing', note: `${holdersIn.length} top holders returned, under 20` });
  const outsideMajority = !meaningless && countedValue > 0 && outsideValue / countedValue > 0.5;
  if (outsideMajority)
    gaps.push({
      code: 'outside_market_majority',
      note: "Wallets that didn't buy on the market hold most of the value: CleanTape can't tell whether those tokens are locked, held by an exchange or free to sell",
    });
  if (!meaningless && depth.estimatedShare !== null && depth.estimatedShare > 0.5)
    gaps.push({ code: 'depth_estimated', note: "Most of the pools' depth is estimated from half their reserve" });
  // One gap for every value a sanity limit changed: removal values, and pools whose sides differ over 10×.
  const sanity: string[] = [];
  if (dropped + suspect > 0) sanity.push(`${dropped + suspect} removal values looked wrong and were left out (the other side's value was used where it was sane)`);
  if (!meaningless && depth.capped > 0) sanity.push(`${depth.capped} pools' two sides differed over ${T_event_sanity} times, so their smaller side was counted as depth`);
  if (sanity.length) gaps.push({ code: 'value_dropped', note: sanity.join('; ') });
  const inputs = { tokenPools: input.tokenPools, pools: input.pools, pool: input.pool, topHolders: input.topHolders, holdersChart: input.holdersChart, removals: input.removals };
  // Top holders have their own gap; liquidity events not tracked for the DEX are not a gap (methodology, E8).
  gaps.push(...missingInputs(inputs, new Set(['topHolders', ...(input.removals?.status === 'not_tracked' ? ['removals'] : [])])));
  if (Object.values(inputs).some(isStale))
    gaps.push({ code: 'stale', note: 'CoinGecko was unreachable; older data used' });

  // Rules, first match wins (methodology, The exit answer: Rules).
  let label: ExitLabel | null;
  if (!exitPool || !pool) label = null;
  else if (pulled || emptied) label = 'thin';
  else if (holdersShort || E4 === null) label = null;
  else if (E4 > T_thin) label = 'thin';
  else if (E4 <= T_deep && (E6?.ratio ?? 0) <= T_deep_one && (depth.usd ?? 0) >= T_mainpool_depth) label = 'deep';
  else label = 'tight';

  if (pulled) lines.push({ code: 'liquidity_removed', value: pulledShare!, count: removals.length });
  else if (emptied) lines.push({ code: 'pool_empty' });
  if (!meaningless && outside.length > 0 && depth.usd !== null && depth.usd > 0) lines.push({ code: 'outside_market', value: outsideValue / depth.usd, count: outside.length });
  if (dropped + suspect > 0) lines.push({ code: 'value_dropped', count: dropped + suspect });

  // Evidence: the removals when the pool was emptied, the exit pool, the counted holders, the other pools.
  const evidence: Evidence[] = [];
  if (pulled || emptied)
    for (const r of removals) evidence.push({ kind: 'event', tx_hash: r.tx, value_usd: r.stated, note: r.stated === null ? 'liquidity removed; its stated value looks wrong and was left out' : 'liquidity removed' });
  if (exitPool) evidence.push({ kind: 'pool', address: exitPool, value_usd: pool ? depthOf(pool, mint).usd : null, note: 'exit pool' });
  for (const h of [...buyers, ...outside].sort((a, b) => b.value - a.value))
    evidence.push({
      kind: 'holder',
      address: h.address,
      value_usd: valueOf(h.value),
      note: isBuyer(h) ? `bought on the market (${h.buys} buys)` : "didn't buy on the market",
    });
  for (const p of usable(input.pools) ? input.pools.data.data : []) {
    const address = (p.attributes as unknown as Record<string, unknown>).address;
    if (typeof address === 'string' && address !== exitPool)
      evidence.push({ kind: 'pool', address, value_usd: depthOf(p as unknown as Pool['data'], mint).usd, note: 'pool' });
  }

  const confidence: Confidence = label === null || holdersShort || outsideMajority ? 'low' : confidenceFrom(gaps);
  return { answer: 'exit', mint, exitPool, label, lines, confidence, gaps, depth, signals, evidence: capEvidence(evidence), coverage: coverageOf(inputs) };
}
