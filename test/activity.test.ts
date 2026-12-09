// The activity answer (docs/methodology.md, The activity answer): each signal, the main pool, depth, age,
// the rules and confidence on small hand-made inputs, then every validation recording end to end through
// the real CoinGecko module.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CgResult, Paged, Pool, TokenInfo, TokenPools, TopTrader, Trade } from '../server/coingecko';
import {
  activityAnswer,
  anomalousShare,
  isRoundTrip,
  microShare,
  orderSplitters,
  parseSample,
  roundTripWallets,
  topFiveShare,
  type ActivityInput,
} from '../server/checks/activity';
import { confidenceFrom, num, type Gap } from '../server/checks/common';
import { sampleWindow, gatherActivity } from '../server/checks/gather';
import { ageOf, depthOf, isEstablished, marketDepthOf, pickMainPool } from '../server/checks/market';
import { EVIDENCE_MAX } from '../server/limits';
import { emptyTables, testDb } from './db';
import { readRecording, recordedModule, recordingFolders } from './recorded';

const MINT = 'TokenMint1111111111111111111111111111111111';
const SOL = 'So11111111111111111111111111111111111111112';
const NOW = new Date('2026-12-08T12:00:00Z');

const ok = <T>(data: T): CgResult<T> => ({ status: 'ok', data, fetchedAt: NOW, freshness: 'live', cacheKey: 'k' });
const failed = <T>(status: CgResult<T>['status'] = 'error'): CgResult<T> => ({ status, data: null, fetchedAt: null, freshness: null, cacheKey: 'k' });
const paged = (items: Trade[]): Paged<Trade> => ({ items, pages: 1, complete: true, parts: [] });

let seq = 0;
/** One trade of MINT: a buy pays SOL for the token, a sell the other way. */
function trade(wallet: string, kind: 'buy' | 'sell', usd: number, minute = 0, price = 1, extra: Record<string, unknown> = {}): Trade {
  seq += 1;
  const at = new Date(NOW.getTime() - minute * 60_000).toISOString();
  const tokenSide = kind === 'buy' ? { to_token_address: MINT, price_to_in_usd: String(price), from_token_address: SOL, price_from_in_usd: '150' } : { from_token_address: MINT, price_from_in_usd: String(price), to_token_address: SOL, price_to_in_usd: '150' };
  return {
    id: `t${seq}`,
    type: 'trade',
    attributes: { block_timestamp: at, tx_hash: `tx${seq}`, tx_from_address: wallet, kind, volume_in_usd: String(usd), is_anomalous: false, ...tokenSide, ...extra },
  } as unknown as Trade;
}

/** `n` trades from each of `wallets` distinct wallets, alternating buys and sells, one a minute. */
function spreadTrades(wallets: number, n = 1, usd = 50): Trade[] {
  const out: Trade[] = [];
  for (let w = 0; w < wallets; w++) for (let i = 0; i < n; i++) out.push(trade(`w${w}`, (w + i) % 2 ? 'sell' : 'buy', usd, (w * n + i) % 600));
  return out;
}

function poolItem(address: string, reserve: number | null, volume24: number | null, created = '2026-01-01T00:00:00Z') {
  return { id: `solana_${address}`, type: 'pool', attributes: { address, reserve_in_usd: reserve === null ? null : String(reserve), volume_usd: { h24: volume24 === null ? null : String(volume24) }, pool_created_at: created } };
}
const tokenPools = (...items: ReturnType<typeof poolItem>[]): TokenPools => ({ data: items, included: null }) as unknown as TokenPools;

function poolData(o: { address?: string; quoteLiquidity?: number | null; reserve?: number; h24?: { buys: number; sells: number; unique: number; volume: number }; baseIsToken?: boolean } = {}): Pool {
  const h24 = o.h24 ?? { buys: 2_000, sells: 2_000, unique: 800, volume: 400_000 };
  return {
    data: {
      id: `solana_${o.address ?? 'P1'}`,
      type: 'pool',
      attributes: {
        address: o.address ?? 'P1',
        reserve_in_usd: String(o.reserve ?? 600_000),
        quote_token_liquidity_usd: o.quoteLiquidity === undefined ? '300000' : o.quoteLiquidity === null ? null : String(o.quoteLiquidity),
        base_token_liquidity_usd: '300000',
        transactions: {
          h1: { buys: 100, sells: 100, buyers: 50, sellers: 40, unique_traders: 80 },
          h24: { buys: h24.buys, sells: h24.sells, buyers: 400, sellers: 400, unique_traders: h24.unique },
        },
        volume_usd: { h1: '20000', h24: String(h24.volume) },
        buy_volume_usd: { h1: '12000', h24: '200000' },
        sell_volume_usd: { h1: '8000', h24: '200000' },
      },
      relationships: { base_token: { data: { id: `solana_${o.baseIsToken === false ? SOL : MINT}` } }, quote_token: { data: { id: `solana_${o.baseIsToken === false ? MINT : SOL}` } } },
    },
    included: null,
  } as unknown as Pool;
}

const info = (attributes: Record<string, unknown> = {}): TokenInfo => ({ id: `solana_${MINT}`, type: 'token', attributes }) as unknown as TokenInfo;
const traders = (...rows: Record<string, unknown>[]): CgResult<TopTrader[]> => ok(rows as unknown as TopTrader[]);

function input(o: Partial<ActivityInput> & { trades?: CgResult<Paged<Trade>> | null } = {}): ActivityInput {
  return {
    mint: MINT,
    tokenPools: ok(tokenPools(poolItem('P1', 600_000, 400_000))),
    tokenInfo: ok(info()),
    pool: ok(poolData()),
    trades: ok(paged(spreadTrades(300))),
    topTraders: traders({ address: 'x', total_buy_count: 1, total_sell_count: 0 }),
    now: NOW,
    ...o,
  };
}

// --------------------------------------------------------------------------------------- small parts

describe('CoinGecko numbers', () => {
  it('reads strings and numbers, and never turns missing into 0', () => {
    expect(num('1.5')).toBe(1.5);
    expect(num(2)).toBe(2);
    for (const missing of [null, undefined, '', 'abc', Number.NaN, Number.POSITIVE_INFINITY]) expect(num(missing)).toBeNull();
  });
});

describe('confidence', () => {
  const gap = (code: Gap['code']): Gap => ({ code, note: '' });
  it('drops one step per gap and never below low', () => {
    expect(confidenceFrom([])).toBe('high');
    expect(confidenceFrom([gap('short_sample')])).toBe('medium');
    expect(confidenceFrom([gap('short_sample'), gap('top_traders_missing')])).toBe('low');
    expect(confidenceFrom([gap('short_sample'), gap('top_traders_missing'), gap('stale')])).toBe('low');
  });
});

describe('the main pool', () => {
  it('is the busiest pool among those with enough depth', () => {
    const main = pickMainPool(tokenPools(poolItem('deep-quiet', 100_000, 1_000), poolItem('deep-busy', 50_000, 9_000), poolItem('shallow-busiest', 5_000, 90_000)).data);
    expect(main).toEqual({ address: 'deep-busy', deepEnough: true, volumeShare: 9_000 / 100_000 });
  });

  it('falls back to the busiest pool that holds anything and traded, and says so', () => {
    const main = pickMainPool(tokenPools(poolItem('a', 3_000, 500), poolItem('b', 1_500, 2_000), poolItem('empty', 0, 50_000)).data);
    expect(main?.address).toBe('b');
    expect(main?.deepEnough).toBe(false);
  });

  it('is null when no pool holds anything or traded', () => {
    expect(pickMainPool(tokenPools(poolItem('a', 0, 100), poolItem('b', 5_000, 0), poolItem('c', null, null)).data)).toBeNull();
    expect(pickMainPool([])).toBeNull();
  });
});

describe('depth', () => {
  it("reads the other side's liquidity, whichever side the token is on", () => {
    const tokenIsBase = poolData({ quoteLiquidity: 120_000 });
    expect(depthOf(tokenIsBase.data, MINT)).toEqual({ usd: 120_000, from: 'composition' });
    const tokenIsQuote = poolData({ baseIsToken: false });
    expect(depthOf(tokenIsQuote.data, MINT)).toEqual({ usd: 300_000, from: 'composition' });
  });

  it('counts the smaller side when the two sides differ over 10 times (a mispriced side)', () => {
    const p = poolData({ quoteLiquidity: 1_893_000_000 });
    (p.data.attributes as unknown as Record<string, unknown>).base_token_liquidity_usd = '179000';
    expect(depthOf(p.data, MINT)).toEqual({ usd: 179_000, from: 'smaller_side' });
    (p.data.attributes as unknown as Record<string, unknown>).quote_token_liquidity_usd = '1790000';
    expect(depthOf(p.data, MINT)).toEqual({ usd: 1_790_000, from: 'composition' }); // exactly 10×: kept
  });

  it('falls back to half the reserve when composition is missing', () => {
    expect(depthOf(poolData({ quoteLiquidity: null, reserve: 80_000 }).data, MINT)).toEqual({ usd: 40_000, from: 'half_reserve' });
  });
});

describe('age and the established market', () => {
  it('takes the earlier of the launchpad date and the earliest pool, as a lower bound', () => {
    const pools = tokenPools(poolItem('a', 1, 1, '2026-11-28T12:00:00Z'), poolItem('b', 1, 1, '2026-12-01T12:00:00Z')).data;
    expect(ageOf(info({ launchpad_details: { completed_at: '2026-11-08T12:00:00Z' } }), pools, NOW)).toEqual({ days: 30, from: 'launchpad' });
    expect(ageOf(info(), pools, NOW)).toEqual({ days: 10, from: 'earliest_pool' });
    expect(ageOf(null, [], NOW)).toEqual({ days: null, from: null });
  });

  it("measures the market's depth over all its pools", () => {
    expect(marketDepthOf(tokenPools(poolItem('a', 400_000, 1), poolItem('b', 200_000, 1), poolItem('c', null, 1)).data)).toBe(300_000);
    expect(marketDepthOf(tokenPools(poolItem('c', null, 1)).data)).toBeNull();
  });

  it('needs market depth, and age or a CoinGecko listing', () => {
    const deep = 300_000;
    const young = { days: 5, from: 'earliest_pool' as const };
    const old = { days: 40, from: 'earliest_pool' as const };
    expect(isEstablished(deep, old, info())).toBe(true);
    expect(isEstablished(deep, young, info())).toBe(false);
    expect(isEstablished(deep, young, info({ coingecko_coin_id: 'x' }))).toBe(true);
    expect(isEstablished(100_000, old, info({ coingecko_coin_id: 'x' }))).toBe(false);
    expect(isEstablished(null, { days: null, from: null }, null)).toBe(false);
  });
});

describe('the trade sample', () => {
  it("reads the token's price from whichever side the token is on", () => {
    const s = parseSample(paged([trade('a', 'buy', 10, 0, 2), trade('a', 'sell', 10, 1, 3)]), MINT);
    expect(s.trades.map((t) => t.price)).toEqual([2, 3]);
    expect(s.spanMinutes).toBe(1);
    expect(s.dropped).toBe(0);
  });

  it('drops a trade with no wallet, a negative or missing volume, a bad time or no price', () => {
    const bad = [
      trade('', 'buy', 10),
      trade('a', 'buy', -1),
      trade('a', 'buy', 10, 0, 1, { volume_in_usd: null }),
      trade('a', 'buy', 10, 0, 1, { block_timestamp: 'yesterday' }),
      trade('a', 'buy', 10, 0, 0),
      trade('a', 'buy', 10, 0, 1, { to_token_address: 'SomeOtherMint' }),
      trade('a', 'swap' as 'buy', 10),
    ];
    const s = parseSample(paged([...bad, trade('a', 'sell', 10)]), MINT);
    expect(s.trades).toHaveLength(1);
    expect(s.dropped).toBe(bad.length);
  });

  it('has no span when it holds no trades', () => {
    expect(parseSample(null, MINT)).toMatchObject({ trades: [], spanMinutes: null, pages: 0 });
  });

  it('covers the 24 hours before now', () => {
    expect(sampleWindow(NOW)).toEqual({ from: '2026-12-07T12:00', to: '2026-12-08T12:00' });
  });
});

describe('A5, A6 and A8', () => {
  const sample = (ts: Trade[]) => parseSample(paged(ts), MINT).trades;

  it('A5 counts the five busiest wallets', () => {
    const ts = [...Array.from({ length: 6 }, (_, i) => trade(`busy${i}`, 'buy', 10)).flatMap((t) => [t, t]), ...spreadTrades(8)];
    const { share, busiest } = topFiveShare(sample(ts));
    expect(busiest).toHaveLength(5);
    expect(share).toBeCloseTo(10 / 20);
    expect(topFiveShare([]).share).toBeNull();
  });

  it('A6 is the share under $5, and A8 the share flagged anomalous', () => {
    const ts = sample([trade('a', 'buy', 4.99), trade('b', 'buy', 5), trade('c', 'sell', 100, 0, 1, { is_anomalous: true }), trade('d', 'sell', 1)]);
    expect(microShare(ts)).toBe(0.5);
    expect(anomalousShare(ts)).toBe(0.25);
    expect(microShare([])).toBeNull();
    expect(anomalousShare([])).toBeNull();
  });
});

describe('A7, round-trip wallets', () => {
  it('needs enough trades, each direction at least 20%, and prices within 2%', () => {
    expect(isRoundTrip(10, 10, 1, 1)).toBe(true);
    expect(isRoundTrip(9, 10, 1, 1)).toBe(false); // 19 trades
    expect(isRoundTrip(67, 170, 1, 1.005)).toBe(true); // the Dec 8 bots: uneven counts, same price
    expect(isRoundTrip(3, 30, 1, 1)).toBe(false); // under 20% sells
    expect(isRoundTrip(10, 10, 1, 1.03)).toBe(false); // 2.9% apart
    expect(isRoundTrip(10, 10, 1.02, 1)).toBe(true); // 1.96% of the larger price
    expect(isRoundTrip(10, 10, null, 1)).toBe(false);
  });

  it('finds them in top traders and in the sample, once each', () => {
    const botTrades = [...Array.from({ length: 12 }, (_, i) => trade('sampleBot', 'buy', 10, i)), ...Array.from({ length: 12 }, (_, i) => trade('sampleBot', 'sell', 10, i))];
    const s = parseSample(paged([...botTrades, ...Array.from({ length: 30 }, (_, i) => trade('topBot', i % 2 ? 'buy' : 'sell', 10, i))]), MINT);
    const top = traders(
      { address: 'topBot', total_buy_count: 400, total_sell_count: 380, average_buy_price_usd: '1.00', average_sell_price_usd: '1.01' },
      { address: 'holder', total_buy_count: 40, total_sell_count: 0, average_buy_price_usd: '1', average_sell_price_usd: null },
    );
    const rt = roundTripWallets(top, s);
    expect([...rt.wallets].sort()).toEqual(['sampleBot', 'topBot']);
    expect(rt.sources).toEqual(['top_traders', 'sample']);
    expect(rt.details.find((d) => d.wallet === 'topBot')?.source).toBe('top_traders');
    expect(roundTripWallets(failed(), s).sources).toEqual(['sample']);
  });
});

// --------------------------------------------------------------------------------------- the answer

describe('the activity answer', () => {
  it('is spread when trades are spread across many traders, at high confidence', () => {
    const a = activityAnswer(input());
    expect(a.label).toBe('spread');
    expect(a.confidence).toBe('high');
    expect(a.gaps).toEqual([]);
    expect(a.mainPool).toBe('P1');
  });

  it('is mostly a few wallets when the five busiest make half the trades of a big enough sample', () => {
    const few = [...Array.from({ length: 5 }, (_, w) => Array.from({ length: 20 }, (_, i) => trade(`few${w}`, 'buy', 50, i))).flat(), ...spreadTrades(60)];
    // A young market: on an established one, wallets trading one way this often are set aside (A9).
    const young = ok(tokenPools(poolItem('P1', 600_000, 400_000, '2026-12-01T00:00:00Z')));
    const a = activityAnswer(input({ trades: ok(paged(few)), tokenPools: young }));
    expect(a.established).toBe(false);
    expect(a.signals.A5.value).toBeCloseTo(100 / 160);
    expect(a.label).toBe('few_wallets');
    expect(a.evidence.filter((e) => e.kind === 'wallet')).toHaveLength(5);
  });

  it('is mixed, not few wallets, when the sample is too small to say', () => {
    const few = Array.from({ length: 5 }, (_, w) => Array.from({ length: 10 }, (_, i) => trade(`few${w}`, 'buy', 50, i * 2))).flat();
    const a = activityAnswer(input({ trades: ok(paged(few)) }));
    expect(a.signals.A5.value).toBe(1);
    expect(a.label).toBe('mixed');
    expect(a.gaps.map((g) => g.code)).toContain('short_sample');
  });

  it('is not spread when most trades are micro-trades, and says so', () => {
    const a = activityAnswer(input({ trades: ok(paged(spreadTrades(300, 1, 1))) }));
    expect(a.label).toBe('mixed');
    expect(a.lines).toContainEqual({ code: 'micro_trades', value: 1 });
  });

  it('is not spread with too few unique traders in 24 hours', () => {
    const pool = ok(poolData({ h24: { buys: 150, sells: 150, unique: 150, volume: 30_000 } }));
    expect(activityAnswer(input({ pool })).label).toBe('mixed');
  });

  it('sets round-trip wallets aside on an established market and names them', () => {
    const bots = Array.from({ length: 2 }, (_, w) => Array.from({ length: 150 }, (_, i) => trade(`bot${w}`, i % 2 ? 'buy' : 'sell', 500, i % 600))).flat();
    const trades = ok(paged([...bots, ...spreadTrades(300)]));
    const established = activityAnswer(input({ trades, tokenInfo: ok(info({ coingecko_coin_id: 'x' })) }));
    expect(established.established).toBe(true);
    expect(established.signals.A7.value?.wallets).toBe(2);
    expect(established.label).toBe('spread');
    expect(established.lines).toContainEqual({ code: 'market_makers', value: 300 / 600, count: 2 });

    // The same trades on a young market count, and two wallets make half of them.
    const young = activityAnswer(input({ trades, tokenPools: ok(tokenPools(poolItem('P1', 600_000, 400_000, '2026-12-01T00:00:00Z'))) }));
    expect(young.established).toBe(false);
    expect(young.label).toBe('few_wallets');
    expect(young.lines.map((l) => l.code)).not.toContain('market_makers');
  });

  it('sets order-splitting wallets aside on an established market and names them (A9)', () => {
    // Three wallets cut one order each into many trades: two buy only, one sells 23 of 25 times.
    const buyer = (w: string) => Array.from({ length: 60 }, (_, i) => trade(w, 'buy', 167, i));
    const seller = Array.from({ length: 25 }, (_, i) => trade('seller', i < 2 ? 'buy' : 'sell', 80, i));
    const trades = ok(paged([...buyer('dca1'), ...buyer('dca2'), ...seller, ...spreadTrades(300)]));
    const established = activityAnswer(input({ trades, tokenInfo: ok(info({ coingecko_coin_id: 'x' })) }));
    expect(established.established).toBe(true);
    expect(established.signals.A9.value).toEqual({ wallets: 3, share: 145 / 445 });
    expect(established.label).toBe('spread');
    expect(established.lines).toContainEqual({ code: 'order_splitting', value: 145 / 445, count: 3 });
    expect(established.evidence).toContainEqual({ kind: 'wallet', address: 'seller', note: 'order splitting: 2 buys, 23 sells in the sample' });

    // The same trades on a young market count: a team selling in slices is what A5 should see.
    const young = activityAnswer(input({ trades, tokenPools: ok(tokenPools(poolItem('P1', 600_000, 400_000, '2026-12-01T00:00:00Z'))) }));
    expect(young.established).toBe(false);
    expect(young.signals.A9.value?.wallets).toBe(3);
    expect(young.lines.map((l) => l.code)).not.toContain('order_splitting');
    expect(young.signals.A5.value).toBeGreaterThan(established.signals.A5.value as number);
  });

  it('finds order splitters only above both thresholds, and never counts a round-trip wallet twice', () => {
    const few = Array.from({ length: 19 }, (_, i) => trade('few', 'buy', 50, i));
    const mixed = Array.from({ length: 30 }, (_, i) => trade('mixed', i < 4 ? 'sell' : 'buy', 50, i)); // 87% one way
    const enough = Array.from({ length: 20 }, (_, i) => trade('enough', i < 2 ? 'sell' : 'buy', 50, i)); // 90%
    expect([...orderSplitters(parseSample(paged([...few, ...mixed, ...enough]), MINT).trades)]).toEqual(['enough']);

    const bots = Array.from({ length: 150 }, (_, i) => trade('bot', i % 2 ? 'buy' : 'sell', 500, i));
    const a = activityAnswer(input({ trades: ok(paged([...bots, ...spreadTrades(300)])), tokenInfo: ok(info({ coingecko_coin_id: 'x' })) }));
    expect(a.signals.A7.value?.wallets).toBe(1);
    expect(a.signals.A9.value?.wallets).toBe(0);
    expect(a.lines.map((l) => l.code)).not.toContain('order_splitting');
  });

  it('adds the turnover line off an established market', () => {
    const pool = ok(poolData({ quoteLiquidity: 10_000, h24: { buys: 2_000, sells: 2_000, unique: 800, volume: 400_000 } }));
    const a = activityAnswer(input({ pool, tokenPools: ok(tokenPools(poolItem('P1', 20_000, 400_000))) }));
    expect(a.established).toBe(false);
    expect(a.marketDepth).toBe(10_000);
    expect(a.signals.A3.value).toBe(40);
    expect(a.lines).toContainEqual({ code: 'turnover', value: 40 });

    // An established market's turnover is shown as a fact (A3) but never adds the line.
    expect(activityAnswer(input({ pool })).lines.map((l) => l.code)).not.toContain('turnover');
  });

  it('gives no label without trades, at low confidence', () => {
    const a = activityAnswer(input({ trades: ok(paged([])) }));
    expect(a.label).toBeNull();
    expect(a.confidence).toBe('low');
    expect(a.lines).toContainEqual({ code: 'no_trades' });
    expect(a.signals.A5).toMatchObject({ value: null, missing: 'no trades in the sample' });
  });

  it('gives no label without a main pool or its data, and never reads missing as 0', () => {
    const none = activityAnswer(input({ tokenPools: ok(tokenPools(poolItem('drained', 0, 0))), pool: null, trades: null }));
    expect(none.label).toBeNull();
    expect(none.mainPool).toBeNull();
    expect(none.gaps.map((g) => g.code)).toEqual(['no_main_pool']); // no "short sample" without a pool to sample
    expect(none.signals.A1.value).toBeNull();
    expect(none.signals.A3).toMatchObject({ value: null, missing: 'depth' });
    expect(none.uniqueTraders24h).toBeNull();

    const failedPool = activityAnswer(input({ pool: failed('rate_limited') }));
    expect(failedPool.label).toBeNull();
  });

  it('drops confidence for missing top traders, a shallow or minor main pool, dropped trades and stale data', () => {
    const a = activityAnswer(
      input({
        tokenPools: { ...ok(tokenPools(poolItem('P1', 4_000, 1_000), poolItem('other', 3_000, 5_000))), freshness: 'stale' },
        topTraders: failed('missing'),
        trades: ok(paged([...spreadTrades(300), trade('', 'buy', 1)])),
      }),
    );
    expect(a.mainPool).toBe('other');
    expect(a.gaps.map((g) => g.code)).toEqual(['top_traders_missing', 'main_pool_shallow', 'value_dropped', 'stale']);
    expect(a.lines).toContainEqual({ code: 'value_dropped', count: 1 });
    expect(a.confidence).toBe('low');
  });

  it('caps the evidence', () => {
    const many = Array.from({ length: 80 }, (_, w) => Array.from({ length: 24 }, (_, i) => trade(`rt${w}`, i % 2 ? 'buy' : 'sell', 50, i))).flat();
    expect(activityAnswer(input({ trades: ok(paged(many)) })).evidence.length).toBeLessThanOrEqual(EVIDENCE_MAX);
  });

  it('treats a wallet address that looks like markup as just another wallet', () => {
    const odd = '<img src=x onerror=alert(1)>';
    const a = activityAnswer(input({ trades: ok(paged([...spreadTrades(300), trade(odd, 'buy', 10)])) }));
    expect(a.label).toBe('spread');
  });
});

// --------------------------------------------------------------------------------------- coverage

describe('confidence and coverage', () => {
  const inputs = ['tokenPools', 'tokenInfo', 'pool', 'trades', 'topTraders'] as const;

  it('starts from an answer at high confidence with every input read', () => {
    const a = activityAnswer(input());
    expect(a.confidence).toBe('high');
    expect(Object.values(a.coverage).map((c) => c.status)).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
    expect(a.coverage.trades!.pages).toEqual([]);
  });

  for (const name of inputs) {
    for (const status of ['error', 'missing'] as const) {
      it(`drops below high and says why when ${name} is ${status}`, () => {
        const base = activityAnswer(input());
        const a = activityAnswer(input({ [name]: failed(status) }));
        expect(a.confidence).not.toBe('high');
        expect(a.coverage[name]!.status).toBe(status);
        const notes = a.gaps.map((g) => g.note);
        expect(notes.length).toBeGreaterThan(base.gaps.length);
        expect(a.lines.map((l) => l.code), 'a failed read is never "no trades"').not.toContain('no_trades');
        if (name === 'topTraders') expect(a.gaps.map((g) => g.code)).toContain('top_traders_missing');
        else expect(notes.join(' | ')).toMatch(new RegExp(status === 'missing' ? 'came back empty' : 'failed'));
      });
    }
  }

  it('names an input that was not fetched because there was no pool', () => {
    const a = activityAnswer(input({ tokenPools: ok(tokenPools(poolItem('drained', 0, 0))), pool: null, trades: null }));
    expect(a.coverage.pool!.status).toBe('not_fetched');
    expect(a.gaps.map((g) => g.code)).toEqual(['no_main_pool']);
  });
});

// --------------------------------------------------------------------------------------- recordings

describe('the validation recordings', () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    t = await testDb();
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await t.client.close();
  });

  const answers = new Map<string, ReturnType<typeof activityAnswer>>();
  async function answer(folder: string) {
    if (!answers.has(folder)) {
      await emptyTables(t.client);
      const rec = readRecording(folder);
      const now = new Date(rec.recordedAt);
      answers.set(folder, activityAnswer(await gatherActivity(recordedModule(folder, t.db, () => now), rec.mint, now)));
    }
    return answers.get(folder)!;
  }

  for (const folder of recordingFolders()) {
    it(`${folder}: answers without throwing, with every number finite or null`, async () => {
      const a = await answer(folder);
      expect(['few_wallets', 'mixed', 'spread', null]).toContain(a.label);
      const numbers = JSON.stringify(a.signals).match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? [];
      for (const n of numbers) expect(Number.isFinite(Number(n))).toBe(true);
      expect(a.evidence.length).toBeLessThanOrEqual(EVIDENCE_MAX);
    });
  }

  it('never calls the deep, healthy controls mostly a few wallets', async () => {
    for (const folder of ['ZEREBRO-8x5V', 'ACT-GJAF', 'JUP-JUPy', 'BONK-DezX', 'SOL-So11']) expect((await answer(folder)).label, folder).not.toBe('few_wallets');
  });

  it('sees every deep control as an established market and sets its market makers aside', async () => {
    for (const folder of ['ZEREBRO-8x5V', 'ACT-GJAF', 'JUP-JUPy', 'BONK-DezX', 'SOL-So11']) {
      const a = await answer(folder);
      expect(a.established, folder).toBe(true);
      expect(a.lines.map((l) => l.code), folder).toContain('market_makers');
    }
    expect((await answer('SOL-So11')).label).toBe('spread');
  });

  it('says QI is mostly micro-trades', async () => {
    expect((await answer('QI-9xtn')).lines.map((l) => l.code)).toContain('micro_trades');
  });

  it('gives no label for the drained pools', async () => {
    for (const folder of ['QI-lookalike-6S1K', 'QRL-7zob', 'FEPE-ECCn', 'QUANTONK-12YJ']) expect((await answer(folder)).label, folder).toBeNull();
  });
});
