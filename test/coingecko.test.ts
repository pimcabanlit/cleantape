// The CoinGecko module through the real SDK, with a fake fetch serving the recorded QRL responses
// (test/fixtures/validation/QRL-7zob/) and made-up answers for the cases the recordings don't hold.
// Every call, a cache hit, each cap refusing, each error state, "not tracked", an empty Beta answer,
// paging, the wallet's privacy and the logs. No network, no key.
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { claim } from '../server/caps';
import { createCoingecko, pruneCache, type ModuleDeps } from '../server/coingecko';
import { cgCache, cgUsage } from '../server/db/schema';
import { DEFAULTS, type Settings } from '../server/settings';
import { emptyTables, testDb } from './db';

const dir = new URL('./fixtures/validation/QRL-7zob/', import.meta.url);
const fixture = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const recording = fixture('recording.json');
const MINT: string = recording.mint;
const POOL: string = recording.mainPool;
const WALLET = '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9';
const KEY = 'test-key-not-real';

type Reply = { status: number; body: unknown };
type Handler = (url: URL) => Reply | undefined;

/** A fake CoinGecko: answers by path, records every request. */
function fakeApi(overrides: Handler[] = []) {
  const requests: { url: URL; key: string | null }[] = [];
  const ok = (body: unknown): Reply => ({ status: 200, body });
  const routes: [RegExp, (url: URL) => Reply][] = [
    [/\/onchain\/networks\/solana\/tokens\/[^/]+\/info$/, () => ok(fixture('tokenInfo.json'))],
    [/\/onchain\/networks\/solana\/tokens\/[^/]+\/pools$/, () => ok(fixture('tokenPools.json'))],
    [/\/onchain\/networks\/solana\/tokens\/[^/]+\/top_traders$/, () => ok(fixture('topTraders.json'))],
    [/\/onchain\/networks\/solana\/tokens\/[^/]+\/top_holders$/, () => ok(fixture('topHolders.json'))],
    [/\/onchain\/networks\/solana\/tokens\/[^/]+\/holders_chart$/, () => ok(fixture('holdersChart.json'))],
    [/\/onchain\/networks\/solana\/pools\/multi\/[^/]+$/, () => ok(fixture('pools.json'))],
    [/\/onchain\/networks\/solana\/pools\/[^/]+\/trades\/range$/, () => ok(fixture('trades.json'))],
    [/\/onchain\/networks\/solana\/pools\/[^/]+\/liquidity_events$/, () => ok(fixture('liquidityRemovals.json'))],
    [/\/onchain\/networks\/solana\/pools\/[^/]+$/, () => ok(fixture('pool.json'))],
    [/\/onchain\/networks\/solana\/trending_pools$/, () => ok({ data: [], included: [] })],
    [/\/onchain\/search\/pools$/, () => ok({ data: [], included: [] })],
    [
      /\/onchain\/wallets\/[^/]+\/balances$/,
      (url) =>
        ok({
          data: {
            id: url.pathname.split('/')[5],
            type: 'wallet_balances',
            attributes: {
              wallet_address: url.pathname.split('/')[5],
              total_value_usd: '12.50',
              total_holdings: 1,
              networks: [{ network: 'solana', holdings: 1, value_usd: '12.50', last_updated_at: '2026-12-08T00:00:00Z' }],
              balances: [{ address: MINT, symbol: 'QRL', name: 'QRL', network: 'solana', value_usd: '12.50' }],
            },
          },
        }),
    ],
    [/\/key$/, () => ok({ plan: 'Analyst', current_total_monthly_calls: 10, api_key_current_total_monthly_calls: 5 })],
  ];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    requests.push({ url, key: headers.get('x-cg-pro-api-key') });
    let reply: Reply | undefined;
    for (const handler of overrides) reply ??= handler(url);
    reply ??= routes.find(([re]) => re.test(url.pathname))?.[1](url);
    reply ??= { status: 404, body: { error: 'no route in the fake' } };
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      // retry-after-ms keeps the SDK's retries instant in tests.
      headers: { 'content-type': 'application/json', 'retry-after-ms': '0' },
    });
  };
  return { fetch, requests };
}

let t: Awaited<ReturnType<typeof testDb>>;
let clock: Date;
let logs: string[];

beforeAll(async () => {
  t = await testDb();
});
beforeEach(async () => {
  await emptyTables(t.client);
  clock = new Date('2026-12-08T01:00:00Z');
  logs = [];
  vi.spyOn(console, 'log').mockImplementation((line: unknown) => {
    logs.push(String(line));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await t.client.close();
});

function module(api = fakeApi(), over: Partial<Omit<ModuleDeps, 'settings'>> & { settings?: Partial<Settings> } = {}) {
  return createCoingecko({
    db: t.db,
    apiKey: KEY,
    fetch: api.fetch,
    now: () => clock,
    ...over,
    settings: { ...DEFAULTS, ...over.settings },
  });
}

const usage = async (window: string) =>
  (await t.client.query<{ calls: number }>(`select calls from cg_usage where "window" = $1`, [window])).rows[0]?.calls ?? 0;

describe('each call', () => {
  it('reads every endpoint the recordings hold, through the SDK, with the key in the header', async () => {
    const api = fakeApi();
    const cg = module(api);
    const info = await cg.tokenInfo(MINT);
    expect(info).toMatchObject({ status: 'ok', freshness: 'live' });
    expect(info.data?.attributes.address).toBe(MINT);
    expect((await cg.tokenPools(MINT)).data?.data.length).toBe(1);
    expect((await cg.pool(POOL)).data?.data.attributes.address).toBe(POOL);
    expect((await cg.pools([POOL])).data?.data.length).toBe(1);
    expect((await cg.topTraders(MINT)).data?.length).toBe(50);
    expect((await cg.topHolders(MINT)).data?.length).toBe(26);
    expect((await cg.holdersChart(MINT)).data?.list.length).toBe(97);
    const removals = await cg.liquidityRemovals(POOL);
    expect(removals.data).toMatchObject({ pages: 1, complete: true });
    expect(removals.data?.items[0]?.attributes.kind).toBe('remove');
    const trades = await cg.trades(POOL, { from: '2026-12-07T23:36', to: '2026-12-08T00:36' });
    expect(trades).toMatchObject({ status: 'ok', data: { items: [], pages: 1, complete: true } });
    expect((await cg.trendingPools()).status).toBe('ok');
    expect((await cg.search('qrl')).status).toBe('ok');
    expect((await cg.keyUsage()).data).toMatchObject({ plan: 'Analyst' });

    expect(api.requests.every((r) => r.key === KEY)).toBe(true);
    expect(api.requests.every((r) => r.url.protocol === 'https:' && r.url.pathname.startsWith('/api/v3/'))).toBe(true);
  });

  it('sends the parameters the methodology fixes', async () => {
    const api = fakeApi();
    const cg = module(api);
    await cg.topHolders(MINT);
    await cg.topTraders(MINT);
    await cg.pool(POOL);
    await cg.trades(POOL, { from: '2026-12-07T23:36', to: '2026-12-08T00:36' });
    await cg.liquidityRemovals(POOL);
    await cg.walletBalances(WALLET);
    const q = (path: RegExp) => Object.fromEntries(api.requests.find((r) => path.test(r.url.pathname))!.url.searchParams);
    expect(q(/top_holders/)).toMatchObject({ holders: '40', include_pnl_details: 'true' });
    expect(q(/top_traders/)).toMatchObject({ traders: 'max', include_address_label: 'true' });
    expect(q(/pools\/[^/]+$/)).toMatchObject({ include_volume_breakdown: 'true', include_composition: 'true' });
    expect(q(/trades\/range/)).toMatchObject({ per_page: '300', include_anomalous: 'true', from: '2026-12-07T23:36' });
    expect(q(/liquidity_events/)).toMatchObject({ kind: 'remove', per_page: '50' });
    expect(q(/balances/)).toMatchObject({ networks: 'solana', per_page: '100', sort: 'value_usd_desc' });
  });

  it('refuses anything but an address, and a malformed trade window, before any call', async () => {
    const api = fakeApi();
    const cg = module(api);
    expect(() => cg.tokenInfo('QRL')).toThrow(TypeError);
    expect(() => cg.walletBalances('../../key')).toThrow(TypeError);
    expect(() => cg.trades(POOL, { from: '2026-12-08T01:00', to: '2026-12-08T00:00' })).toThrow(TypeError);
    expect(() => cg.search('')).toThrow(TypeError);
    expect(api.requests).toHaveLength(0);
  });
});

describe('the cache', () => {
  it('serves a second ask from the cache, and asks again once it expires', async () => {
    const api = fakeApi();
    const cg = module(api);
    await cg.topHolders(MINT);
    const again = await cg.topHolders(MINT);
    expect(again).toMatchObject({ status: 'ok', freshness: 'cached' });
    expect(again.data?.length).toBe(26);
    expect(api.requests).toHaveLength(2); // the call and the monthly stop's /key read
    clock = new Date(clock.getTime() + 61 * 60_000); // top holders keep 60 minutes
    expect((await cg.topHolders(MINT)).freshness).toBe('live');
  });

  it('serves an expired answer as stale when the live call fails, and says what failed', async () => {
    let down = false;
    const api = fakeApi([(url) => (down && /top_holders/.test(url.pathname) ? { status: 500, body: {} } : undefined)]);
    const cg = module(api);
    await cg.topHolders(MINT);
    clock = new Date(clock.getTime() + 2 * 3_600_000);
    down = true;
    const result = await cg.topHolders(MINT);
    expect(result).toMatchObject({ status: 'ok', freshness: 'stale', liveStatus: 'error' });
    expect(result.data?.length).toBe(26);
    expect(result.fetchedAt?.toISOString()).toBe('2026-12-08T01:00:00.000Z');
  });

  it('stops serving a stale answer after CACHE_KEEP_EXPIRED_HOURS', async () => {
    let down = false;
    const cg = module(fakeApi([() => (down ? { status: 500, body: {} } : undefined)]));
    await cg.tokenInfo(MINT);
    clock = new Date(clock.getTime() + (6 + 49) * 3_600_000);
    down = true;
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'error', data: null, freshness: null });
  });
});

describe('error states', () => {
  it('maps 404 to not_found and stores it', async () => {
    const api = fakeApi([(url) => (/info$/.test(url.pathname) ? { status: 404, body: { error: 'Not found' } } : undefined)]);
    const cg = module(api);
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'not_found', data: null, freshness: 'live' });
    expect((await cg.tokenInfo(MINT)).freshness).toBe('cached');
  });

  it('maps 400 "not tracked for this network or DEX" to not_tracked and stores it', async () => {
    const body = { errors: [{ status: '400', title: 'Liquidity events are not tracked for this network or DEX' }] };
    const cg = module(fakeApi([(url) => (/liquidity_events/.test(url.pathname) ? { status: 400, body } : undefined)]));
    expect(await cg.liquidityRemovals(POOL)).toMatchObject({ status: 'not_tracked', data: null });
    expect((await cg.liquidityRemovals(POOL)).freshness).toBe('cached');
  });

  it('maps another 400 to error, not stored', async () => {
    const cg = module(fakeApi([(url) => (/info$/.test(url.pathname) ? { status: 400, body: { error: 'bad' } } : undefined)]));
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'error' });
    const rows = await t.db.select().from(cgCache);
    expect(rows).toHaveLength(0);
  });

  it('maps 429 after the SDK retries to rate_limited, and counts every attempt against the minute', async () => {
    const api = fakeApi([(url) => (/info$/.test(url.pathname) ? { status: 429, body: { error: 'slow down' } } : undefined)]);
    const cg = module(api);
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'rate_limited', data: null });
    const attempts = api.requests.filter((r) => /info$/.test(r.url.pathname)).length;
    expect(attempts).toBe(3); // the call and the SDK's two retries
    expect(await usage('minute:2026-12-08T01:00')).toBe(attempts + 1); // and the /key read
  });

  it('calls an empty Beta answer missing, never zero', async () => {
    const empty = { data: { id: 'x', type: 'top_holder', attributes: { holders: [] } } };
    const cg = module(fakeApi([(url) => (/top_holders/.test(url.pathname) ? { status: 200, body: empty } : undefined)]));
    expect(await cg.topHolders(MINT)).toMatchObject({ status: 'missing', data: null });
  });

  it('keeps no removals as an answer, not missing data', async () => {
    const none = { data: [], meta: { next_cursor: null } };
    const cg = module(fakeApi([(url) => (/liquidity_events/.test(url.pathname) ? { status: 200, body: none } : undefined)]));
    expect(await cg.liquidityRemovals(POOL)).toMatchObject({ status: 'ok', data: { items: [], complete: true } });
  });
});

describe('the budgets', () => {
  it('refuses with no key, making no request', async () => {
    const api = fakeApi();
    const cg = module(api, { apiKey: null });
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'refused', refusal: 'key_unset' });
    expect(api.requests).toHaveLength(0);
  });

  it('refuses after the key ends', async () => {
    const api = fakeApi();
    expect(await module(api, { settings: { keyEnded: true } }).tokenInfo(MINT)).toMatchObject({ refusal: 'key_ended' });
    expect(api.requests).toHaveLength(0);
  });

  it('refuses past the per-minute ceiling, and allows again the next minute', async () => {
    const api = fakeApi();
    const cg = module(api, { settings: { callsPerMinuteMax: 2 } });
    expect((await cg.tokenInfo(MINT)).status).toBe('ok'); // claims 1, and the /key read adds 1
    expect(await cg.topHolders(MINT)).toMatchObject({ status: 'refused', refusal: 'per_minute' });
    clock = new Date(clock.getTime() + 60_000);
    expect((await cg.topHolders(MINT)).status).toBe('ok');
  });

  it('lets only the ceiling through when calls race', async () => {
    const cg = module(fakeApi(), { settings: { callsPerMinuteMax: 5 } });
    await cg.keyUsage(); // reads /key once first, so the race is only the calls
    const results = await Promise.all(
      ['topHolders', 'topTraders', 'holdersChart', 'tokenPools', 'tokenInfo'].map((f) =>
        (cg as unknown as Record<string, (m: string) => Promise<{ status: string }>>)[f]!(MINT),
      ),
    );
    expect(results.filter((r) => r.status === 'ok').length).toBe(3); // 5 minus keyUsage's call and the stop's /key read
    expect(await usage('minute:2026-12-08T01:00')).toBe(5);
  });

  it('stops for the month at our own count', async () => {
    await t.db.insert(cgUsage).values({ window: 'month:2026-12', calls: 150_000, keyCheckedAt: clock });
    const cg = module();
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'refused', refusal: 'per_month' });
  });

  it("stops for the month at /key's count when it is higher", async () => {
    const api = fakeApi([(url) => (/\/key$/.test(url.pathname) ? { status: 200, body: { current_total_monthly_calls: 150_001 } } : undefined)]);
    const cg = module(api);
    expect(await cg.tokenInfo(MINT)).toMatchObject({ status: 'refused', refusal: 'per_month' });
    // /key is read at most once an hour.
    await cg.topHolders(MINT);
    expect(api.requests.filter((r) => /\/key$/.test(r.url.pathname))).toHaveLength(1);
  });

  it("refuses past the caller's own daily allowance", async () => {
    const cg = module(fakeApi(), { allowance: { key: 'tape', cap: 1 } });
    expect((await cg.tokenInfo(MINT)).status).toBe('ok');
    expect(await cg.topHolders(MINT)).toMatchObject({ status: 'refused', refusal: 'tape_calls' });
  });

  it('serves a stale answer when refused', async () => {
    const cg = module(fakeApi(), { settings: { callsPerMinuteMax: 3 } });
    await cg.tokenInfo(MINT);
    clock = new Date(clock.getTime() + 7 * 3_600_000);
    const capped = module(fakeApi(), { settings: { callsPerMinuteMax: 0 } });
    expect(await capped.tokenInfo(MINT)).toMatchObject({ status: 'ok', freshness: 'stale', liveStatus: 'refused', refusal: 'per_minute' });
  });
});

describe('daily caps', () => {
  it('let exactly the cap through when claims race', async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => claim(t.db, 'check:all', 4, clock)));
    expect(results.filter(Boolean)).toHaveLength(4);
    expect(await claim(t.db, 'check:all', 4, new Date('2026-12-09T00:00:01Z'))).toBe(true); // a new UTC day
  });
});

describe('paging', () => {
  const page = (n: number, last: number) => ({
    data: [{ id: `t${n}`, type: 'trade', attributes: { tx_hash: `h${n}` } }],
    meta: { next_cursor: n < last ? `c${n + 1}` : null },
  });
  const pages = (last: number) => (url: URL) =>
    /trades\/range/.test(url.pathname)
      ? { status: 200, body: page(Number((url.searchParams.get('cursor') ?? 'c1').slice(1)), last) }
      : undefined;
  const window = { from: '2026-12-08T00:00', to: '2026-12-08T01:00' };

  it('follows the cursor to the end', async () => {
    const result = await module(fakeApi([pages(2)])).trades(POOL, window);
    expect(result.data).toMatchObject({ pages: 2, complete: true });
    expect(result.data?.items.map((i) => i.id)).toEqual(['t1', 't2']);
  });

  it('stops at TRADE_PAGES_MAX and says the sample is incomplete', async () => {
    const api = fakeApi([pages(6)]);
    const result = await module(api).trades(POOL, window);
    expect(result.data).toMatchObject({ pages: 4, complete: false });
    expect(api.requests.filter((r) => /trades/.test(r.url.pathname))).toHaveLength(4);
  });

  it('keeps the pages it has when a later one fails', async () => {
    const api = fakeApi([
      (url) => (url.searchParams.get('cursor') === 'c2' ? { status: 500, body: {} } : undefined),
      pages(3),
    ]);
    const result = await module(api).trades(POOL, window);
    expect(result).toMatchObject({ status: 'ok', data: { pages: 1, complete: false } });
  });
});

describe('privacy', () => {
  it("stores a wallet's holdings without its address, and never serves them stale", async () => {
    let down = false;
    const cg = module(fakeApi([() => (down ? { status: 500, body: {} } : undefined)]));
    const result = await cg.walletBalances(WALLET);
    expect(result.data).toMatchObject({ total_holdings: 1 });
    expect(JSON.stringify(result.data)).not.toContain(WALLET);
    const stored = JSON.stringify(await t.db.select().from(cgCache));
    expect(stored).not.toContain(WALLET);

    clock = new Date(clock.getTime() + 11 * 60_000);
    down = true;
    expect(await cg.walletBalances(WALLET)).toMatchObject({ status: 'error', data: null, freshness: null });
    expect(await t.db.select().from(cgCache)).toHaveLength(0);
  });

  it('logs the endpoint, status, freshness and time, never the key or a parameter', async () => {
    const cg = module();
    await cg.walletBalances(WALLET);
    await cg.tokenInfo(MINT);
    await cg.tokenInfo(MINT);
    expect(logs.length).toBeGreaterThanOrEqual(3);
    for (const line of logs) {
      expect(Object.keys(JSON.parse(line)).sort()).toEqual(['cg', 'freshness', 'ms', 'status']);
      expect(line).not.toContain(KEY);
      expect(line).not.toContain(WALLET);
      expect(line).not.toContain(MINT);
    }
  });
});

describe('housekeeping', () => {
  it('prunes long-expired rows, expired wallet rows and old minute counters', async () => {
    const cg = module();
    await cg.tokenInfo(MINT);
    await cg.walletBalances(WALLET);
    await pruneCache(t.db, new Date(clock.getTime() + 11 * 60_000));
    expect((await t.db.select().from(cgCache)).map((r) => r.endpoint)).toEqual(['tokenInfo']);
    await pruneCache(t.db, new Date(clock.getTime() + 3 * 86_400_000));
    expect(await t.db.select().from(cgCache)).toHaveLength(0);
    expect((await t.db.select().from(cgUsage)).map((r) => r.window)).toEqual(['month:2026-12']);
  });
});
