// Fetches what the activity answer reads, through the CoinGecko module (architecture.md, How a token
// check flows, step 4): token pools and token info first, which pick the main pool, then the main pool's
// data, its trade sample and top traders; for the exit answer, every pool, the top holders, the holders
// chart and the exit pool's removals.
import type { CgResult, CoingeckoModule } from '../coingecko.js';
import type { ActivityInput } from './activity.js';
import { usable } from './common.js';
import { pickExitPool, type ExitInput } from './exit.js';
import { pickMainPool } from './market.js';

/** The trade sample's window: the 24 hours before `now`, in the module's minute format. */
export function sampleWindow(now: Date): { from: string; to: string } {
  const minute = (d: Date) => d.toISOString().slice(0, 16);
  return { from: minute(new Date(now.getTime() - 24 * 3_600_000)), to: minute(now) };
}

export async function gatherActivity(cg: CoingeckoModule, mint: string, now: Date): Promise<ActivityInput> {
  const [tokenPools, tokenInfo, topTraders] = await Promise.all([cg.tokenPools(mint), cg.tokenInfo(mint), cg.topTraders(mint)]);
  const main = usable(tokenPools) ? pickMainPool(tokenPools.data.data) : null;
  if (!main) return { mint, tokenPools, tokenInfo, pool: null, trades: null, topTraders, now };
  const [pool, trades] = await Promise.all([cg.pool(main.address), cg.trades(main.address, sampleWindow(now))]);
  return { mint, tokenPools, tokenInfo, pool, trades, topTraders, now };
}

export async function gatherExit(cg: CoingeckoModule, mint: string, now: Date): Promise<ExitInput> {
  const [tokenPools, topHolders, holdersChart] = await Promise.all([cg.tokenPools(mint), cg.topHolders(mint), cg.holdersChart(mint)]);
  const list = usable(tokenPools) ? tokenPools.data.data : [];
  const exitPool = pickExitPool(list);
  if (!exitPool) return { mint, tokenPools, pools: null, pool: null, topHolders, holdersChart, removals: null, now };
  const [pool, pools, removals] = await Promise.all([
    cg.pool(exitPool),
    cg.pools(list.map((p) => p.attributes.address)),
    cg.liquidityRemovals(exitPool),
  ]);
  return { mint, tokenPools, pools, pool, topHolders, holdersChart, removals, now };
}

/**
 * The module with a time limit (data dictionary, `ROUTE_BUDGET_MS`): a call still running at `deadline`
 * is answered as an error marked `timedOut`, so the answer names it as a missing input and lowers its
 * confidence instead of keeping the visitor waiting. The call itself goes on and fills the cache.
 */
export function withDeadline(cg: CoingeckoModule, deadline: number, now: () => number = Date.now): CoingeckoModule {
  const wrapped = {} as Record<string, unknown>;
  for (const name of Object.keys(cg) as (keyof CoingeckoModule)[]) {
    const fn = cg[name] as (...args: unknown[]) => Promise<CgResult<unknown>>;
    wrapped[name] = async (...args: unknown[]): Promise<CgResult<unknown>> => {
      const left = deadline - now();
      const late: CgResult<unknown> = { status: 'error', data: null, fetchedAt: null, freshness: null, cacheKey: '', timedOut: true };
      if (left <= 0) return late;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const call = fn.apply(cg, args);
      call.catch(() => {}); // a call finishing after the limit must not surface as an unhandled rejection
      try {
        return await Promise.race([call, new Promise<CgResult<unknown>>((resolve) => (timer = setTimeout(() => resolve(late), left)))]);
      } finally {
        clearTimeout(timer);
      }
    };
  }
  return wrapped as unknown as CoingeckoModule;
}
