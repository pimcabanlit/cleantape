// What both checks share: their inputs as the CoinGecko module returns them, signals, evidence,
// confidence and the parsing of CoinGecko's numbers (docs/methodology.md, Conventions and Confidence).
import type { CgResult } from '../coingecko.js';
import { EVIDENCE_MAX } from '../limits.js';

export type Confidence = 'high' | 'medium' | 'low';

/** One signal by its methodology number: its value, the window it covers, or null with the reason. */
export interface Signal<V = number> {
  value: V | null;
  window: string;
  /** Why the value is null: missing input, a dropped value, an empty sample. */
  missing?: string;
}

/** An evidence link (data dictionary, `checks.evidence`). Addresses and hashes are CoinGecko's, untrusted. */
export interface Evidence {
  kind: 'trade' | 'wallet' | 'pool' | 'event' | 'holder';
  address?: string;
  tx_hash?: string;
  value_usd?: number | null;
  note: string;
}

/** An extra line under the label (data dictionary, `checks.lines`), as a code with its numbers. */
export interface Line {
  code: 'micro_trades' | 'market_makers' | 'order_splitting' | 'turnover' | 'liquidity_removed' | 'outside_market' | 'value_dropped' | 'pool_empty' | 'no_trades';
  value?: number;
  count?: number;
}

/** A gap that lowers confidence (methodology, Confidence), named on the page. */
export interface Gap {
  code:
    | 'short_sample'
    | 'top_traders_missing'
    | 'main_pool_minor'
    | 'main_pool_shallow'
    | 'value_dropped'
    | 'stale'
    | 'no_main_pool'
    | 'no_trades'
    | 'holders_missing'
    | 'outside_market_majority'
    | 'depth_estimated'
    | 'input_missing';
  note: string;
}

/** One input as the answer read it (data dictionary, `checks.coverage`). */
export interface InputCoverage {
  /** The module's status, or `not_fetched` when an earlier input made the call pointless (no pool). */
  status: CgResult<unknown>['status'] | 'not_fetched';
  freshness: CgResult<unknown>['freshness'];
  fetchedAt: string | null;
  cacheKey: string | null;
  /** Paged inputs: the pages read, each with its cache key. */
  pages?: { cacheKey: string; freshness: CgResult<unknown>['freshness']; fetchedAt: string | null }[];
}

export type Coverage = Record<string, InputCoverage>;

/** What each input was: its status, freshness, fetch time and cache key, and a paged input's pages. */
export function coverageOf(inputs: Record<string, CgResult<unknown> | null | undefined>): Coverage {
  const out: Coverage = {};
  for (const [name, r] of Object.entries(inputs)) {
    if (!r) {
      out[name] = { status: 'not_fetched', freshness: null, fetchedAt: null, cacheKey: null };
      continue;
    }
    const parts = (r.data as { parts?: { cacheKey: string; freshness: CgResult<unknown>['freshness']; fetchedAt: Date | null }[] } | null)?.parts;
    out[name] = {
      status: r.status,
      freshness: r.freshness,
      fetchedAt: r.fetchedAt ? r.fetchedAt.toISOString() : null,
      cacheKey: r.cacheKey,
      ...(parts ? { pages: parts.map((p) => ({ cacheKey: p.cacheKey, freshness: p.freshness, fetchedAt: p.fetchedAt ? p.fetchedAt.toISOString() : null })) } : {}),
    };
  }
  return out;
}

/** Plain names for the inputs, for the sentences a gap carries. */
export const INPUT_NAMES: Record<string, string> = {
  tokenPools: "the token's pools",
  tokenInfo: 'token info',
  pool: "the main pool's data",
  trades: 'the trade sample',
  topTraders: 'top traders',
  pools: "every pool's data",
  topHolders: 'top holders',
  holdersChart: 'the holders chart',
  removals: 'liquidity events',
};

const WHY: Partial<Record<CgResult<unknown>['status'], string>> = {
  missing: 'came back empty',
  not_found: 'was not found',
  not_tracked: 'is not tracked for this DEX',
  rate_limited: 'was refused because CoinGecko was busy',
  refused: 'was refused by a CleanTape limit',
  error: 'failed',
};

/**
 * One gap for each input that was fetched and didn't answer, unless the input is listed in `handled`
 * (another gap already names it, or the methodology says its absence is not a gap). An input that was
 * not fetched (no pool to fetch it for) is named by the gap that explains why.
 */
export function missingInputs(inputs: Record<string, CgResult<unknown> | null | undefined>, handled: ReadonlySet<string> = new Set()): Gap[] {
  const gaps: Gap[] = [];
  for (const [name, r] of Object.entries(inputs)) {
    if (!r || handled.has(name)) continue;
    const status = r.status;
    const timedOut = r.timedOut === true;
    if (usable(r)) continue;
    const why = timedOut ? "wasn't back within the time a check may take" : (WHY[status] ?? 'was missing');
    gaps.push({ code: 'input_missing', note: `${INPUT_NAMES[name] ?? name} ${why}` });
  }
  return gaps;
}

const STEPS: Confidence[] = ['high', 'medium', 'low'];

/** High, dropped one step per gap, never below low. */
export function confidenceFrom(gaps: readonly Gap[]): Confidence {
  return STEPS[Math.min(gaps.length, STEPS.length - 1)]!;
}

/** A CoinGecko number (they arrive as strings) or null when absent, empty or not finite. Never 0 for missing. */
export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** `a ÷ b`, or null when either is missing or b is 0. */
export function ratio(a: number | null, b: number | null): number | null {
  if (a === null || b === null || b === 0) return null;
  return a / b;
}

export function usable<T>(input: CgResult<T> | null | undefined): input is CgResult<T> & { data: T } {
  return !!input && input.status === 'ok' && input.data !== null; // a stale answer keeps its row's status
}

/** True when the module served a stale answer for this input (CoinGecko unreachable). */
export function isStale(input: CgResult<unknown> | null | undefined): boolean {
  return !!input && input.freshness === 'stale';
}

/** Keeps the first EVIDENCE_MAX links. */
export function capEvidence(items: Evidence[]): Evidence[] {
  return items.slice(0, EVIDENCE_MAX);
}

/** CoinGecko's token id for a Solana mint, as used in pool relationships. */
export const tokenId = (mint: string) => `solana_${mint}`;
