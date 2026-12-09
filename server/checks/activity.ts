// The activity answer: is this activity real? (docs/methodology.md, The activity answer). Pure functions
// over the CoinGecko module's results: no call, no clock, no database. Each signal returns its value and
// window, or null with the reason; the answer adds the label, the lines, the confidence and the evidence.
import type { CgResult, Paged, Pool, TokenInfo, TokenPools, TopTrader, Trade } from '../coingecko.js';
import {
  T_few,
  T_mainpool_depth,
  T_micro,
  T_micro_share,
  T_rt_count,
  T_rt_min,
  T_rt_price,
  T_sample_min,
  T_span,
  T_split_min,
  T_split_oneway,
  T_spread,
  T_traders,
  T_turnover,
} from '../thresholds.js';
import {
  capEvidence,
  confidenceFrom,
  coverageOf,
  isStale,
  missingInputs,
  num,
  ratio,
  usable,
  type Confidence,
  type Coverage,
  type Evidence,
  type Gap,
  type Line,
  type Signal,
} from './common.js';
import { ageOf, depthOf, isEstablished, marketDepthOf, pickMainPool, type Age, type Depth } from './market.js';

/** Each signal's name and formula, word for word as methodology.md's table has them (a test compares). */
export const ACTIVITY_SIGNALS = {
  A1: { name: 'Trades per trader', formula: '(buys + sells) ÷ unique traders' },
  A2: { name: 'Average trade size', formula: '`volume_usd` ÷ (buys + sells)' },
  A3: { name: 'Turnover', formula: "`volume_usd.h24` ÷ the pool's depth" },
  A4: {
    name: 'Buy and sell balance',
    formula: '`buy_volume_usd` ÷ (`buy_volume_usd` + `sell_volume_usd`), and buyers ÷ sellers',
  },
  A5: {
    name: 'Top-5 share',
    formula:
      'Trades by the 5 busiest wallets ÷ trades in the sample, after setting aside round-trip wallets (A7) and order-splitting wallets (A9) on an established market',
  },
  A6: { name: 'Micro-trade share', formula: 'Trades under `T_micro` ($5) ÷ trades in the sample' },
  A7: {
    name: 'Round-trip wallets',
    formula:
      'A wallet with at least `T_rt_min` (20) trades, of which buys and sells are each at least `T_rt_count` (20%), and whose average buy and sell prices differ by at most `T_rt_price` (2%) of the larger price. Found in top traders when covered and in the sample',
  },
  A8: { name: 'Anomalous trades', formula: 'Trades with `is_anomalous` ÷ trades in the sample' },
  A9: {
    name: 'Order-splitting wallets',
    formula:
      'A wallet with at least `T_split_min` (20) trades in the sample, of which at least `T_split_oneway` (90%) go one way, all buys or all sells: one order cut into many small trades',
  },
} as const;

export type ActivityLabel = 'few_wallets' | 'mixed' | 'spread';

export interface ActivityInput {
  mint: string;
  tokenPools: CgResult<TokenPools>;
  tokenInfo: CgResult<TokenInfo> | null;
  /** The main pool's data (with the volume breakdown and composition). */
  pool: CgResult<Pool> | null;
  /** The main pool's trade sample: the last 24 hours, newest first, at most T_pages pages. */
  trades: CgResult<Paged<Trade>> | null;
  topTraders: CgResult<TopTrader[]> | null;
  now: Date;
}

/** One trade of the sample, parsed. Wallets and hashes are CoinGecko's, untrusted. */
export interface SampleTrade {
  wallet: string;
  kind: 'buy' | 'sell';
  usd: number;
  at: number;
  tx: string;
  anomalous: boolean;
  /** The checked token's price in this trade (USD). */
  price: number;
}

export interface Sample {
  trades: SampleTrade[];
  /** Trades dropped by a sanity limit (no wallet, no volume, a zero or missing price). */
  dropped: number;
  /** Minutes from the first trade to the last. */
  spanMinutes: number | null;
  from: string | null;
  to: string | null;
  pages: number;
  complete: boolean;
}

export interface ActivitySignals {
  A1: Signal<{ h1: number | null; h24: number | null }>;
  A2: Signal<{ h1: number | null; h24: number | null }>;
  A3: Signal;
  A4: Signal<{ volume_h1: number | null; volume_h24: number | null; people_h1: number | null; people_h24: number | null }>;
  A5: Signal;
  A6: Signal;
  A7: Signal<{ wallets: number; share: number | null; sources: ('top_traders' | 'sample')[] }>;
  A8: Signal;
  A9: Signal<{ wallets: number; share: number | null }>;
}

export interface ActivityAnswer {
  answer: 'activity';
  mint: string;
  mainPool: string | null;
  /** Null when there was too little data to answer. */
  label: ActivityLabel | null;
  lines: Line[];
  confidence: Confidence;
  gaps: Gap[];
  established: boolean;
  /** The main pool's depth, which A3 reads. */
  depth: Depth;
  /** Half the reserve of every pool in the token's pools list, which the established-market test reads. */
  marketDepth: number | null;
  age: Age;
  uniqueTraders24h: number | null;
  sample: Omit<Sample, 'trades'> & { size: number };
  signals: ActivitySignals;
  evidence: Evidence[];
  /** What each input was: status, freshness, fetch time, cache key, and the trade sample's pages. */
  coverage: Coverage;
}

// ---------------------------------------------------------------------------------------------- sample

/** Parses the trade sample, dropping any trade a sanity limit rejects (methodology, Sanity limits). */
export function parseSample(paged: Paged<Trade> | null, mint: string): Sample {
  const out: SampleTrade[] = [];
  let dropped = 0;
  for (const t of paged?.items ?? []) {
    const a = t.attributes as unknown as Record<string, unknown>;
    const kind = a.kind === 'buy' || a.kind === 'sell' ? a.kind : null;
    const wallet = typeof a.tx_from_address === 'string' ? a.tx_from_address : '';
    const usd = num(a.volume_in_usd);
    const at = typeof a.block_timestamp === 'string' ? Date.parse(a.block_timestamp) : NaN;
    const price =
      a.from_token_address === mint ? num(a.price_from_in_usd) : a.to_token_address === mint ? num(a.price_to_in_usd) : null;
    if (!kind || !wallet || usd === null || usd < 0 || Number.isNaN(at) || price === null || price <= 0) {
      dropped += 1;
      continue;
    }
    out.push({
      wallet,
      kind,
      usd,
      at,
      tx: typeof a.tx_hash === 'string' ? a.tx_hash : '',
      anomalous: a.is_anomalous === true,
      price,
    });
  }
  const times = out.map((t) => t.at);
  const first = times.length ? Math.min(...times) : null;
  const last = times.length ? Math.max(...times) : null;
  return {
    trades: out,
    dropped,
    spanMinutes: first !== null && last !== null ? (last - first) / 60_000 : null,
    from: first !== null ? new Date(first).toISOString() : null,
    to: last !== null ? new Date(last).toISOString() : null,
    pages: paged?.pages ?? 0,
    complete: paged?.complete ?? false,
  };
}

const sampleWindow = (s: Sample) =>
  s.spanMinutes === null ? 'trade sample: no trades' : `trade sample: ${s.trades.length} trades over ${Math.round(s.spanMinutes)} minutes`;

// ---------------------------------------------------------------------------------------------- signals

type PoolAttrs = Record<string, unknown> & {
  transactions?: Record<string, { buys?: number; sells?: number; buyers?: number; sellers?: number; unique_traders?: number } | undefined>;
  volume_usd?: Record<string, string | undefined>;
  buy_volume_usd?: Record<string, string | undefined>;
  sell_volume_usd?: Record<string, string | undefined>;
};

const attrs = (pool: Pool | null) => (pool?.data.attributes ?? {}) as PoolAttrs;
const tradesIn = (a: PoolAttrs, w: 'h1' | 'h24') => {
  const t = a.transactions?.[w];
  const buys = num(t?.buys);
  const sells = num(t?.sells);
  return buys === null || sells === null ? null : buys + sells;
};

/** A1: (buys + sells) ÷ unique traders, 1 h and 24 h. */
export function tradesPerTrader(pool: Pool | null): ActivitySignals['A1'] {
  const a = attrs(pool);
  const value = (w: 'h1' | 'h24') => ratio(tradesIn(a, w), num(a.transactions?.[w]?.unique_traders));
  const v = { h1: value('h1'), h24: value('h24') };
  return v.h1 === null && v.h24 === null ? { value: null, window: 'pool data, 1 h and 24 h', missing: 'pool data' } : { value: v, window: 'pool data, 1 h and 24 h' };
}

/** A2: `volume_usd` ÷ (buys + sells), 1 h and 24 h. */
export function averageTradeSize(pool: Pool | null): ActivitySignals['A2'] {
  const a = attrs(pool);
  const value = (w: 'h1' | 'h24') => ratio(num(a.volume_usd?.[w]), tradesIn(a, w));
  const v = { h1: value('h1'), h24: value('h24') };
  return v.h1 === null && v.h24 === null ? { value: null, window: 'pool data, 1 h and 24 h', missing: 'pool data' } : { value: v, window: 'pool data, 1 h and 24 h' };
}

/** A3: `volume_usd.h24` ÷ the pool's depth. */
export function turnover(pool: Pool | null, depth: Depth): Signal {
  const value = ratio(num(attrs(pool).volume_usd?.h24), depth.usd);
  return value === null ? { value: null, window: 'pool data, 24 h', missing: depth.usd === null ? 'depth' : 'pool data' } : { value, window: 'pool data, 24 h' };
}

/** A4: buy volume ÷ (buy + sell volume), and buyers ÷ sellers, 1 h and 24 h. Shown, not scored. */
export function buySellBalance(pool: Pool | null): ActivitySignals['A4'] {
  const a = attrs(pool);
  const volume = (w: 'h1' | 'h24') => {
    const buy = num(a.buy_volume_usd?.[w]);
    const sell = num(a.sell_volume_usd?.[w]);
    return buy === null || sell === null ? null : ratio(buy, buy + sell);
  };
  const people = (w: 'h1' | 'h24') => ratio(num(a.transactions?.[w]?.buyers), num(a.transactions?.[w]?.sellers));
  const v = { volume_h1: volume('h1'), volume_h24: volume('h24'), people_h1: people('h1'), people_h24: people('h24') };
  return Object.values(v).every((x) => x === null)
    ? { value: null, window: 'pool data, 1 h and 24 h', missing: 'pool data' }
    : { value: v, window: 'pool data, 1 h and 24 h' };
}

export interface RoundTrip {
  wallet: string;
  buys: number;
  sells: number;
  buyPrice: number | null;
  sellPrice: number | null;
  source: 'top_traders' | 'sample';
}

interface WalletTally {
  wallet: string;
  trades: SampleTrade[];
  buys: number;
  sells: number;
  buyPrice: number | null;
  sellPrice: number | null;
}

function tally(trades: SampleTrade[]): WalletTally[] {
  const byWallet = new Map<string, SampleTrade[]>();
  for (const t of trades) byWallet.set(t.wallet, [...(byWallet.get(t.wallet) ?? []), t]);
  return [...byWallet.entries()].map(([wallet, ts]) => {
    const buys = ts.filter((t) => t.kind === 'buy');
    const sells = ts.filter((t) => t.kind === 'sell');
    const avg = (xs: SampleTrade[]) => (xs.length ? xs.reduce((s, t) => s + t.price, 0) / xs.length : null);
    return { wallet, trades: ts, buys: buys.length, sells: sells.length, buyPrice: avg(buys), sellPrice: avg(sells) };
  });
}

/** A7's test for one wallet: enough trades, near-equal buy and sell counts, near-equal average prices. */
export function isRoundTrip(buys: number, sells: number, buyPrice: number | null, sellPrice: number | null): boolean {
  const total = buys + sells;
  if (total < T_rt_min || Math.min(buys, sells) < T_rt_count * total) return false;
  if (buyPrice === null || sellPrice === null || buyPrice <= 0 || sellPrice <= 0) return false;
  return Math.abs(buyPrice - sellPrice) <= T_rt_price * Math.max(buyPrice, sellPrice);
}

/** A9: wallets in the sample that cut one buy or sell into many small trades (a DCA or TWAP order). */
export function orderSplitters(trades: SampleTrade[]): Set<string> {
  const out = new Set<string>();
  for (const w of tally(trades)) {
    const total = w.buys + w.sells;
    if (total >= T_split_min && Math.max(w.buys, w.sells) >= T_split_oneway * total) out.add(w.wallet);
  }
  return out;
}

/** A7: the round-trip wallets found in top traders (when covered) and in the sample. */
export function roundTripWallets(
  topTraders: CgResult<TopTrader[]> | null,
  sample: Sample,
): { wallets: Set<string>; sources: ('top_traders' | 'sample')[]; details: RoundTrip[] } {
  const covered = usable(topTraders) && topTraders.data.length > 0;
  const fromTop: RoundTrip[] = covered
    ? topTraders.data
        .map((t) => {
          const r = t as unknown as Record<string, unknown>;
          return {
            wallet: String(r.address ?? ''),
            buys: num(r.total_buy_count) ?? 0,
            sells: num(r.total_sell_count) ?? 0,
            buyPrice: num(r.average_buy_price_usd),
            sellPrice: num(r.average_sell_price_usd),
            source: 'top_traders' as const,
          };
        })
        .filter((d) => d.wallet && isRoundTrip(d.buys, d.sells, d.buyPrice, d.sellPrice))
    : [];
  const seen = new Set(fromTop.map((d) => d.wallet));
  const fromSample: RoundTrip[] = tally(sample.trades)
    .filter((w) => !seen.has(w.wallet) && isRoundTrip(w.buys, w.sells, w.buyPrice, w.sellPrice))
    .map(({ wallet, buys, sells, buyPrice, sellPrice }) => ({ wallet, buys, sells, buyPrice, sellPrice, source: 'sample' as const }));
  const details = [...fromTop, ...fromSample];
  const sources: ('top_traders' | 'sample')[] = covered ? ['top_traders', 'sample'] : ['sample'];
  return { wallets: new Set(details.map((d) => d.wallet)), sources, details };
}

/** A5: trades by the 5 busiest wallets ÷ trades in the sample (the sample given, after any set-aside). */
export function topFiveShare(trades: SampleTrade[]): { share: number | null; busiest: WalletTally[] } {
  if (trades.length === 0) return { share: null, busiest: [] };
  const busiest = tally(trades)
    .sort((a, b) => b.trades.length - a.trades.length || a.wallet.localeCompare(b.wallet))
    .slice(0, 5);
  return { share: busiest.reduce((s, w) => s + w.trades.length, 0) / trades.length, busiest };
}

/** A6: trades under T_micro ÷ trades in the sample. */
export function microShare(trades: SampleTrade[]): number | null {
  return trades.length ? trades.filter((t) => t.usd < T_micro).length / trades.length : null;
}

/** A8: trades with `is_anomalous` ÷ trades in the sample. */
export function anomalousShare(trades: SampleTrade[]): number | null {
  return trades.length ? trades.filter((t) => t.anomalous).length / trades.length : null;
}

// ---------------------------------------------------------------------------------------------- answer

/** The activity answer for one token (methodology, Rules and Confidence). */
export function activityAnswer(input: ActivityInput): ActivityAnswer {
  const { mint, now } = input;
  const pools = usable(input.tokenPools) ? input.tokenPools.data.data : [];
  const info = usable(input.tokenInfo) ? input.tokenInfo.data : null;
  const main = pickMainPool(pools);
  const pool = usable(input.pool) ? input.pool.data : null;
  const depth: Depth = pool ? depthOf(pool.data, mint) : { usd: null, from: null };
  const age = ageOf(info, pools, now);
  const marketDepth = marketDepthOf(pools);
  const established = isEstablished(marketDepth, age, info);
  const sample = parseSample(usable(input.trades) ? input.trades.data : null, mint);
  const gaps: Gap[] = [];
  const lines: Line[] = [];

  const A1 = tradesPerTrader(pool);
  const A2 = averageTradeSize(pool);
  const A3 = turnover(pool, depth);
  const A4 = buySellBalance(pool);
  const rt = roundTripWallets(input.topTraders, sample);
  // A wallet that is both counts as round trip (A7), so the two shares never overlap.
  const splitters = new Set([...orderSplitters(sample.trades)].filter((w) => !rt.wallets.has(w)));
  const aside = (w: string) => rt.wallets.has(w) || splitters.has(w);
  const counted = established ? sample.trades.filter((t) => !aside(t.wallet)) : sample.trades;
  const top5 = topFiveShare(counted);
  const micro = microShare(sample.trades);
  const anomalous = anomalousShare(sample.trades);
  const window = sampleWindow(sample);
  const rtShare = sample.trades.length ? sample.trades.filter((t) => rt.wallets.has(t.wallet)).length / sample.trades.length : null;
  const splitShare = sample.trades.length ? sample.trades.filter((t) => splitters.has(t.wallet)).length / sample.trades.length : null;

  const signals: ActivitySignals = {
    A1,
    A2,
    A3,
    A4,
    A5: top5.share === null ? { value: null, window, missing: 'no trades in the sample' } : { value: top5.share, window },
    A6: micro === null ? { value: null, window, missing: 'no trades in the sample' } : { value: micro, window },
    A7: {
      value: { wallets: rt.wallets.size, share: rtShare, sources: rt.sources },
      window: rt.sources.includes('top_traders') ? `top traders: all time; ${window}` : window,
    },
    A8: anomalous === null ? { value: null, window, missing: 'no trades in the sample' } : { value: anomalous, window },
    A9: { value: { wallets: splitters.size, share: splitShare }, window },
  };
  const uniqueTraders24h = num(attrs(pool).transactions?.h24?.unique_traders);

  // Gaps (methodology, Confidence: the activity column).
  // A failed read of the pools or the main pool is named by missingInputs, below, not as "no pool".
  if (usable(input.tokenPools) && !main) gaps.push({ code: 'no_main_pool', note: 'No pool of the token holds anything and traded in the last 24 hours' });
  // "No trades" only when the sample was read and held none; a failed read is named by missingInputs.
  const sampleRead = usable(input.trades);
  if (pool && sampleRead && sample.trades.length === 0) gaps.push({ code: 'no_trades', note: 'No trades in the sample window' });
  else if (pool && sampleRead && (sample.trades.length < T_sample_min || (sample.spanMinutes ?? 0) < T_span))
    gaps.push({ code: 'short_sample', note: `${window}, under ${T_sample_min} trades or ${T_span} minutes` });
  if (!usable(input.topTraders) || input.topTraders.data.length === 0)
    gaps.push({ code: 'top_traders_missing', note: 'Top traders not covered for this token' });
  if (main && !main.deepEnough)
    gaps.push({ code: 'main_pool_shallow', note: `No pool has $${T_mainpool_depth.toLocaleString('en-US')} of depth; the busiest pool was read` });
  if (main && main.volumeShare !== null && main.volumeShare < 0.5)
    gaps.push({ code: 'main_pool_minor', note: "The main pool holds under half the token's 24-hour volume" });
  const sanity: string[] = [];
  if (sample.dropped > 0) sanity.push(`${sample.dropped} trades dropped by a sanity limit`);
  if (depth.from === 'smaller_side') sanity.push("the main pool's two sides differed over 10 times, so its smaller side was counted as depth");
  if (sanity.length) gaps.push({ code: 'value_dropped', note: sanity.join('; ') });
  const inputs = { tokenPools: input.tokenPools, tokenInfo: input.tokenInfo, pool: input.pool, trades: input.trades, topTraders: input.topTraders };
  gaps.push(...missingInputs(inputs, new Set(['topTraders'])));
  if (Object.values(inputs).some(isStale))
    gaps.push({ code: 'stale', note: 'CoinGecko was unreachable; older data used' });

  // Rules, first match wins (methodology, The activity answer: Rules).
  let label: ActivityLabel | null;
  if (!pool || sample.trades.length === 0) label = null;
  else if (top5.share !== null && top5.share >= T_few && counted.length >= T_sample_min) label = 'few_wallets';
  else if (
    top5.share !== null &&
    top5.share <= T_spread &&
    micro !== null &&
    micro <= T_micro_share &&
    uniqueTraders24h !== null &&
    uniqueTraders24h >= T_traders
  )
    label = 'spread';
  else label = 'mixed';

  if (pool && sampleRead && sample.trades.length === 0) lines.push({ code: 'no_trades' });
  if (micro !== null && micro >= T_micro_share) lines.push({ code: 'micro_trades', value: micro });
  if (established && rtShare !== null && rtShare > 0) lines.push({ code: 'market_makers', value: rtShare, count: rt.wallets.size });
  if (established && splitShare !== null && splitShare > 0) lines.push({ code: 'order_splitting', value: splitShare, count: splitters.size });
  if (!established && A3.value !== null && A3.value >= T_turnover) lines.push({ code: 'turnover', value: A3.value });
  if (sample.dropped > 0) lines.push({ code: 'value_dropped', count: sample.dropped });

  // Evidence: the five busiest wallets, three trades from each, the order splitters, the round-trip wallets, the pool.
  const evidence: Evidence[] = [];
  if (main) evidence.push({ kind: 'pool', address: main.address, value_usd: depth.usd, note: 'main pool' });
  for (const w of top5.busiest) {
    evidence.push({ kind: 'wallet', address: w.wallet, note: `${w.trades.length} trades in the sample (${w.buys} buys, ${w.sells} sells)` });
    for (const t of w.trades.slice(0, 3)) evidence.push({ kind: 'trade', tx_hash: t.tx, value_usd: t.usd, note: t.kind });
  }
  const listed = new Set(top5.busiest.map((w) => w.wallet));
  for (const w of splitters) {
    if (listed.has(w)) continue; // already shown, with its buys and sells, as one of the busiest
    const ts = sample.trades.filter((t) => t.wallet === w);
    const buys = ts.filter((t) => t.kind === 'buy').length;
    evidence.push({ kind: 'wallet', address: w, note: `order splitting: ${buys} buys, ${ts.length - buys} sells in the sample` });
  }
  for (const d of rt.details)
    evidence.push({
      kind: 'wallet',
      address: d.wallet,
      note: `round trip: ${d.buys} buys, ${d.sells} sells (${d.source === 'top_traders' ? 'top traders, all time' : 'in the sample'})`,
    });

  const { trades: _trades, ...sampleSummary } = sample;
  return {
    answer: 'activity',
    mint,
    mainPool: main?.address ?? null,
    label,
    lines,
    confidence: label === null ? 'low' : confidenceFrom(gaps),
    gaps,
    established,
    depth,
    marketDepth,
    age,
    uniqueTraders24h,
    sample: { ...sampleSummary, size: sample.trades.length },
    signals,
    evidence: capEvidence(evidence),
    coverage: coverageOf(inputs),
  };
}
