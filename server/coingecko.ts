// The CoinGecko module: the only code that imports the SDK or names CoinGecko's API host, the only code
// that reads the key, and the only way the app reaches CoinGecko (CLAUDE.md, "One Coingecko module").
// Every call goes through `call()` below, which in order:
//   1. serves a cached answer younger than its endpoint's cache time (data dictionary, Cache times);
//   2. refuses when the key is unset or ended, or a budget is spent: CoinGecko calls per minute and per
//      month (our count and /key's, whichever is higher), and the caller's own daily allowance;
//   3. calls CoinGecko through the one SDK client (its own two retries, no loop of ours);
//   4. maps the answer to a status, never an exception: ok, missing (an empty Beta answer), not_tracked,
//      not_found, rate_limited, refused, error;
//   5. stores ok, missing, not_tracked and not_found in cg_cache, and when a live call fails or is
//      refused, serves the last stored answer as stale (never for a wallet).
// Logs carry the endpoint, the status, the freshness and the time, never the key or a parameter.
import { createHash } from 'node:crypto';
import Coingecko, { APIError, BadRequestError, NotFoundError, RateLimitError } from '@coingecko/coingecko-typescript';
import { eq, lt, and, or, sql } from 'drizzle-orm';
import { isAddress, cleanSearch } from '../shared/validate.js';
import { claim, type CapKey, type Refusal } from './caps.js';
import type { Db } from './db/client.js';
import { cgCache, cgUsage } from './db/schema.js';
import {
  CACHE_KEEP_EXPIRED_HOURS,
  CACHE_MINUTES,
  CG_TIMEOUT_MS,
  EVENT_PAGES_MAX,
  EVENTS_PER_PAGE,
  KEY_USAGE_EVERY_MINUTES,
  TOKEN_POOLS_MAX,
  TOP_HOLDERS,
  TRADE_PAGES_MAX,
  TRADES_PER_PAGE,
  WALLET_HOLDINGS_PER_PAGE,
  type Endpoint,
} from './limits.js';
import type { Settings } from './settings.js';

const NETWORK = 'solana';

// ---- Types -------------------------------------------------------------------------------------

type Client = InstanceType<typeof Coingecko>;
type Fetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
type Res<F extends (...args: never[]) => Promise<unknown>> = Awaited<ReturnType<F>>;

type TokenInfoRes = Res<Client['onchain']['networks']['tokens']['info']['get']>;
type TokenPoolsRes = Res<Client['onchain']['networks']['tokens']['pools']['get']>;
type PoolRes = Res<Client['onchain']['networks']['pools']['getAddress']>;
type PoolsRes = Res<Client['onchain']['networks']['pools']['multi']['getAddresses']>;
type TradesRes = Res<Client['onchain']['networks']['pools']['trades']['getRange']>;
type TopTradersRes = Res<Client['onchain']['networks']['tokens']['topTraders']['get']>;
type TopHoldersRes = Res<Client['onchain']['networks']['tokens']['topHolders']['get']>;
type HoldersChartRes = Res<Client['onchain']['networks']['tokens']['holdersChart']['get']>;
type EventsRes = Res<Client['onchain']['networks']['pools']['liquidityEvents']['get']>;
type BalancesRes = Res<Client['onchain']['wallets']['balances']['get']>;
type TrendingRes = Res<Client['onchain']['networks']['trendingPools']['getNetwork']>;
type SearchRes = Res<Client['onchain']['search']['pools']['get']>;
type KeyRes = Res<Client['key']['get']>;

export type CgStatus = 'ok' | 'missing' | 'not_tracked' | 'not_found' | 'rate_limited' | 'refused' | 'error';
/** `live` from CoinGecko now; `cached` from cg_cache within its cache time; `stale` past it, because a live call failed. */
export type Freshness = 'live' | 'cached' | 'stale';

export interface CgResult<T> {
  status: CgStatus;
  /** Only when status is `ok`. */
  data: T | null;
  /** When the answer was fetched from CoinGecko; null when nothing was. */
  fetchedAt: Date | null;
  freshness: Freshness | null;
  cacheKey: string;
  /** Why a live call was refused (a stale answer can carry one too). */
  refusal?: Refusal;
  /** For a stale answer: what the live call returned instead. */
  liveStatus?: CgStatus;
  /** Set only by a check route's time limit (server/checks/gather.ts, withDeadline), never by the module. */
  timedOut?: true;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/** A paged endpoint's pages put together. `complete` when the last page said there were no more. */
export interface Paged<T> {
  items: T[];
  pages: number;
  complete: boolean;
  /** Each page's cache key and freshness, for a check's coverage. */
  parts: { cacheKey: string; freshness: Freshness | null; fetchedAt: Date | null }[];
}

export type TokenInfo = TokenInfoRes['data'];
export type TokenPools = { data: TokenPoolsRes['data']; included: TokenPoolsRes['included'] | null };
export type Pool = { data: PoolRes['data']; included: PoolRes['included'] | null };
export type Pools = { data: PoolsRes['data']; included: PoolsRes['included'] | null };
export type Trade = TradesRes['data'][number];
export type TopTrader = TopTradersRes['data']['attributes']['traders'][number];
export type TopHolder = TopHoldersRes['data']['attributes']['holders'][number];
export type HoldersChart = {
  list: HoldersChartRes['data']['attributes']['token_holders_list'];
  token: NonNullable<HoldersChartRes['meta']>['token'] | null;
};
export type LiquidityEvent = EventsRes['data'][number];
/** A wallet's holdings, without its address (the address is personal data and never stored). */
export type WalletBalances = Omit<BalancesRes['data']['attributes'], 'wallet_address'>;
export type TrendingPools = { data: TrendingRes['data']; included: TrendingRes['included'] | null };
export type SearchPools = { data: SearchRes['data']; included: SearchRes['included'] | null };
export type KeyUsage = KeyRes;

export interface CoingeckoModule {
  tokenInfo(mint: string): Promise<CgResult<TokenInfo>>;
  tokenPools(mint: string): Promise<CgResult<TokenPools>>;
  pool(address: string): Promise<CgResult<Pool>>;
  pools(addresses: string[]): Promise<CgResult<Pools>>;
  trades(pool: string, window: { from: string; to: string }): Promise<CgResult<Paged<Trade>>>;
  topTraders(mint: string): Promise<CgResult<TopTrader[]>>;
  topHolders(mint: string): Promise<CgResult<TopHolder[]>>;
  holdersChart(mint: string): Promise<CgResult<HoldersChart>>;
  liquidityRemovals(pool: string): Promise<CgResult<Paged<LiquidityEvent>>>;
  walletBalances(address: string): Promise<CgResult<WalletBalances>>;
  trendingPools(): Promise<CgResult<TrendingPools>>;
  search(query: string): Promise<CgResult<SearchPools>>;
  keyUsage(): Promise<CgResult<KeyUsage>>;
}

export interface ModuleDeps {
  db: Db;
  settings: Settings;
  /** The key. Defaults to COINGECKO_API_KEY; unset or empty refuses every live call. */
  apiKey?: string | null;
  /** The caller's own daily allowance of live calls, such as the tape job's. */
  allowance?: { key: CapKey; cap: number };
  now?: () => Date;
  /** Tests only: a fake fetch for the SDK. Production uses the global fetch. */
  fetch?: Fetch;
}

// ---- The one client ----------------------------------------------------------------------------

/** The SDK client and a count of the HTTP requests it made (its retries included). */
interface Counted {
  client: Client;
  attempts: number;
  accounted: number;
}

let shared: { apiKey: string; counted: Counted } | undefined;

function makeClient(apiKey: string, fetchImpl: Fetch): Counted {
  const counted: Counted = { client: undefined as unknown as Client, attempts: 0, accounted: 0 };
  counted.client = new Coingecko({
    proAPIKey: apiKey,
    environment: 'pro',
    maxRetries: 2,
    timeout: CG_TIMEOUT_MS,
    // The SDK's own logs can print request URLs, which may hold a wallet address.
    logLevel: 'off',
    fetch: (input, init) => {
      counted.attempts += 1;
      return fetchImpl(input, init);
    },
  });
  return counted;
}

/** One client per function instance; a test's fake fetch gets its own. */
function clientFor(apiKey: string, fetchImpl?: Fetch): Counted {
  if (fetchImpl) return makeClient(apiKey, fetchImpl);
  if (!shared || shared.apiKey !== apiKey) shared = { apiKey, counted: makeClient(apiKey, (i, r) => fetch(i, r)) };
  return shared.counted;
}

// ---- Cache keys --------------------------------------------------------------------------------

/** JSON with sorted keys, so the same parameters always make the same key. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** `<endpoint>:<sha256 of the sorted parameters>`. A wallet address is hashed with the rest, never stored. */
export function cacheKey(endpoint: Endpoint, params: Record<string, unknown>): string {
  return `${endpoint}:${createHash('sha256').update(stable(params)).digest('hex')}`;
}

// ---- Errors to statuses ------------------------------------------------------------------------

export function statusOf(error: unknown): CgStatus {
  if (error instanceof NotFoundError) return 'not_found';
  if (error instanceof RateLimitError) return 'rate_limited';
  if (error instanceof BadRequestError && /not tracked/i.test(JSON.stringify(error.error ?? ''))) return 'not_tracked';
  if (error instanceof APIError) return 'error';
  return 'error';
}

const STORED: ReadonlySet<CgStatus> = new Set(['ok', 'missing', 'not_tracked', 'not_found']);

// ---- The module --------------------------------------------------------------------------------

const minuteWindow = (now: Date) => `minute:${now.toISOString().slice(0, 16)}`;
const monthWindow = (now: Date) => `month:${now.toISOString().slice(0, 7)}`;

export function createCoingecko(deps: ModuleDeps): CoingeckoModule {
  const { db, settings } = deps;
  const now = deps.now ?? (() => new Date());
  const apiKey = deps.apiKey === undefined ? (process.env.COINGECKO_API_KEY ?? null) : deps.apiKey;
  const counted = apiKey ? clientFor(apiKey, deps.fetch) : undefined;

  /** Adds HTTP requests no budget claimed (the SDK's retries, the /key read) to this minute and month. */
  async function accountExtraAttempts(at: Date): Promise<void> {
    if (!counted) return;
    const extra = counted.attempts - counted.accounted;
    if (extra <= 0) return;
    counted.accounted += extra;
    for (const window of [minuteWindow(at), monthWindow(at)]) {
      await db
        .insert(cgUsage)
        .values({ window, calls: extra })
        .onConflictDoUpdate({ target: cgUsage.window, set: { calls: sql`${cgUsage.calls} + ${extra}` } });
    }
  }

  /** Reads CoinGecko's own monthly count from /key, at most once every KEY_USAGE_EVERY_MINUTES. */
  async function refreshKeyUsage(at: Date): Promise<void> {
    if (!counted) return;
    const window = monthWindow(at);
    const [row] = await db.select().from(cgUsage).where(eq(cgUsage.window, window));
    const due = !row?.keyCheckedAt || at.getTime() - row.keyCheckedAt.getTime() >= KEY_USAGE_EVERY_MINUTES * 60_000;
    if (!due) return;
    let used: number | null = null;
    try {
      const key = await counted.client.key.get();
      used = Math.max(key.current_total_monthly_calls ?? 0, key.api_key_current_total_monthly_calls ?? 0);
    } catch {
      // Keep the last count; try again after the interval rather than on every call.
    }
    await db
      .insert(cgUsage)
      .values({ window, calls: 0, keyUsage: used, keyCheckedAt: at })
      .onConflictDoUpdate({
        target: cgUsage.window,
        set: { keyCheckedAt: at, ...(used === null ? {} : { keyUsage: used }) },
      });
  }

  /** One conditional upsert per budget, so two requests can't both take the last call. */
  async function guard(at: Date): Promise<Refusal | null> {
    if (settings.keyEnded) return 'key_ended';
    if (!counted) return 'key_unset';

    const max = settings.callsPerMinuteMax;
    if (max < 1) return 'per_minute';
    const minute = await db
      .insert(cgUsage)
      .values({ window: minuteWindow(at), calls: 1 })
      .onConflictDoUpdate({
        target: cgUsage.window,
        set: { calls: sql`${cgUsage.calls} + 1` },
        setWhere: sql`${cgUsage.calls} < ${max}`,
      })
      .returning({ calls: cgUsage.calls });
    if (minute.length === 0) return 'per_minute';

    const stop = settings.callsPerMonthStop;
    if (stop < 1) return 'per_month';
    await refreshKeyUsage(at);
    const month = await db
      .insert(cgUsage)
      .values({ window: monthWindow(at), calls: 1 })
      .onConflictDoUpdate({
        target: cgUsage.window,
        set: { calls: sql`${cgUsage.calls} + 1` },
        setWhere: sql`greatest(${cgUsage.calls}, coalesce(${cgUsage.keyUsage}, 0)) < ${stop}`,
      })
      .returning({ calls: cgUsage.calls });
    if (month.length === 0) return 'per_month';

    if (deps.allowance && !(await claim(db, deps.allowance.key, deps.allowance.cap, at))) return 'tape_calls';

    counted.accounted += 1; // this call's request is claimed; retries are counted afterwards
    return null;
  }

  async function call<Raw, T>(
    endpoint: Endpoint,
    params: Record<string, unknown>,
    run: (client: Client) => Promise<Raw>,
    shape: (raw: Raw) => { data: T; empty: boolean },
  ): Promise<CgResult<T>> {
    const key = cacheKey(endpoint, { network: NETWORK, ...params });
    const at = now();
    const started = Date.now();
    const log = (status: CgStatus, freshness: Freshness | null) =>
      console.log(JSON.stringify({ cg: endpoint, status, freshness, ms: Date.now() - started }));

    const [row] = await db.select().from(cgCache).where(eq(cgCache.key, key));
    if (row && row.expiresAt > at) {
      const result = fromRow<T>(row, 'cached');
      log(result.status, 'cached');
      return result;
    }
    // A wallet's answer is deleted once it expires, never served stale (data dictionary, Conventions).
    const usable = endpoint === 'walletBalances' ? undefined : row;
    if (row && endpoint === 'walletBalances') await db.delete(cgCache).where(eq(cgCache.key, key));

    const stale = (failure: CgStatus, refusal?: Refusal): CgResult<T> => {
      const keepUntil = at.getTime() - CACHE_KEEP_EXPIRED_HOURS * 3_600_000;
      if (usable && usable.expiresAt.getTime() > keepUntil) {
        return { ...fromRow<T>(usable, 'stale'), liveStatus: failure, ...(refusal ? { refusal } : {}) };
      }
      return { status: failure, data: null, fetchedAt: null, freshness: null, cacheKey: key, ...(refusal ? { refusal } : {}) };
    };

    const refusal = await guard(at);
    if (refusal) {
      const result = stale('refused', refusal);
      log('refused', result.freshness);
      return result;
    }

    let status: CgStatus;
    let data: T | null = null;
    try {
      const shaped = shape(await run(counted!.client));
      status = shaped.empty ? 'missing' : 'ok';
      data = status === 'ok' ? shaped.data : null;
    } catch (error) {
      status = statusOf(error);
    } finally {
      await accountExtraAttempts(at);
    }

    if (!STORED.has(status)) {
      const result = stale(status);
      log(status, result.freshness);
      return result;
    }
    const fetchedAt = now();
    const expiresAt = new Date(fetchedAt.getTime() + CACHE_MINUTES[endpoint] * 60_000);
    const values = { key, endpoint, status, body: data as unknown, fetchedAt, expiresAt };
    await db.insert(cgCache).values(values).onConflictDoUpdate({ target: cgCache.key, set: values });
    log(status, 'live');
    return { status, data, fetchedAt, freshness: 'live', cacheKey: key };
  }

  /** Up to `maxPages` pages, each its own call and cache row, following the cursor. */
  async function paged<T>(
    maxPages: number,
    page: (cursor: string | undefined) => Promise<CgResult<Page<T>>>,
  ): Promise<CgResult<Paged<T>>> {
    const first = await page(undefined);
    if (first.status !== 'ok' || !first.data) return { ...first, data: null };
    const items = [...first.data.items];
    const parts = [{ cacheKey: first.cacheKey, freshness: first.freshness, fetchedAt: first.fetchedAt }];
    let cursor = first.data.nextCursor;
    let complete = cursor === null;
    let fetchedAt = first.fetchedAt;
    let freshness = first.freshness;
    for (let n = 2; n <= maxPages && cursor; n++) {
      const next = await page(cursor);
      if (next.status !== 'ok' || !next.data) break;
      items.push(...next.data.items);
      parts.push({ cacheKey: next.cacheKey, freshness: next.freshness, fetchedAt: next.fetchedAt });
      if (next.fetchedAt && fetchedAt && next.fetchedAt < fetchedAt) fetchedAt = next.fetchedAt;
      if (next.freshness === 'stale' || (next.freshness === 'cached' && freshness === 'live')) freshness = next.freshness;
      cursor = next.data.nextCursor;
      complete = cursor === null;
    }
    return { ...first, fetchedAt, freshness, data: { items, pages: parts.length, complete, parts } };
  }

  const mustBeAddress = (value: string) => {
    if (!isAddress(value)) throw new TypeError('The CoinGecko module takes only base58 addresses.');
    return value;
  };
  const MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
  const withIncluded = <R extends { data: unknown; included?: unknown }>(raw: R) => ({
    data: { data: raw.data as R['data'], included: (raw.included ?? null) as NonNullable<R['included']> | null },
    empty: false,
  });

  return {
    tokenInfo: (mint) =>
      call(
        'tokenInfo',
        { mint: mustBeAddress(mint) },
        (c) => c.onchain.networks.tokens.info.get(mint, { network: NETWORK }),
        (raw) => ({ data: raw.data, empty: !raw.data }),
      ),

    tokenPools: (mint) => {
      const include = 'base_token,quote_token,dex';
      return call(
        'tokenPools',
        { mint: mustBeAddress(mint), page: 1, include },
        (c) => c.onchain.networks.tokens.pools.get(mint, { network: NETWORK, page: 1, include }),
        withIncluded,
      );
    },

    pool: (address) => {
      const include = 'base_token,quote_token,dex';
      return call(
        'pool',
        { address: mustBeAddress(address), include, breakdown: true, composition: true },
        (c) =>
          c.onchain.networks.pools.getAddress(address, {
            network: NETWORK,
            include,
            include_volume_breakdown: true,
            include_composition: true,
          }),
        withIncluded,
      );
    },

    pools: (addresses) => {
      const list = [...new Set(addresses.map(mustBeAddress))].sort().slice(0, TOKEN_POOLS_MAX);
      return call(
        'pools',
        { addresses: list, include: 'dex', composition: true },
        (c) =>
          c.onchain.networks.pools.multi.getAddresses(list.join(','), {
            network: NETWORK,
            include: 'dex',
            include_composition: true,
          }),
        withIncluded,
      );
    },

    trades: (pool, { from, to }) => {
      mustBeAddress(pool);
      if (!MINUTE.test(from) || !MINUTE.test(to) || from >= to) {
        throw new TypeError('A trade window is two times, YYYY-MM-DDTHH:MM in UTC, the first before the second.');
      }
      return paged(TRADE_PAGES_MAX, (cursor) =>
        call(
          'trades',
          { pool, from, to, cursor, perPage: TRADES_PER_PAGE, anomalous: true },
          (c) =>
            c.onchain.networks.pools.trades.getRange(pool, {
              network: NETWORK,
              from,
              to,
              per_page: TRADES_PER_PAGE,
              include_anomalous: true,
              ...(cursor ? { cursor } : {}),
            }),
          (raw) => ({ data: { items: raw.data ?? [], nextCursor: raw.meta?.next_cursor ?? null }, empty: false }),
        ),
      );
    },

    topTraders: (mint) =>
      call(
        'topTraders',
        { mint: mustBeAddress(mint), traders: 'max', labels: true },
        (c) =>
          c.onchain.networks.tokens.topTraders.get(mint, {
            network_id: NETWORK,
            traders: 'max',
            include_address_label: true,
          }),
        (raw) => {
          const traders = raw.data?.attributes?.traders ?? [];
          return { data: traders, empty: traders.length === 0 };
        },
      ),

    topHolders: (mint) =>
      call(
        'topHolders',
        { mint: mustBeAddress(mint), holders: TOP_HOLDERS, pnl: true },
        (c) =>
          c.onchain.networks.tokens.topHolders.get(mint, {
            network: NETWORK,
            holders: TOP_HOLDERS,
            include_pnl_details: true,
          }),
        (raw) => {
          const holders = raw.data?.attributes?.holders ?? [];
          return { data: holders, empty: holders.length === 0 };
        },
      ),

    holdersChart: (mint) =>
      call(
        'holdersChart',
        { mint: mustBeAddress(mint), days: '7' },
        (c) => c.onchain.networks.tokens.holdersChart.get(mint, { network: NETWORK, days: '7' }),
        (raw) => {
          const list = raw.data?.attributes?.token_holders_list ?? [];
          return { data: { list, token: raw.meta?.token ?? null }, empty: list.length === 0 };
        },
      ),

    liquidityRemovals: (pool) => {
      mustBeAddress(pool);
      return paged(EVENT_PAGES_MAX, (cursor) =>
        call(
          'liquidityRemovals',
          { pool, kind: 'remove', cursor, perPage: EVENTS_PER_PAGE },
          (c) =>
            c.onchain.networks.pools.liquidityEvents.get(pool, {
              network: NETWORK,
              kind: 'remove',
              per_page: EVENTS_PER_PAGE,
              ...(cursor ? { cursor } : {}),
            }),
          // No removals is an answer ("none"), not missing data.
          (raw) => ({ data: { items: raw.data ?? [], nextCursor: raw.meta?.next_cursor ?? null }, empty: false }),
        ),
      );
    },

    walletBalances: (address) =>
      call(
        'walletBalances',
        { wallet: mustBeAddress(address), perPage: WALLET_HOLDINGS_PER_PAGE, sort: 'value_usd_desc' },
        (c) =>
          c.onchain.wallets.balances.get(address, {
            networks: NETWORK,
            per_page: WALLET_HOLDINGS_PER_PAGE,
            sort: 'value_usd_desc',
          }),
        (raw) => {
          // Keep the holdings, drop the address: the cache must not hold it in plain text.
          const { wallet_address: _dropped, ...holdings } = raw.data.attributes;
          return { data: holdings, empty: false };
        },
      ),

    trendingPools: () => {
      const include = 'base_token,quote_token,dex';
      return call(
        'trendingPools',
        { duration: '24h', include, page: 1 },
        (c) => c.onchain.networks.trendingPools.getNetwork(NETWORK, { duration: '24h', include, page: 1 }),
        withIncluded,
      );
    },

    search: (query) => {
      const q = cleanSearch(query);
      if (q === null) throw new TypeError('A search is 1 to 64 printable characters.');
      const include = 'base_token,quote_token,dex';
      return call(
        'search',
        { query: q.toLowerCase(), include },
        (c) => c.onchain.search.pools.get({ query: q, network: NETWORK, include }),
        withIncluded,
      );
    },

    keyUsage: () =>
      call(
        'keyUsage',
        {},
        (c) => c.key.get(),
        (raw) => ({ data: raw, empty: false }),
      ),
  };
}

function fromRow<T>(row: typeof cgCache.$inferSelect, freshness: Freshness): CgResult<T> {
  const status = row.status as CgStatus;
  return {
    status,
    data: status === 'ok' ? (row.body as T) : null,
    fetchedAt: row.fetchedAt,
    freshness,
    cacheKey: row.key,
  };
}

/**
 * The tape job's housekeeping: cache rows expired more than CACHE_KEEP_EXPIRED_HOURS ago, every expired
 * wallet row, and minute counters older than a day.
 */
export async function pruneCache(db: Db, at: Date): Promise<void> {
  const keepUntil = new Date(at.getTime() - CACHE_KEEP_EXPIRED_HOURS * 3_600_000);
  await db
    .delete(cgCache)
    .where(
      or(
        lt(cgCache.expiresAt, keepUntil),
        and(eq(cgCache.endpoint, 'walletBalances'), lt(cgCache.expiresAt, at)),
      ),
    );
  const dayAgo = minuteWindow(new Date(at.getTime() - 86_400_000));
  await db.delete(cgUsage).where(and(sql`${cgUsage.window} like 'minute:%'`, lt(cgUsage.window, dayAgo)));
}
