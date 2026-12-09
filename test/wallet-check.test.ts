// The wallet check: the holdings picked from a wallet's balances (base currencies counted, tokens with
// too little in pools left out, the cap), then POST /api/wallet on seven validation recordings held by a
// made-up wallet (both answers stored with source `wallet`, as a token check answers them), the address
// kept out of the answer, the cache and the logs, the request's shape refused before any call, the
// visitor's wallet checks (the sample wallet and a re-read within the cache time not counted), the time
// limit, the site's daily checks, the pauses, CoinGecko down, and a token CoinGecko doesn't know.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { REFUSAL_MESSAGE } from '../server/caps';
import { createCoingecko, type WalletBalances } from '../server/coingecko';
import { activityAnswer } from '../server/checks/activity';
import { exitAnswer } from '../server/checks/exit';
import { gatherActivity, gatherExit } from '../server/checks/gather';
import { cgCache, checks, usageCounters } from '../server/db/schema';
import { route, type Deps } from '../server/router';
import { WALLET_MESSAGES } from '../server/routes/wallet';
import { DEFAULTS, type Settings } from '../server/settings';
import { pickHoldings, WALLET_NOTICES } from '../server/wallet';
import { T_mainpool_depth } from '../server/thresholds';
import { WALLET_BODY_MAX_BYTES, type WalletView } from '../shared/wallet';
import { emptyTables, testDb } from './db';
import { readRecording, recordedFetch } from './recorded';

let t: Awaited<ReturnType<typeof testDb>>;
const logs: string[] = [];
beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation((line: unknown) => void logs.push(String(line)));
  t = await testDb();
});
afterAll(async () => {
  vi.restoreAllMocks();
  await t.client.close();
});
beforeEach(async () => {
  logs.length = 0;
  await emptyTables(t.client);
});

// Seven tokens recorded through the module within a minute of each other on Dec 8, and the hour after.
// FEPE, recorded the same day, is drained: its exit is thin.
const FOLDERS = ['QAURA-DCgF', 'QI-9xtn', 'ZEREBRO-8x5V', 'ACT-GJAF', 'JUP-JUPy', 'BONK-DezX', 'FEPE-ECCn'];
const REC = Object.fromEntries(FOLDERS.map((f) => [f, readRecording(f)]));
const AT = new Date('2026-12-08T02:13:30Z');
const VISITOR = '6f1c2b9e-3d4a-4f5b-8c6d-7e8f9a0b1c2d';
/** Made-up wallets: valid base58 addresses with no meaning. */
const WALLET = 'HXtBm8XZbxaTt41uqaKhwUAa6Z1aPyvJdsZVENiWsetg';
const SAMPLE = '3vZ8nWdRwJ1gKcHhLqPuTyQxS7aEbF2mN4pVkC9oRiUj';
const WSOL = 'So11111111111111111111111111111111111111112';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
/** A valid address CoinGecko has no token for. */
const UNKNOWN = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const JUNK = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

type Balance = WalletBalances['balances'][number];
const holding = (address: string, value: number, reserve: number | null, extra: Partial<Balance> = {}): Balance => ({
  address,
  balance: '1',
  balance_raw: '1',
  coingecko_coin_id: null,
  decimals: 6,
  h24_price_change_percentage: null,
  name: `Token ${address.slice(0, 4)}`,
  network: 'solana',
  price_usd: '1',
  symbol: address.slice(0, 4),
  token_type: 'spl',
  total_reserve_in_usd: reserve === null ? null : String(reserve),
  value_usd: String(value),
  ...extra,
});

/** The made-up wallet: six recorded tokens, SOL, USDC, a token with no real market and one not found. */
function balances(): WalletBalances {
  const list = [
    holding('So11111111111111111111111111111111111111111', 400, null, { token_type: 'native', name: 'SOL', symbol: 'SOL' }),
    holding(USDC, 100, 5e8),
    holding(JUNK, 1e8, 500), // the "$185M ETH" of spike 11: a price with no market behind it
    ...FOLDERS.map((f, i) => holding(REC[f]!.mint, 200 - i * 20, 1e6)),
    holding(UNKNOWN, 50, 2e4),
  ];
  return { balances: list, networks: [], total_holdings: 240, total_value_usd: '0' };
}

function wallet(): (address: string) => { status: number; body: unknown } {
  return (address) => ({
    status: 200,
    body: { data: { id: address, type: 'wallet_balances', attributes: { wallet_address: address, ...balances() } } },
  });
}

function deps(opts: { settings?: Partial<Settings>; budgetMs?: number; down?: boolean; now?: Date } = {}) {
  const made = { count: 0 };
  const settings = { ...DEFAULTS, ...opts.settings };
  const d: Deps = {
    db: () => t.db,
    settings: () => settings,
    sampleWallet: SAMPLE,
    walletBudgetMs: opts.budgetMs,
    now: () => opts.now ?? AT,
    cg: (db, s) => {
      made.count += 1;
      const serve = opts.down ? () => ({ status: 500, body: { error: 'down' } }) : wallet();
      return createCoingecko({ db, settings: s, apiKey: 'test-key-not-real', now: () => opts.now ?? AT, fetch: recordedFetch(FOLDERS, undefined, serve) });
    },
  };
  return { d, made };
}

function post(body: unknown, opts: { cookie?: string | null; type?: string; method?: string; raw?: string } = {}) {
  const headers: Record<string, string> = { 'content-type': opts.type ?? 'application/json' };
  const cookie = opts.cookie === undefined ? `ct_visitor=${VISITOR}` : opts.cookie;
  if (cookie) headers.cookie = cookie;
  const method = opts.method ?? 'POST';
  return new Request('https://cleantape.test/api/wallet', {
    method,
    headers,
    ...(method === 'GET' || method === 'HEAD' ? {} : { body: opts.raw ?? JSON.stringify(body) }),
  });
}

const walletClaims = async () => (await t.db.select().from(usageCounters).where(eq(usageCounters.key, `wallet:visitor:${VISITOR}`)))[0]?.count ?? 0;

describe('the holdings picked', () => {
  it('counts SOL and stablecoins without checking them, leaves out tokens with too little in pools, largest first', () => {
    const picked = pickHoldings(balances());
    expect(picked.toCheck.map((h) => h.mint)).toEqual([...FOLDERS.map((f) => REC[f]!.mint), UNKNOWN]);
    expect(picked.baseUsd).toBe(500);
    expect(picked.leftOut).toBe(1);
    expect(picked.countedUsd).toBe(500 + (200 + 180 + 160 + 140 + 120 + 100 + 80) + 50);
    expect(picked).toMatchObject({ holdings: 240, read: 11, beyondCap: 0 });
  });

  it('stops at the cap, joins a token listed twice, and skips other networks, no value and bad addresses', () => {
    const list = [
      holding(REC['JUP-JUPy']!.mint, 10, 1e6),
      holding(REC['JUP-JUPy']!.mint, 15, 1e6),
      holding(REC['BONK-DezX']!.mint, 20, 1e6),
      holding(REC['QI-9xtn']!.mint, 5, 1e6),
      holding(REC['ACT-GJAF']!.mint, 30, 1e6, { network: 'eth' }),
      holding(REC['QAURA-DCgF']!.mint, 0, 1e6),
      holding('not-an-address', 99, 1e6),
      holding(WSOL, 7, 1e9),
      holding(REC['ZEREBRO-8x5V']!.mint, 40, T_mainpool_depth - 1),
    ];
    const picked = pickHoldings({ balances: list, networks: [], total_holdings: 9, total_value_usd: '0' }, 2);
    expect(picked.toCheck).toEqual([
      expect.objectContaining({ mint: REC['JUP-JUPy']!.mint, valueUsd: 25 }),
      expect.objectContaining({ mint: REC['BONK-DezX']!.mint, valueUsd: 20 }),
    ]);
    expect(picked).toMatchObject({ beyondCap: 1, leftOut: 2, baseUsd: 7, countedUsd: 25 + 20 + 5 + 7 });
  });

  it('keeps a token’s name and symbol as text, cut and cleaned', () => {
    const long = `<img src=x onerror=alert(1)>${'x'.repeat(100)}`;
    const picked = pickHoldings({ balances: [holding(REC['JUP-JUPy']!.mint, 1, 1e6, { name: long, symbol: 'J\u0000UP‮' })], networks: [], total_holdings: 1, total_value_usd: '1' });
    expect(picked.toCheck[0]!.token).toEqual({ name: long.slice(0, 64), symbol: 'JUP' });
  });
});

describe('POST /api/wallet', () => {
  it('checks each token with both answers, stored with source wallet, as a token check answers them', async () => {
    const { d } = deps();
    const res = await route(post({ address: WALLET }), d);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const view = (await res.json()) as WalletView;
    expect(view).toMatchObject({ sample: false, holdings: 240, read: 11, leftOut: 1, baseUsd: 500, beyondCap: 0, state: 'complete' });
    expect(view.notice).toBeUndefined();
    expect(view.rows.map((r) => [r.mint, r.state])).toEqual([...FOLDERS.map((f) => [REC[f]!.mint, 'checked']), [UNKNOWN, 'not_found']]);

    const cg = createCoingecko({ db: t.db, settings: DEFAULTS, apiKey: 'test-key-not-real', now: () => AT, fetch: recordedFetch(FOLDERS) });
    for (const row of view.rows.slice(0, FOLDERS.length)) {
      expect(row.activity!.label).toBe(activityAnswer(await gatherActivity(cg, row.mint, AT)).label);
      expect(row.exit!.label).toBe(exitAnswer(await gatherExit(cg, row.mint, AT)).label);
    }
    const stored = await t.db.select().from(checks);
    expect(stored).toHaveLength(FOLDERS.length * 2);
    expect(new Set(stored.map((r) => r.source))).toEqual(new Set(['wallet']));

    // The shares are of the value counted, from the rows' own labels.
    const sum = (keep: (r: WalletView['rows'][number]) => boolean) => view.rows.filter(keep).reduce((s, r) => s + r.valueUsd, 0) / view.countedUsd;
    expect(view.shares.fewWallets).toBeCloseTo(sum((r) => r.activity?.label === 'few_wallets'), 10);
    expect(view.shares.thin).toBeCloseTo(sum((r) => r.exit?.label === 'thin'), 10);
    expect(view.shares.checked).toBeCloseTo(sum((r) => r.state === 'checked'), 10);
    expect(view.shares.thin).toBeCloseTo(80 / view.countedUsd, 10);
  });

  it('keeps the address out of the answer, the cache, the stored checks and the logs', async () => {
    const res = await route(post({ address: WALLET }), deps().d);
    expect(await res.text()).not.toContain(WALLET);
    expect(JSON.stringify(await t.db.select().from(cgCache))).not.toContain(WALLET);
    expect(JSON.stringify(await t.db.select().from(checks))).not.toContain(WALLET);
    expect(logs.length).toBeGreaterThan(0);
    for (const line of logs) expect(line).not.toContain(WALLET);
    expect(JSON.parse(logs.at(-1)!)).toEqual({ route: 'wallet', tokens: 8, checked: 7, ms: expect.any(Number) });
  });

  it('refuses a bad request or address before any call or claim', async () => {
    const { d, made } = deps();
    const cases: [Request, number, string][] = [
      [post({ address: 'not-an-address' }), 400, 'bad_address'],
      [post({ address: `${WALLET}0` }), 400, 'bad_address'],
      [post({ address: 42 }), 400, 'bad_request'],
      [post(null, { raw: '{"address":' }), 400, 'bad_request'],
      [post({ address: WALLET }, { type: 'text/plain' }), 415, 'bad_request'],
      [post(null, { raw: JSON.stringify({ address: WALLET, pad: 'x'.repeat(WALLET_BODY_MAX_BYTES) }) }), 413, 'bad_request'],
      [post({ address: WALLET }, { method: 'GET' }), 405, 'method_not_allowed'],
    ];
    for (const [request, status, error] of cases) {
      const res = await route(request, d);
      expect(res.status, error).toBe(status);
      expect(await res.json()).toMatchObject({ error });
    }
    expect((await route(post({ address: 'x' }), d)).headers.get('allow')).toBeNull();
    expect((await route(post({ address: WALLET }, { method: 'PUT' }), d)).headers.get('allow')).toBe('POST');
    expect(made.count).toBe(0);
    expect(await t.db.select().from(usageCounters)).toHaveLength(0);
    expect((await (await route(post({ address: 'x' }), d)).json()).message).toBe(WALLET_MESSAGES.bad_address);
  });

  it('sets the visitor cookie for a new visitor', async () => {
    const res = await route(post({ address: WALLET }, { cookie: null }), deps().d);
    expect(res.headers.get('set-cookie')).toMatch(/^ct_visitor=[0-9a-f-]{36}; .*HttpOnly; Secure; SameSite=Lax$/);
  });

  it('counts the visitor’s wallet checks, but not the sample wallet or a re-read within the cache time', async () => {
    const { d } = deps({ settings: { capWalletsPerVisitorPerDay: 2 } });
    expect((await route(post({ address: WALLET }), d)).status).toBe(200);
    expect(await walletClaims()).toBe(1);
    // Within CACHE_WALLET_MINUTES: the holdings come from the cache and the answers are fresh, so it is free.
    const again = await route(post({ address: WALLET }), d);
    expect(again.status).toBe(200);
    expect(await walletClaims()).toBe(1);
    // Only an answer left partial is made again; a complete one is reused.
    const first = await t.db.select().from(checks);
    expect(first.length).toBeLessThan(FOLDERS.length * 2 + 2);

    expect((await route(post({ address: SAMPLE }), d)).status).toBe(200);
    expect(((await (await route(post({ address: SAMPLE }), d)).json()) as WalletView).sample).toBe(true);
    expect(await walletClaims()).toBe(1);

    const other = 'Cq4bSRBLwhRpSBrX2xKyeXmMvKUcCPTSwKQo5uD2Wb3t';
    expect((await route(post({ address: other }), d)).status).toBe(200);
    const refused = await route(post({ address: 'BW6QDjTJVoAZ54niFH7Wr7fcKBWcx6VHpmESXJ8FguUp' }), d);
    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual({ error: 'visitor_wallets', message: REFUSAL_MESSAGE.visitor_wallets });
    expect((await route(post({ address: SAMPLE }), d)).status).toBe(200);
  });

  it('names the tokens not reached in time, and checking again finishes them', async () => {
    const res = await route(post({ address: WALLET }), deps({ budgetMs: 0 }).d);
    const view = (await res.json()) as WalletView;
    expect(view.state).toBe('partial');
    expect(view.notice).toEqual({ code: 'time', message: WALLET_NOTICES.time });
    expect(view.rows.every((r) => r.state === 'not_checked' && !r.activity && !r.exit)).toBe(true);
    expect(view.shares).toEqual({ checked: 0, fewWallets: 0, thin: 0 });

    const done = (await (await route(post({ address: WALLET }), deps().d)).json()) as WalletView;
    expect(done.state).toBe('complete');
    expect(await walletClaims()).toBe(1);
  });

  it('stops at the site’s daily checks, with their words', async () => {
    const res = await route(post({ address: WALLET }), deps({ settings: { capChecksPerDay: 1 } }).d);
    const view = (await res.json()) as WalletView;
    expect(view.state).toBe('partial');
    expect(view.notice).toEqual({ code: 'site_checks', message: REFUSAL_MESSAGE.site_checks });
    // Two answers fit; the workers run side by side, so they may be two tokens' activity answers.
    expect(view.rows.filter((r) => r.activity || r.exit).length).toBeGreaterThanOrEqual(1);
    expect(await t.db.select().from(checks)).toHaveLength(2);
  });

  it('refuses while checks are paused or after the key ends, with no call', async () => {
    const off = deps({ settings: { checksOn: false } });
    const res = await route(post({ address: WALLET }), off.d);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'checks_off', message: REFUSAL_MESSAGE.checks_off });
    const ended = deps({ settings: { keyEnded: true } });
    const res2 = await route(post({ address: WALLET }), ended.d);
    expect(res2.status).toBe(503);
    expect((await res2.json()).message).toBe('Live checks ended with the hackathon on Dec 31.');
    expect(off.made.count + ended.made.count).toBe(0);
  });

  it('says CoinGecko is unreachable and gives the wallet check back', async () => {
    const res = await route(post({ address: WALLET }), deps({ down: true }).d);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'unreachable', message: WALLET_MESSAGES.unreachable });
    expect(await walletClaims()).toBe(0);
  });

  it('answers 503 with no database', async () => {
    const res = await route(post({ address: WALLET }), { ...deps().d, db: () => undefined });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'unavailable', message: WALLET_MESSAGES.unavailable });
  });

  it('keeps the page’s views of the made-up wallet (WRITE_VIEW_FIXTURES=1 writes them)', async () => {
    // The page's tests and screenshots read these: a wallet not reached in time, then finished.
    const write = (name: string, body: unknown) => {
      const file = new URL(`./fixtures/views/${name}.json`, import.meta.url);
      if (process.env.WRITE_VIEW_FIXTURES === '1') {
        mkdirSync(new URL('./fixtures/views/', import.meta.url), { recursive: true });
        writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
      }
      expect(JSON.parse(readFileSync(file, 'utf8')), name).toEqual(body);
    };
    write('wallet-partial', await (await route(post({ address: WALLET }), deps({ settings: { capChecksPerDay: 2 } }).d)).json());
    await emptyTables(t.client);
    write('wallet-done', await (await route(post({ address: WALLET }), deps().d)).json());
  });
});
