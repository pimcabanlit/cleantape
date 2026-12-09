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

/** A module whose fetch serves `folder`'s recording, on a fresh test database. */
export function recordedModule(folder: string, db: Db, now: () => Date, settings: Settings = DEFAULTS): CoingeckoModule {
  const rec = readRecording(folder);
  const pages = new Map<string, number>();
  const page = (base: string, cursor: string | null) => {
    if (!cursor) return body(folder, `${base}.json`);
    const n = (pages.get(base) ?? 1) + 1;
    pages.set(base, n);
    return body(folder, `${base}-${n}.json`);
  };
  const routes: [RegExp, (url: URL, m: RegExpMatchArray) => { status: number; body: unknown } | null][] = [
    [/\/tokens\/([^/]+)\/info$/, (_u, m) => (m[1] === rec.mint ? body(folder, 'tokenInfo.json') : null)],
    [/\/tokens\/([^/]+)\/pools$/, (_u, m) => (m[1] === rec.mint ? body(folder, 'tokenPools.json') : null)],
    [/\/tokens\/([^/]+)\/top_traders$/, (_u, m) => (m[1] === rec.mint ? body(folder, 'topTraders.json') : null)],
    [/\/tokens\/([^/]+)\/top_holders$/, (_u, m) => (m[1] === rec.mint ? body(folder, 'topHolders.json') : null)],
    [/\/tokens\/([^/]+)\/holders_chart$/, (_u, m) => (m[1] === rec.mint ? body(folder, 'holdersChart.json') : null)],
    [/\/pools\/multi\/[^/]+$/, () => body(folder, 'pools.json')],
    [/\/pools\/([^/]+)\/trades\/range$/, (u, m) => (m[1] === rec.mainPool ? page('trades', u.searchParams.get('cursor')) : null)],
    [/\/pools\/([^/]+)\/liquidity_events$/, (u, m) => (m[1] === rec.mainPool ? page('liquidityRemovals', u.searchParams.get('cursor')) : null)],
    [/\/pools\/([^/]+)$/, (_u, m) => (m[1] === rec.mainPool ? body(folder, 'pool.json') : null)],
    [/\/key$/, () => ({ status: 200, body: { plan: 'Analyst', current_total_monthly_calls: 0, api_key_current_total_monthly_calls: 0 } })],
  ];
  const fetch = async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    let reply: { status: number; body: unknown } | null = null;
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
  return createCoingecko({ db, settings, apiKey: 'test-key-not-real', now, fetch });
}
