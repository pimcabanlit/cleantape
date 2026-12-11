// The exit answer (docs/methodology.md, The exit answer): the exit pool, the depth of all pools, the
// holders counted, the removals, the rules and confidence on small hand-made inputs, then every
// validation recording end to end through the real CoinGecko module.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CgResult, HoldersChart, LiquidityEvent, Paged, Pool, Pools, TokenPools, TopHolder } from '../server/coingecko';
import {
  BURN_ADDRESS,
  allPoolsDepth,
  countHolders,
  exitAnswer,
  holderGrowth,
  parseRemovals,
  pickExitPool,
  type ExitInput,
} from '../server/checks/exit';
import { gatherExit } from '../server/checks/gather';
import { EVIDENCE_MAX } from '../server/limits';
import { emptyTables, testDb } from './db';
import { readRecording, recordedModule, recordingFolders } from './recorded';

const MINT = 'TokenMint1111111111111111111111111111111111';
const SOL = 'So11111111111111111111111111111111111111112';
const NOW = new Date('2026-12-08T12:00:00Z');

const ok = <T>(data: T): CgResult<T> => ({ status: 'ok', data, fetchedAt: NOW, freshness: 'live', cacheKey: 'k' });
const failed = <T>(status: CgResult<T>['status'] = 'error'): CgResult<T> => ({ status, data: null, fetchedAt: null, freshness: null, cacheKey: 'k' });

function poolItem(address: string, reserve: number | null, volume24: number | null) {
  return { id: `solana_${address}`, type: 'pool', attributes: { address, reserve_in_usd: reserve === null ? null : String(reserve), volume_usd: { h24: volume24 === null ? null : String(volume24) }, pool_created_at: '2025-01-01T00:00:00Z' } };
}
const tokenPools = (...items: ReturnType<typeof poolItem>[]): TokenPools => ({ data: items, included: null }) as unknown as TokenPools;

/** A pool's data with composition: `other` USD on the SOL side, the same on the token's side. */
function poolData(address: string, other: number | null, o: { reserve?: number; volume24?: number; locked?: number | null } = {}): Pool['data'] {
  return {
    id: `solana_${address}`,
    type: 'pool',
    attributes: {
      address,
      reserve_in_usd: String(o.reserve ?? (other ?? 0) * 2),
      quote_token_liquidity_usd: other === null ? null : String(other),
      base_token_liquidity_usd: other === null ? null : String(other),
      volume_usd: { h24: String(o.volume24 ?? 50_000) },
      locked_liquidity_percentage: o.locked === undefined ? '100.0' : o.locked === null ? null : String(o.locked),
    },
    relationships: { base_token: { data: { id: `solana_${MINT}` } }, quote_token: { data: { id: `solana_${SOL}` } } },
  } as unknown as Pool['data'];
}
const pools = (...items: Pool['data'][]): Pools => ({ data: items, included: null }) as unknown as Pools;

function holder(address: string, value: number, buys: number | null, o: { label?: string | null; pct?: number; pnl?: number } = {}): TopHolder {
  return { address, label: o.label ?? null, value: String(value), percentage: String(o.pct ?? 1), total_buy_count: buys, unrealized_pnl_usd: o.pnl === undefined ? null : String(o.pnl) } as unknown as TopHolder;
}
/** `n` market buyers worth `each`, named b0, b1, … */
const buyers = (n: number, each: number) => Array.from({ length: n }, (_, i) => holder(`b${i}`, each, 3));

let seq = 0;
/** A removal of `solUsd` worth of SOL (and as much of the token), `hoursAgo` before NOW. */
function removal(solUsd: number, hoursAgo = 1, stated: number | null = solUsd * 2): LiquidityEvent {
  seq += 1;
  return {
    id: `e${seq}`,
    type: 'liquidity_event',
    attributes: {
      tx_hash: `tx${seq}`,
      block_timestamp: new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString(),
      kind: 'remove',
      base_token_address: MINT,
      base_token_amount: '1000000',
      base_token_price_in_usd: '1',
      quote_token_address: SOL,
      quote_token_amount: String(solUsd / 100),
      quote_token_price_in_usd: '100',
      volume_in_usd: stated === null ? null : String(stated),
    },
  } as unknown as LiquidityEvent;
}
const paged = <T>(items: T[]): Paged<T> => ({ items, pages: 1, complete: true, parts: [] });
const chart = (...counts: number[]): HoldersChart =>
  ({ list: counts.map((n, i) => [new Date(NOW.getTime() - (counts.length - 1 - i) * 86_400_000).toISOString(), n]), token: null }) as unknown as HoldersChart;

function input(o: Partial<ExitInput> = {}): ExitInput {
  return {
    mint: MINT,
    tokenPools: ok(tokenPools(poolItem('P1', 400_000, 100_000), poolItem('P2', 200_000, 10_000))),
    pools: ok(pools(poolData('P1', 200_000), poolData('P2', 100_000))),
    pool: ok({ data: poolData('P1', 200_000), included: null }),
    topHolders: ok(buyers(40, 1_000)),
    holdersChart: ok(chart(1_000, 1_100)),
    removals: ok(paged([])),
    now: NOW,
    ...o,
  };
}

// --------------------------------------------------------------------------------------- small parts

describe('the exit pool', () => {
  it('is the main pool when there is one', () => {
    expect(pickExitPool(tokenPools(poolItem('quiet', 400_000, 1_000), poolItem('busy', 50_000, 90_000)).data)).toBe('busy');
  });

  it("is a drained token's pool with the largest reserve, then volume, then the first listed", () => {
    expect(pickExitPool(tokenPools(poolItem('a', 0.05, 0), poolItem('b', 0.24, 0)).data)).toBe('b');
    expect(pickExitPool(tokenPools(poolItem('a', 0, 0), poolItem('b', 0, 0)).data)).toBe('a');
    expect(pickExitPool([])).toBeNull();
  });
});

describe('the depth of all pools', () => {
  it("adds each pool's other side, or half its reserve where composition is missing", () => {
    const d = allPoolsDepth(pools(poolData('a', 200_000), poolData('b', null, { reserve: 60_000 })), MINT);
    expect(d).toEqual({ usd: 230_000, estimatedShare: 30_000 / 230_000, pools: 2, capped: 0 });
  });

  it('is null with no pool data, never 0', () => {
    expect(allPoolsDepth(null, MINT)).toEqual({ usd: null, estimatedShare: null, pools: 0, capped: 0 });
  });
});

describe('E1, the holders counted', () => {
  it('never counts a pool account, a pool address or the burn address', () => {
    const { counted, removed } = countHolders(
      [
        holder('lp', 9e6, null, { label: 'LP' }),
        holder('auth', 9e6, null, { label: 'Pool Authority' }),
        holder('P1', 9e6, null),
        holder(BURN_ADDRESS, 9e6, null),
        holder('exchange', 5e6, null, { label: 'Wallet 3' }),
        holder('buyer', 1e3, 2),
        holder('bad', -5, 2),
      ],
      new Set(['P1']),
    );
    expect(counted.map((h) => h.address)).toEqual(['exchange', 'buyer']);
    expect(removed).toEqual({ pool: 3, burn: 1 });
  });
});

describe('the removals', () => {
  it('values each at twice its other side, whichever side the token is on, over the last 7 days', () => {
    const quoteIsToken = removal(1_000);
    const a = quoteIsToken.attributes as unknown as Record<string, unknown>;
    Object.assign(a, { base_token_address: SOL, base_token_amount: '10', base_token_price_in_usd: '100', quote_token_address: MINT });
    const { removals } = parseRemovals(paged([removal(5_000), quoteIsToken, removal(9_999, 24 * 8)]), MINT, NOW);
    expect(removals.map((r) => r.usd)).toEqual([10_000, 2_000]);
  });

  it("leaves out a stated value that can't be true, keeping the other side's", () => {
    const { removals, suspect } = parseRemovals(paged([removal(78_000, 1, 11_555_204_093)]), MINT, NOW);
    expect(removals[0]).toMatchObject({ usd: 156_000, stated: null });
    expect(suspect).toBe(1);
  });

  it('drops a removal with no price on its other side', () => {
    const e = removal(1_000);
    (e.attributes as unknown as Record<string, unknown>).quote_token_price_in_usd = null;
    expect(parseRemovals(paged([e]), MINT, NOW)).toMatchObject({ removals: [], dropped: 1 });
  });
});

describe('E9, holder growth', () => {
  it('is the latest count over the earliest, or null', () => {
    expect(holderGrowth(chart(1_000, 1_050, 1_100))).toBeCloseTo(1.1);
    expect(holderGrowth(chart(1_000))).toBeNull();
    expect(holderGrowth(null)).toBeNull();
  });
});

// --------------------------------------------------------------------------------------- the answer

describe('the exit answer', () => {
  it('is deep when market buyers hold little against the pools, at high confidence', () => {
    const a = exitAnswer(input());
    expect(a.signals.E4.value).toBeCloseTo(40_000 / 300_000);
    expect(a.label).toBe('deep');
    expect(a.confidence).toBe('high');
    expect(a.exitPool).toBe('P1');
    expect(a.signals.E7.value).toBe(1);
  });

  it('is thin when market buyers hold more than twice the depth', () => {
    const a = exitAnswer(input({ topHolders: ok(buyers(40, 20_000)) }));
    expect(a.signals.E4.value).toBeCloseTo(800_000 / 300_000);
    expect(a.label).toBe('thin');
  });

  it('is tight between the two, and when one buyer alone holds over a tenth of the depth', () => {
    expect(exitAnswer(input({ topHolders: ok(buyers(40, 7_500)) })).label).toBe('tight');
    const one = exitAnswer(input({ topHolders: ok([holder('whale', 40_000, 5, { pct: 4 }), ...buyers(39, 100)]) }));
    expect(one.signals.E6.value).toEqual({ ratio: 40_000 / 300_000, supply: 0.04 });
    expect(one.label).toBe('tight');
  });

  it('is never deep when the pools hold under $10k in all', () => {
    const small = { tokenPools: ok(tokenPools(poolItem('P1', 8_000, 100))), pools: ok(pools(poolData('P1', 4_000))), pool: ok({ data: poolData('P1', 4_000), included: null }) };
    const a = exitAnswer(input({ ...small, topHolders: ok(buyers(40, 1)) }));
    expect(a.signals.E4.value).toBeLessThan(0.5);
    expect(a.label).toBe('tight');
  });

  it('is thin when the liquidity was pulled, links the removals and hides holder values', () => {
    const drained = {
      tokenPools: ok(tokenPools(poolItem('P1', 0.24, 0))),
      pools: ok(pools(poolData('P1', 0.12))),
      pool: ok({ data: poolData('P1', 0.12, { volume24: 0 }), included: null }),
      removals: ok(paged([removal(90_000, 30), removal(5_000, 40)])),
      topHolders: ok([holder('dev', 53_200_000, null, { pct: 87 }), ...buyers(24, 10)]),
    };
    const a = exitAnswer(input(drained));
    expect(a.label).toBe('thin');
    expect(a.lines[0]).toMatchObject({ code: 'liquidity_removed', count: 2 });
    expect(a.signals.E8.value?.removedUsd).toBe(190_000);
    expect(a.evidence.filter((e) => e.kind === 'event').map((e) => e.tx_hash)).toHaveLength(2);
    for (const id of ['E4', 'E5', 'E6'] as const) expect(a.signals[id].value, id).toBeNull();
    expect(a.signals.E2.value?.value).toBeNull();
    expect(a.evidence.filter((e) => e.kind === 'holder').every((e) => e.value_usd === null)).toBe(true);
    expect(a.lines.map((l) => l.code)).not.toContain('outside_market');
  });

  it('is thin when the pool is empty after trading, with no removals tracked', () => {
    const a = exitAnswer(
      input({
        pool: ok({ data: poolData('P1', 200, { reserve: 400, volume24: 2_000_000 }), included: null }),
        removals: failed('not_tracked'),
      }),
    );
    expect(a.label).toBe('thin');
    expect(a.lines).toContainEqual({ code: 'pool_empty' });
    expect(a.signals.E8).toMatchObject({ value: null, missing: 'not tracked for this DEX' });
    expect(a.gaps).toEqual([]); // "not tracked" is not a gap
  });

  it("sets apart wallets that didn't buy on the market, and says it can't tell when they hold most", () => {
    const a = exitAnswer(input({ topHolders: ok([holder('top', 5_000_000, null, { pct: 46 }), ...buyers(39, 1_000)]) }));
    expect(a.signals.E3.value).toMatchObject({ count: 1, value: 5_000_000 });
    expect(a.lines).toContainEqual({ code: 'outside_market', value: 5_000_000 / 300_000, count: 1 });
    expect(a.gaps.map((g) => g.code)).toEqual(['outside_market_majority']);
    expect(a.confidence).toBe('low');
    expect(a.label).toBe('deep'); // from market buyers alone, shown at low confidence
  });

  it('gives no label with fewer than 20 holders, or without a pool', () => {
    const few = exitAnswer(input({ topHolders: ok(buyers(12, 1_000)) }));
    expect(few.label).toBeNull();
    expect(few.confidence).toBe('low');
    expect(few.gaps.map((g) => g.code)).toContain('holders_missing');

    const none = exitAnswer(input({ topHolders: failed('missing') }));
    expect(none.label).toBeNull();
    expect(none.signals.E1).toMatchObject({ value: null, missing: 'top holders not returned' });
    // No holders read means no market buyers counted: no ratio, not a ratio of 0 (Dec 11's lock).
    for (const k of ['E4', 'E5', 'E6'] as const) expect(none.signals[k], k).toMatchObject({ value: null, missing: 'top holders not returned' });
    const empty = exitAnswer(input({ topHolders: ok([]) }));
    expect(empty.label).toBeNull();
    expect(empty.signals.E4).toMatchObject({ value: null, missing: 'top holders not returned' });

    const noPool = exitAnswer(input({ tokenPools: ok(tokenPools()), pools: null, pool: null, removals: null }));
    expect(noPool.label).toBeNull();
    expect(noPool.exitPool).toBeNull();
    expect(noPool.depth.usd).toBeNull();
    expect(noPool.signals.E4.value).toBeNull();
  });

  it('drops confidence for estimated depth, a dropped value and stale data', () => {
    const a = exitAnswer(
      input({
        pools: { ...ok(pools(poolData('P1', null, { reserve: 400_000 }), poolData('P2', 10_000))), freshness: 'stale' },
        removals: ok(paged([removal(1_000, 1, 1e12)])),
      }),
    );
    expect(a.gaps.map((g) => g.code)).toEqual(['depth_estimated', 'value_dropped', 'stale']);
    expect(a.lines).toContainEqual({ code: 'value_dropped', count: 1 });
    expect(a.confidence).toBe('low');
  });

  it('caps the evidence', () => {
    const many = ok(pools(...Array.from({ length: 30 }, (_, i) => poolData(`P${i}`, 10_000))));
    expect(exitAnswer(input({ pools: many })).evidence.length).toBeLessThanOrEqual(EVIDENCE_MAX);
  });
});

// --------------------------------------------------------------------------------------- coverage

describe('confidence and coverage', () => {
  const inputs = ['tokenPools', 'pools', 'pool', 'topHolders', 'holdersChart', 'removals'] as const;

  it('starts from an answer at high confidence with every input read', () => {
    const a = exitAnswer(input());
    expect(a.confidence).toBe('high');
    expect(Object.keys(a.coverage)).toEqual([...inputs]);
    expect(Object.values(a.coverage).every((c) => c.status === 'ok')).toBe(true);
  });

  for (const name of inputs) {
    for (const status of ['error', 'missing'] as const) {
      it(`drops below high and says why when ${name} is ${status}`, () => {
        const base = exitAnswer(input());
        const a = exitAnswer(input({ [name]: failed(status) }));
        expect(a.confidence).not.toBe('high');
        expect(a.coverage[name]!.status).toBe(status);
        expect(a.gaps.length).toBeGreaterThan(base.gaps.length);
        if (name === 'topHolders') expect(a.gaps.map((g) => g.code)).toContain('holders_missing');
        else expect(a.gaps.map((g) => g.note).join(' | ')).toMatch(new RegExp(status === 'missing' ? 'came back empty' : 'failed'));
      });
    }
  }

  it('says liquidity events are not tracked for the DEX without lowering confidence (methodology, E8)', () => {
    const a = exitAnswer(input({ removals: failed('not_tracked') }));
    expect(a.coverage.removals!.status).toBe('not_tracked');
    expect(a.signals.E8.missing).toBe('not tracked for this DEX');
    expect(a.confidence).toBe('high');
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

  const answers = new Map<string, ReturnType<typeof exitAnswer>>();
  async function answer(folder: string) {
    if (!answers.has(folder)) {
      await emptyTables(t.client);
      const rec = readRecording(folder);
      const now = new Date(rec.recordedAt);
      answers.set(folder, exitAnswer(await gatherExit(recordedModule(folder, t.db, () => now), rec.mint, now)));
    }
    return answers.get(folder)!;
  }
  const DRAINED = ['QI-lookalike-6S1K', 'QRL-7zob', 'FEPE-ECCn', 'QUANTONK-12YJ'];

  for (const folder of recordingFolders()) {
    it(`${folder}: answers without throwing, with every number finite or null`, async () => {
      const a = await answer(folder);
      expect(['thin', 'tight', 'deep', null]).toContain(a.label);
      const numbers = JSON.stringify(a.signals).match(/-?\d+(\.\d+)?(e[-+]?\d+)?/g) ?? [];
      for (const n of numbers) expect(Number.isFinite(Number(n))).toBe(true);
      expect(a.evidence.length).toBeLessThanOrEqual(EVIDENCE_MAX);
    });
  }

  it('calls every drained pool thin, with its removals summed and linked', async () => {
    for (const folder of DRAINED) {
      const a = await answer(folder);
      expect(a.label, folder).toBe('thin');
      expect(a.lines.map((l) => l.code), folder).toContain('liquidity_removed');
      expect(a.signals.E4.value, folder).toBeNull(); // holder values on an empty pool are not shown
    }
    expect((await answer('FEPE-ECCn')).signals.E8.value?.events).toBe(6);
  });

  it("leaves out QUANTONK's $11.6B removal value, says so, and is below high confidence", async () => {
    const a = await answer('QUANTONK-12YJ');
    expect(a.lines.map((l) => l.code)).toContain('value_dropped');
    expect(a.confidence).not.toBe('high');
    expect(a.evidence.filter((e) => e.kind === 'event').every((e) => e.value_usd === null)).toBe(true);
  });

  it('never calls a deep control thin, and is at low confidence when holders outside the market hold most', async () => {
    for (const folder of ['JUP-JUPy', 'BONK-DezX']) {
      const a = await answer(folder);
      expect(a.label, folder).not.toBe('thin');
      expect(a.label === 'deep' || a.confidence === 'low', folder).toBe(true);
    }
  });

  it("sets ZEREBRO's wallets that didn't buy on the market apart, at low confidence", async () => {
    const a = await answer('ZEREBRO-8x5V');
    expect(a.lines.map((l) => l.code)).toContain('outside_market');
    expect(a.confidence).toBe('low');
  });

  it("counts SOL's mispriced pools at their smaller side, and says so", async () => {
    const a = await answer('SOL-So11');
    expect(a.depth.usd).toBeLessThan(20_000_000); // $9.4 billion before the sanity limit
    expect(a.depth.capped).toBeGreaterThan(5);
    expect(a.gaps.map((g) => g.code)).toContain('value_dropped');
  });

  it("removes SOL's pool accounts from its holders", async () => {
    expect((await answer('SOL-So11')).signals.E1.value?.removed.pool).toBeGreaterThan(10);
  });
});
