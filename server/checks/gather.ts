// Fetches what the activity answer reads, through the CoinGecko module (architecture.md, How a token
// check flows, step 4): token pools and token info first, which pick the main pool, then the main pool's
// data, its trade sample and top traders; for the exit answer, every pool, the top holders, the holders
// chart and the exit pool's removals.
import type { CoingeckoModule } from '../coingecko.js';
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
