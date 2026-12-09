// The CoinGecko module through the real SDK, answering from one validation recording
// (test/fixtures/validation/<folder>/). A call the recording didn't make gets a 404, so a check never
// reads another pool's data by mistake. Paged endpoints serve their pages in order (trades.json,
// trades-2.json, …). A recorded failure ({ status, error }) is served with its status.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createCoingecko, type CoingeckoModule } from '../server/coingecko';
import type { Db } from '../server/db/client';
import { DEFAULTS, type Settings } from '../server/settings';

const ROOT = new URL('./fixtures/validation/', import.meta.url);

export const recordingFolders = () =>
  readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

export interface Recording {
  token: string;
  mint: string;
  mainPool: string;
  recordedAt: string;
  calls: { file: string; endpoint: string; path?: string; params: Record<string, string>; status: number }[];
}

export function readRecording(folder: string): Recording {
  return JSON.parse(readFileSync(new URL(`${folder}/recording.json`, ROOT), 'utf8'));
}

function body(folder: string, file: string): { status: number; body: unknown } | null {
  const url = new URL(`${folder}/${file}`, ROOT);
  if (!existsSync(url)) return null;
  const parsed = JSON.parse(readFileSync(url, 'utf8'));
  const failed = parsed && typeof parsed === 'object' && 'status' in parsed && 'error' in parsed && !('data' in parsed);
  return failed ? { status: parsed.status, body: parsed.error } : { status: 200, body: parsed };
}

type Reply = { status: number; body: unknown } | null;

/** The pool addresses in a recording's tokenPools.json, for routing `/pools/multi/...` to its folder. */
function poolsOf(folder: string): string[] {
  const listed = body(folder, 'tokenPools.json');
  const data = (listed?.body as { data?: { attributes?: { address?: string } }[] } | undefined)?.data ?? [];
  return data.map((p) => p.attributes?.address ?? '').filter(Boolean);
}

/**
 * A fetch serving several recordings at once, each call routed to the recording of its mint or pool,
 * `/trending_pools` answered by `trending` and a wallet's `/balances` by `wallet` (404 when not given).
 * A call no recording made gets a 404.
 */
export function recordedFetch(folders: string[], trending?: () => Reply, wallet?: (address: string) => Reply) {
  const recs = folders.map((folder) => ({ folder, rec: readRecording(folder), pools: poolsOf(folder) }));
  const byMint = new Map(recs.map((r) => [r.rec.mint, r]));
  const byMainPool = new Map(recs.map((r) => [r.rec.mainPool, r]));
  const pages = new Map<string, number>();
  const page = (folder: string, base: string, cursor: string | null) => {
    if (!cursor) return body(folder, `${base}.json`);
    const n = (pages.get(`${folder}/${base}`) ?? 1) + 1;
    pages.set(`${folder}/${base}`, n);
    return body(folder, `${base}-${n}.json`);
  };
  const forMint = (file: string) => (_u: URL, m: RegExpMatchArray) => {
    const r = byMint.get(m[1]!);
    return r ? body(r.folder, file) : null;
  };
  const routes: [RegExp, (url: URL, m: RegExpMatchArray) => Reply][] = [
    [/\/trending_pools$/, () => (trending ? trending() : null)],
    [/\/wallets\/([^/]+)\/balances$/, (_u, m) => (wallet ? wallet(m[1]!) : null)],
    [/\/tokens\/([^/]+)\/info$/, forMint('tokenInfo.json')],
    [/\/tokens\/([^/]+)\/pools$/, forMint('tokenPools.json')],
    [/\/tokens\/([^/]+)\/top_traders$/, forMint('topTraders.json')],
    [/\/tokens\/([^/]+)\/top_holders$/, forMint('topHolders.json')],
    [/\/tokens\/([^/]+)\/holders_chart$/, forMint('holdersChart.json')],
    [
      /\/pools\/multi\/([^/]+)$/,
      (_u, m) => {
        const first = decodeURIComponent(m[1]!).split(',')[0]!;
        const r = recs.find((x) => x.pools.includes(first));
        return r ? body(r.folder, 'pools.json') : null;
      },
    ],
    [
      /\/pools\/([^/]+)\/trades\/range$/,
      (u, m) => {
        const r = byMainPool.get(m[1]!);
        return r ? page(r.folder, 'trades', u.searchParams.get('cursor')) : null;
      },
    ],
    [
      /\/pools\/([^/]+)\/liquidity_events$/,
      (u, m) => {
        const r = byMainPool.get(m[1]!);
        return r ? page(r.folder, 'liquidityRemovals', u.searchParams.get('cursor')) : null;
      },
    ],
    [
      /\/pools\/([^/]+)$/,
      (_u, m) => {
        const r = byMainPool.get(m[1]!);
        return r ? body(r.folder, 'pool.json') : null;
      },
    ],
    [/\/key$/, () => ({ status: 200, body: { plan: 'Analyst', current_total_monthly_calls: 0, api_key_current_total_monthly_calls: 0 } })],
  ];
  return async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    let reply: Reply = null;
    for (const [re, handler] of routes) {
      const m = url.pathname.match(re);
      if (m) {
        reply = handler(url, m);
        break;
      }
    }
    reply ??= { status: 404, body: { error: 'not in this recording' } };
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'content-type': 'application/json', 'retry-after-ms': '0' },
    });
  };
}

/** A module whose fetch serves `folder`'s recording, on a fresh test database. */
export function recordedModule(folder: string, db: Db, now: () => Date, settings: Settings = DEFAULTS): CoingeckoModule {
  return createCoingecko({ db, settings, apiKey: 'test-key-not-real', now, fetch: recordedFetch([folder]) });
}

/**
 * A trending-pools response made from recordings: each one's main pool as CoinGecko listed it in the
 * token's pools, in the order given.
 */
export function trendingFrom(folders: string[]): { data: unknown[]; included: unknown[] } {
  const included = new Map<string, unknown>();
  const data = folders.map((folder) => {
    const rec = readRecording(folder);
    const listed = body(folder, 'tokenPools.json')?.body as {
      data: { attributes: { address: string } }[];
      included?: { id: string; type: string }[];
    };
    for (const item of listed.included ?? []) if (item.type === 'dex') included.set(item.id, item);
    return listed.data.find((p) => p.attributes.address === rec.mainPool) ?? listed.data[0]!;
  });
  return { data, included: [...included.values()] };
}
