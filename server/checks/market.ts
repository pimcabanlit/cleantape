// The main pool, a pool's depth, the market's depth, the token's age and whether it is an established market
// (docs/methodology.md, Conventions and Context).
import type { Pool, TokenInfo, TokenPools } from '../coingecko.js';
import { T_established_age, T_established_depth, T_event_sanity, T_mainpool_depth } from '../thresholds.js';
import { num, tokenId } from './common.js';

type PoolItem = TokenPools['data'][number];
type PoolData = Pool['data'];

export interface MainPool {
  address: string;
  /** False when no pool reached T_mainpool_depth and the busiest pool was taken instead (confidence drops). */
  deepEnough: boolean;
  /** Its 24-hour volume ÷ the 24-hour volume of all the token's pools in the list. */
  volumeShare: number | null;
}

/**
 * The token's pool with the highest 24-hour volume among those with a depth of at least
 * T_mainpool_depth; when none has that depth, the busiest pool that holds anything and traded in 24 hours.
 * The token pools list carries no composition, so depth here is half of `reserve_in_usd` (methodology,
 * Depth). Null when no pool holds anything or traded.
 */
export function pickMainPool(pools: TokenPools['data']): MainPool | null {
  const volume = (p: PoolItem) => num(p.attributes.volume_usd?.h24) ?? 0;
  const deep = pools.filter((p) => (num(p.attributes.reserve_in_usd) ?? 0) / 2 >= T_mainpool_depth);
  const traded = pools.filter((p) => (num(p.attributes.reserve_in_usd) ?? 0) > 0 && volume(p) > 0);
  const candidates = deep.length ? deep : traded;
  if (candidates.length === 0) return null;
  const main = candidates.reduce((best, p) => (volume(p) > volume(best) ? p : best));
  const total = pools.reduce((sum, p) => sum + volume(p), 0);
  return { address: main.attributes.address, deepEnough: deep.length > 0, volumeShare: total > 0 ? volume(main) / total : null };
}

export interface Depth {
  usd: number | null;
  /**
   * `composition`: the other side's liquidity. `smaller_side`: the two sides differ by more than
   * T_event_sanity times, so the smaller is used (a sanity limit; confidence drops). `half_reserve`:
   * composition missing (confidence drops).
   */
  from: 'composition' | 'smaller_side' | 'half_reserve' | null;
}

/**
 * What absorbs a sell of `mint`: the liquidity on the pool's other side (SOL, USDC), from the pool data's
 * composition, or half of `reserve_in_usd` where composition is missing. When the two sides differ by
 * more than T_event_sanity times, one of them is mispriced (on Dec 8 SOL had "MONERO / SOL" pools reading
 * $1.89 billion against $179k of SOL), so the smaller side is used: it never overstates the depth.
 */
export function depthOf(pool: PoolData, mint: string): Depth {
  const a = pool.attributes as unknown as Record<string, unknown>;
  const baseIsToken = pool.relationships?.base_token?.data?.id === tokenId(mint);
  const otherSide = num(baseIsToken ? a.quote_token_liquidity_usd : a.base_token_liquidity_usd);
  const tokenSide = num(baseIsToken ? a.base_token_liquidity_usd : a.quote_token_liquidity_usd);
  if (otherSide !== null && otherSide >= 0) {
    if (tokenSide !== null && tokenSide >= 0 && Math.max(otherSide, tokenSide) > T_event_sanity * Math.min(otherSide, tokenSide))
      return { usd: Math.min(otherSide, tokenSide), from: 'smaller_side' };
    return { usd: otherSide, from: 'composition' };
  }
  const reserve = num(a.reserve_in_usd);
  if (reserve !== null && reserve >= 0) return { usd: reserve / 2, from: 'half_reserve' };
  return { usd: null, from: null };
}

export interface Age {
  /** At least this many days old; null when nothing dates the token. */
  days: number | null;
  from: 'launchpad' | 'earliest_pool' | null;
}

/**
 * A lower bound on the token's age: its launchpad graduation date when there is one, otherwise its
 * earliest pool's `pool_created_at`. Re-indexed pools show a later date than their launch (SOL/USDC and
 * BONK read 2026-05-01), which only makes a token look younger, so the bound stays safe.
 */
export function ageOf(info: TokenInfo | null, pools: TokenPools['data'], now: Date): Age {
  const days = (iso: string) => (now.getTime() - Date.parse(iso)) / 86_400_000;
  const launchpad = (info?.attributes as Record<string, unknown> | undefined)?.launchpad_details as
    | { completed_at?: string | null }
    | null
    | undefined;
  const dates = pools.map((p) => p.attributes.pool_created_at).filter((d): d is string => !!d && !Number.isNaN(Date.parse(d)));
  const earliest = dates.length ? dates.reduce((a, b) => (Date.parse(a) < Date.parse(b) ? a : b)) : null;
  // The earlier of the two dates is the better lower bound.
  const candidates: { iso: string; from: Age['from'] }[] = [];
  if (launchpad?.completed_at && !Number.isNaN(Date.parse(launchpad.completed_at))) candidates.push({ iso: launchpad.completed_at, from: 'launchpad' });
  if (earliest) candidates.push({ iso: earliest, from: 'earliest_pool' });
  if (candidates.length === 0) return { days: null, from: null };
  const oldest = candidates.reduce((a, b) => (Date.parse(a.iso) < Date.parse(b.iso) ? a : b));
  return { days: Math.max(0, days(oldest.iso)), from: oldest.from };
}

/**
 * The market's depth: half of each pool's `reserve_in_usd`, summed over the token's pools list (its first
 * page, up to 20 pools). Null when no pool reports a reserve. Context only: the activity signals read the
 * main pool's depth.
 */
export function marketDepthOf(pools: TokenPools['data']): number | null {
  const reserves = pools.map((p) => num(p.attributes.reserve_in_usd)).filter((r): r is number => r !== null && r >= 0);
  return reserves.length ? reserves.reduce((sum, r) => sum + r / 2, 0) : null;
}

/** Established market: market depth ≥ T_established_depth, and age ≥ T_established_age days or listed on CoinGecko. */
export function isEstablished(marketDepth: number | null, age: Age, info: TokenInfo | null): boolean {
  const listed = !!(info?.attributes as Record<string, unknown> | undefined)?.coingecko_coin_id;
  return (marketDepth ?? 0) >= T_established_depth && ((age.days ?? 0) >= T_established_age || listed);
}
