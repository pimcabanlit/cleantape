// Records the validation tokens' CoinGecko responses through the module (build plan, Phase 2, task 3).
//
//   npm run record:validation               # all seven tokens in scripts/validation-tokens.json
//   npm run record:validation -- QAURA JUP  # only these
//
// Run on a machine whose git-ignored .env holds COINGECKO_API_KEY (never paste it into a command). The
// module runs against a throwaway in-memory Postgres (PGlite), so its budgets and cache work as in
// production and nothing is written to Neon. Each token costs about 12 calls: token info, its pools,
// the main pool, every pool at once, up to 4 trade pages over the last 24 hours, top traders, top holders,
// the holders chart and up to 2 pages of liquidity removals.
//
// The module's fetch is wrapped to keep each response body exactly as received, which is what the
// tests serve back through the real SDK. No header is kept, so the key can't be; the script also stops
// before writing if any recorded text holds anything shaped like a key. The script never reads the key
// itself: .env is loaded into the environment, and the module reads it from there (test/one-module.test.ts).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { sampleWindow } from '../server/checks/gather.js';
import { pickMainPool } from '../server/checks/market.js';
import { createCoingecko } from '../server/coingecko.js';
import type { Db } from '../server/db/client.js';
import * as schema from '../server/db/schema.js';
import { readSettings } from '../server/settings.js';

interface Token {
  n: number;
  token: string;
  folder: string;
  mint: string;
}

interface Call {
  file: string;
  endpoint: string;
  path: string;
  params: Record<string, string>;
  status: number;
  ms: number;
}

const OUT = join('test', 'fixtures', 'validation');
const KEY_SHAPED = /CG-[A-Za-z0-9]{16,}/;

try {
  process.loadEnvFile('.env');
} catch {
  // No .env: the key may already be in the environment.
}

const all: Token[] = JSON.parse(readFileSync(join('scripts', 'validation-tokens.json'), 'utf8')).tokens;
const wanted = process.argv.slice(2);
const tokens = wanted.length ? all.filter((t) => wanted.includes(t.token)) : all;
if (tokens.length === 0) {
  console.error(`record:validation: no token matches ${wanted.join(', ')}. Known: ${all.map((t) => t.token).join(', ')}`);
  process.exit(1);
}

/** Which file a request's response goes in, by its path (test/fixtures/validation/README.md). */
function fileFor(path: string, mainPool: string): string | null {
  if (/\/tokens\/[^/]+\/info$/.test(path)) return 'tokenInfo';
  if (/\/tokens\/[^/]+\/pools$/.test(path)) return 'tokenPools';
  if (/\/tokens\/[^/]+\/top_traders$/.test(path)) return 'topTraders';
  if (/\/tokens\/[^/]+\/top_holders$/.test(path)) return 'topHolders';
  if (/\/tokens\/[^/]+\/holders_chart$/.test(path)) return 'holdersChart';
  if (/\/pools\/multi\//.test(path)) return 'pools';
  if (/\/trades\/range$/.test(path)) return 'trades';
  if (/\/liquidity_events$/.test(path)) return 'liquidityRemovals';
  if (path.endsWith(`/pools/${mainPool}`)) return 'pool';
  return null; // /key, read by the monthly stop: not a fixture
}

const client = new PGlite();
const db = drizzle(client, { schema });
await migrate(db, { migrationsFolder: 'db/migrations' });

for (const token of tokens) {
  const calls: Call[] = [];
  const bodies = new Map<string, string>();
  const pages = new Map<string, number>();
  let mainPool = ''; // picked from the token's pools, as a check picks it (server/checks/market.ts)

  const recordingFetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    const started = Date.now();
    const response = await fetch(input, init);
    const text = await response.clone().text();
    const base = fileFor(url.pathname, mainPool);
    if (base) {
      const n = (pages.get(base) ?? 0) + 1;
      pages.set(base, n);
      const file = `${base}${n > 1 ? `-${n}` : ''}.json`;
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
      const stored = response.ok ? body : { status: response.status, error: body };
      bodies.set(file, `${JSON.stringify(stored, null, 2)}\n`);
      calls.push({
        file,
        endpoint: base,
        path: url.pathname.replace(/^\/api\/v3/, ''),
        params: Object.fromEntries(url.searchParams),
        status: response.status,
        ms: Date.now() - started,
      });
    }
    return response;
  };

  const cg = createCoingecko({ db: db as unknown as Db, settings: readSettings(), fetch: recordingFetch });
  const now = new Date();
  const window = sampleWindow(now);

  const pools = await cg.tokenPools(token.mint);
  if (pools.refusal === 'key_unset') {
    console.error('record:validation: no key. Put COINGECKO_API_KEY in the git-ignored .env, then run this again.');
    process.exit(1);
  }
  const main = pickMainPool(pools.data?.data ?? []);
  if (!main) {
    console.error(`record:validation: ${token.token} has no pool that holds anything and traded in 24 hours. Nothing written.`);
    continue;
  }
  mainPool = main.address;
  await cg.tokenInfo(token.mint);
  await cg.pool(mainPool);
  const addresses = (pools.data?.data ?? []).map((p) => p.attributes.address);
  if (addresses.length) await cg.pools(addresses);
  await cg.trades(mainPool, window);
  await cg.topTraders(token.mint);
  await cg.topHolders(token.mint);
  await cg.holdersChart(token.mint);
  await cg.liquidityRemovals(mainPool);

  const recording = {
    token: token.token,
    mint: token.mint,
    mainPool,
    recordedAt: now.toISOString(),
    tradeWindow: window,
    via: 'CleanTape CoinGecko module (scripts/record-validation.ts)',
    calls,
  };
  const files = new Map(bodies);
  files.set('recording.json', `${JSON.stringify(recording, null, 2)}\n`);

  for (const [file, text] of files) {
    if (KEY_SHAPED.test(text)) {
      console.error(`record:validation: ${token.token}/${file} holds something shaped like a key. Nothing written.`);
      process.exit(1);
    }
  }
  const dir = join(OUT, token.folder);
  mkdirSync(dir, { recursive: true });
  for (const [file, text] of files) writeFileSync(join(dir, file), text);
  const statuses = calls.map((c) => `${c.file} ${c.status}`).join(', ');
  console.log(`record:validation: ${token.token} → ${dir} (${calls.length} calls: ${statuses})`);
}

await client.close();
