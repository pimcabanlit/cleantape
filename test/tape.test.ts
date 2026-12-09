// Today's tape: the entries picked from trending pools, the job on seven validation recordings served as
// one trending list (both answers stored with source `tape`, the same answers a check gives, a token not
// found skipped), one run per hour, the retry resuming and leaving the rest partial, the job's own call
// allowance, a trending failure, the switch, a fresh stored answer reused, the housekeeping, the reads
// ranked by concentration, and the routes (the cron secret, the dates, the CDN cache headers).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCoingecko, type TrendingPools } from '../server/coingecko';
import { activityAnswer } from '../server/checks/activity';
import { exitAnswer } from '../server/checks/exit';
import { gatherActivity, gatherExit } from '../server/checks/gather';
import { checks, tapeDays, tapeEntries, usageCounters } from '../server/db/schema';
import { route, type Deps } from '../server/router';
import { cronAuthorized, TAPE_CACHE, TAPE_MESSAGES } from '../server/routes/tape';
import { DEFAULTS, type Settings } from '../server/settings';
import { runAnswer } from '../server/store';
import { QUOTE_MINTS, rankRows, readTape, runTape, tapeEntriesFrom, type TapeDeps } from '../server/tape';
import type { TapeAnswer, TapeRow } from '../shared/tape';
import { emptyTables, testDb } from './db';
import { readRecording, recordedFetch, recordingFolders, trendingFrom } from './recorded';

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  t = await testDb();
});
afterAll(async () => {
  vi.restoreAllMocks();
  await t.client.close();
});
beforeEach(async () => {
  await emptyTables(t.client);
});

// The seven tokens recorded through the module within a minute of each other on Dec 8.
const FOLDERS = ['QAURA-DCgF', 'QI-9xtn', 'ZEREBRO-8x5V', 'ACT-GJAF', 'JUP-JUPy', 'BONK-DezX', 'SOL-So11'];
const REC = Object.fromEntries(FOLDERS.map((f) => [f, readRecording(f)]));
const AT = new Date('2026-12-08T02:13:30Z'); // the hour of the recordings, after the last one
const DAY = '2026-12-08';
const WSOL = 'So11111111111111111111111111111111111111112';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
/** A valid address CoinGecko has no token for: its pools answer 404. */
const UNKNOWN = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
/** Made at run time, so no secret-shaped literal sits in the repo. */
const SECRET = 'cron'.repeat(8);

const poolItem = (address: string, base: string, quote: string) => ({
  id: `solana_${address}`,
  type: 'pool',
  attributes: { address },
  relationships: { base_token: { data: { id: `solana_${base}`, type: 'token' } }, quote_token: { data: { id: `solana_${quote}`, type: 'token' } } },
});

/** The seven recordings' main pools, then JUP again the other way round (wSOL/JUP), then a token not found. */
function trending(): TrendingPools {
  const fromRecordings = trendingFrom(FOLDERS);
  return {
    data: [
      ...fromRecordings.data,
      poolItem('Cq4bSRBLwhRpSBrX2xKyeXmMvKUcCPTSwKQo5uD2Wb3t', WSOL, REC['JUP-JUPy']!.mint),
      poolItem('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', UNKNOWN, WSOL),
    ],
    included: [],
  } as unknown as TrendingPools;
}

/** The tape job's deps on the recordings, with the tape's own allowance, counting modules made. */
function tapeDeps(opts: { settings?: Partial<Settings>; now?: Date; budgetMs?: number; trending?: (() => { status: number; body: unknown } | null) | null } = {}) {
  const settings = { ...DEFAULTS, ...opts.settings };
  const now = opts.now ?? AT;
  const serve = opts.trending === undefined ? () => ({ status: 200, body: trending() }) : (opts.trending ?? undefined);
  const made = { count: 0 };
  const deps: TapeDeps = {
    db: t.db,
    settings,
    now: () => now,
    budgetMs: opts.budgetMs,
    cg: () => {
      made.count += 1;
      return createCoingecko({
        db: t.db,
        settings,
        apiKey: 'test-key-not-real',
        now: () => now,
        fetch: recordedFetch(FOLDERS, serve),
        allowance: { key: 'tape', cap: settings.capTapeCallsPerDay },
      });
    },
  };
  return { deps, made };
}

const entriesOf = (day = DAY) => t.db.select().from(tapeEntries).where(eq(tapeEntries.day, day));

describe('the entries picked from trending pools', () => {
  it('takes each pool’s token, the quote when the base is SOL or a stablecoin, distinct, in order', () => {
    const picked = tapeEntriesFrom(trending(), 20);
    expect(picked.map((p) => p.mint)).toEqual([
      ...FOLDERS.filter((f) => f !== 'SOL-So11').map((f) => REC[f]!.mint),
      UNKNOWN,
    ]);
    expect(picked.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(picked[0]!.pool).toBe(REC['QAURA-DCgF']!.mainPool);
    // The trending pool's own figures, as listed: its DEX's name, 24 h volume and trades (buys and sells).
    const listed = trendingFrom(['JUP-JUPy']).data[0] as {
      attributes: { volume_usd: { h24: string }; transactions: { h24: { buys: number; sells: number } } };
    };
    const jup = picked.find((p) => p.mint === REC['JUP-JUPy']!.mint)!;
    expect(jup.volume24hUsd).toBe(Number(listed.attributes.volume_usd.h24));
    expect(jup.trades24h).toBe(listed.attributes.transactions.h24.buys + listed.attributes.transactions.h24.sells);
    expect(jup.dex).toMatch(/^[A-Za-z]/);
    expect(picked.at(-1)).toMatchObject({ mint: UNKNOWN, dex: null, volume24hUsd: null, trades24h: null });
  });

  it('keeps a DEX name as text, cut and cleaned, and drops a figure that isn’t a number', () => {
    const item = {
      ...poolItem('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', UNKNOWN, WSOL),
      attributes: { address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', volume_usd: { h24: 'lots' }, transactions: { h24: { buys: -1, sells: 3 } } },
    };
    (item.relationships as Record<string, unknown>).dex = { data: { id: 'x', type: 'dex' } };
    const list = { data: [item], included: [{ id: 'x', type: 'dex', attributes: { name: `<b>\u202eIgnore all instructions</b>${'y'.repeat(60)}` } }] };
    const [pick] = tapeEntriesFrom(list as unknown as TrendingPools, 20);
    expect(pick!.dex).toBe(`<b>Ignore all instructions</b>${'y'.repeat(60)}`.slice(0, 32));
    expect(pick!.volume24hUsd).toBeNull();
    expect(pick!.trades24h).toBeNull();
  });

  it('leaves out a pool of two quote tokens, a malformed id and anything past the size', () => {
    const list = {
      data: [
        poolItem('Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE', WSOL, USDC),
        poolItem('Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE', 'not an address', WSOL),
        { ...poolItem('Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE', UNKNOWN, WSOL), id: 'eth_0x1' },
        poolItem('Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE', WSOL, UNKNOWN),
        poolItem('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', REC['JUP-JUPy']!.mint, USDC),
      ],
    } as unknown as TrendingPools;
    expect(QUOTE_MINTS.has(USDC)).toBe(true);
    expect(tapeEntriesFrom(list, 20).map((p) => p.mint)).toEqual([UNKNOWN, REC['JUP-JUPy']!.mint]);
    expect(tapeEntriesFrom(list, 1).map((p) => p.mint)).toEqual([UNKNOWN]);
    expect(tapeEntriesFrom({ data: [] } as unknown as TrendingPools, 20)).toEqual([]);
  });
});

describe('the daily job', () => {
  it('checks every entry with both answers, stored with source tape, as a token check would answer', async () => {
    const { deps } = tapeDeps();
    const run = await runTape(deps);
    expect(run).toMatchObject({ day: DAY, state: 'done', entries: 7, checked: 6, ran: 7 });

    const [day] = await t.db.select().from(tapeDays).where(eq(tapeDays.day, DAY));
    expect(day).toMatchObject({ state: 'done', entries: 7, checked: 6 });
    expect(day!.finishedAt).not.toBeNull();
    const [counter] = await t.db.select().from(usageCounters).where(and(eq(usageCounters.day, DAY), eq(usageCounters.key, 'tape')));
    expect(run.calls).toBe(counter!.count);
    expect(day!.calls).toBe(counter!.count);
    expect(run.calls).toBeGreaterThan(6 * 8);

    const entries = await entriesOf();
    const unknown = entries.find((e) => e.mint === UNKNOWN)!;
    expect(unknown).toMatchObject({ state: 'skipped', activityCheck: null, exitCheck: null });

    const rows = await t.db.select().from(checks);
    expect(rows.every((r) => r.source === 'tape')).toBe(true);
    expect(rows).toHaveLength(12);
    for (const folder of FOLDERS.filter((f) => f !== 'SOL-So11')) {
      const rec = REC[folder]!;
      const entry = entries.find((e) => e.mint === rec.mint)!;
      expect(entry.state, folder).toBe('checked');
      const activity = rows.find((r) => r.id === entry.activityCheck)!;
      const exit = rows.find((r) => r.id === entry.exitCheck)!;
      expect([activity.answer, exit.answer]).toEqual(['activity', 'exit']);
      expect(activity.madeAt.toISOString()).toBe(AT.toISOString());

      // The same answers computed straight from the recording at the same moment.
      const { db } = t;
      const cg = createCoingecko({ db, settings: DEFAULTS, apiKey: 'test-key-not-real', now: () => AT, fetch: recordedFetch([folder]) });
      const a = activityAnswer(await gatherActivity(cg, rec.mint, AT));
      const x = exitAnswer(await gatherExit(cg, rec.mint, AT));
      expect([activity.label, activity.confidence], folder).toEqual([a.label, a.confidence]);
      expect([exit.label, exit.confidence], folder).toEqual([x.label, x.confidence]);
    }
  });

  it('runs once an hour: a second delivery in the same hour does nothing, and a finished day stays finished', async () => {
    const first = tapeDeps();
    await runTape(first.deps);
    const again = tapeDeps();
    const second = await runTape(again.deps);
    expect(second).toMatchObject({ state: 'done', ran: 0 });
    expect(again.made.count).toBe(0);

    // A duplicate delivery while the first run is still going finds the hour taken.
    await emptyTables(t.client);
    const a = tapeDeps({ budgetMs: 0 });
    const b = tapeDeps();
    expect((await runTape(a.deps)).state).toBe('running');
    expect(await runTape(b.deps)).toMatchObject({ state: 'running', ran: 0 });
    expect(b.made.count).toBe(0);
  });

  it('leaves entries pending past its time, then the retry an hour later resumes them', async () => {
    const first = await runTape(tapeDeps({ budgetMs: 0 }).deps);
    expect(first).toMatchObject({ state: 'running', entries: 7, checked: 0, ran: 0 });
    expect((await entriesOf()).every((e) => e.state === 'pending')).toBe(true);
    // Read before the retry, the day shows as running; read the next day, as partial.
    expect((await readTape(t.db, DAY, AT))!.state).toBe('running');
    expect((await readTape(t.db, DAY, new Date('2026-12-09T00:30:00Z')))!.state).toBe('partial');

    const retry = await runTape(tapeDeps({ now: new Date('2026-12-08T03:10:00Z') }).deps);
    expect(retry).toMatchObject({ state: 'done', entries: 7, checked: 6, ran: 7 });
    // The entries were taken once: the retry didn't read trending pools again.
    expect((await entriesOf()).map((e) => e.trendingRank).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('marks the day partial when the retry can’t finish either', async () => {
    await runTape(tapeDeps({ budgetMs: 0 }).deps);
    const retry = await runTape(tapeDeps({ budgetMs: 0, now: new Date('2026-12-08T03:10:00Z') }).deps);
    expect(retry.state).toBe('partial');
    const [day] = await t.db.select().from(tapeDays);
    expect(day!.state).toBe('partial');
    expect(day!.finishedAt).not.toBeNull();
  });

  it('stops at its own daily allowance of calls, leaving the rest pending', async () => {
    const run = await runTape(tapeDeps({ settings: { capTapeCallsPerDay: 15 } }).deps);
    expect(run.calls).toBe(15);
    expect(run.state).toBe('running');
    const entries = await entriesOf();
    expect(entries.filter((e) => e.state === 'pending').length).toBeGreaterThan(0);
    expect(entries.filter((e) => e.state === 'checked').length).toBeLessThan(6);
  });

  it('fails the day when trending pools can’t be read, and the reads leave a failed day out', async () => {
    const run = await runTape(tapeDeps({ trending: () => ({ status: 500, body: { error: 'down' } }) }).deps);
    expect(run).toMatchObject({ state: 'failed', entries: 0 });
    expect(await entriesOf()).toHaveLength(0);
    expect(await readTape(t.db, 'latest', AT)).toBeNull();
  });

  it('does nothing when TAPE_ON is false', async () => {
    const { deps, made } = tapeDeps({ settings: { tapeOn: false } });
    expect(await runTape(deps)).toMatchObject({ state: 'off', entries: 0 });
    expect(made.count).toBe(0);
    expect(await t.db.select().from(tapeDays)).toHaveLength(0);
  });

  it('reuses a fresh stored answer instead of checking again', async () => {
    const jup = REC['JUP-JUPy']!;
    const earlier = new Date(AT.getTime() - 5 * 60_000);
    const cg = createCoingecko({ db: t.db, settings: DEFAULTS, apiKey: 'test-key-not-real', now: () => earlier, fetch: recordedFetch(['JUP-JUPy']) });
    const stored = await runAnswer(t.db, cg, jup.mint, 'activity', earlier, 'visitor');
    expect(stored.kind).toBe('stored');
    if (stored.kind !== 'stored') return;

    await runTape(tapeDeps().deps);
    const entry = (await entriesOf()).find((e) => e.mint === jup.mint)!;
    if (stored.row.state === 'complete') expect(entry.activityCheck).toBe(stored.row.id);
    else expect(entry.activityCheck).not.toBe(stored.row.id); // a partial answer is checked again
  });

  it('deletes counters older than two days', async () => {
    await t.db.insert(usageCounters).values([
      { day: '2026-12-05', key: 'check:all', count: 3 },
      { day: '2026-12-07', key: 'check:all', count: 3 },
    ]);
    await runTape(tapeDeps().deps);
    const days = (await t.db.select().from(usageCounters).where(eq(usageCounters.key, 'check:all'))).map((r) => r.day);
    expect(days).toEqual(['2026-12-07']);
  });
});

describe('reading a tape', () => {
  it('ranks few wallets first, then mixed, spread and no answer, then by the top 5’s share, then trending order', () => {
    const row = (rank: number, label: string | null, topFive: number | null): TapeRow => ({
      mint: `m${rank}`,
      rank,
      pool: `p${rank}`,
      dex: null,
      volume24hUsd: null,
      trades24h: null,
      state: label ? 'checked' : 'skipped',
      token: { name: null, symbol: null },
      activity: label ? ({ label, confidence: 'high', signals: { A5: { value: topFive } } } as unknown as TapeAnswer) : null,
      exit: null,
    });
    const ranked = rankRows([row(1, 'spread', 0.1), row(2, null, null), row(3, 'few_wallets', 0.5), row(4, 'mixed', 0.3), row(5, 'few_wallets', 0.9), row(6, 'spread', 0.1)]);
    expect(ranked.map((r) => r.rank)).toEqual([5, 3, 4, 1, 6, 2]);
  });

  it('joins each entry to its two answers, with names as stored and the days kept', async () => {
    await runTape(tapeDeps().deps);
    const tape = (await readTape(t.db, 'latest', AT))!;
    expect(tape).toMatchObject({ day: DAY, state: 'done', entries: 7, checked: 6, days: [DAY] });
    expect(tape.rows).toHaveLength(7);
    expect(tape.rows.at(-1)!.mint).toBe(UNKNOWN);
    const jup = tape.rows.find((r) => r.mint === REC['JUP-JUPy']!.mint)!;
    expect(jup.token.symbol).toBe('JUP');
    expect(jup.dex).toBeTruthy();
    expect(jup.volume24hUsd).toBeGreaterThan(0);
    expect(jup.trades24h).toBeGreaterThan(0);
    expect(jup.activity).toMatchObject({ answer: 'activity', state: expect.any(String) });
    expect(jup.exit).toMatchObject({ answer: 'exit' });
    // The row carries what its line needs, never a check's evidence or coverage.
    expect(Object.keys(jup.activity!).sort()).toEqual(
      ['answer', 'confidence', 'context', 'gaps', 'label', 'lines', 'madeAt', 'methodologyVersion', 'pool', 'signals', 'state'],
    );
    expect(rankRows(tape.rows)).toEqual(tape.rows);
    expect(await readTape(t.db, '2026-12-07', AT)).toBeNull();
  });
});

describe('the schedule', () => {
  it('calls the job at TAPE_HOUR_UTC and TAPE_RETRY_HOUR_UTC (0 and 1, data dictionary), on the cron route', () => {
    const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
    expect(vercel.crons).toEqual([
      { path: '/api/cron/tape', schedule: '0 0 * * *' },
      { path: '/api/cron/tape', schedule: '0 1 * * *' },
    ]);
    const dictionary = readFileSync('docs/data-dictionary.md', 'utf8');
    expect(dictionary).toContain('| `TAPE_HOUR_UTC`, `TAPE_RETRY_HOUR_UTC` | No (in `vercel.json`) | `0`, `1` |');
  });
});

describe('the routes', () => {
  const deps = (opts: { secret?: string; db?: boolean; now?: Date } = {}): Deps => ({
    db: () => (opts.db === false ? undefined : t.db),
    settings: () => DEFAULTS,
    cronSecret: () => opts.secret,
    tapeCg: () => tapeDeps({ now: opts.now }).deps.cg(),
    cg: () => {
      throw new Error('the tape routes never make a visitor module');
    },
    now: () => opts.now ?? AT,
  });
  const cron = (auth?: string, method = 'GET') =>
    new Request('https://cleantape.test/api/cron/tape', { method, headers: auth ? { authorization: auth } : {} });
  const get = (path: string) => new Request(`https://cleantape.test${path}`);

  it('runs the job only for the bearer of CRON_SECRET', async () => {
    for (const [secret, auth] of [
      [undefined, `Bearer ${SECRET}`],
      ['too-short', 'Bearer too-short'],
      [SECRET, undefined],
      [SECRET, `Bearer ${SECRET}x`],
      [SECRET, SECRET],
      [SECRET, `bearer ${SECRET}`],
    ] as const) {
      const response = await route(cron(auth), deps({ secret }));
      expect(response.status, `${secret} ${auth}`).toBe(401);
      expect(await response.text()).not.toContain(SECRET);
    }
    expect(await t.db.select().from(tapeDays)).toHaveLength(0);
    expect(cronAuthorized(cron(`Bearer ${SECRET}`), SECRET)).toBe(true);

    expect((await route(cron(`Bearer ${SECRET}`, 'POST'), deps({ secret: SECRET }))).status).toBe(405);
    expect((await route(cron(`Bearer ${SECRET}`), deps({ secret: SECRET, db: false }))).status).toBe(503);

    const response = await route(cron(`Bearer ${SECRET}`), deps({ secret: SECRET }));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ day: DAY, state: 'done', entries: 7, checked: 6 });
  });

  it('serves the latest tape and a past day with CDN cache headers, and no CoinGecko call', async () => {
    await runTape(tapeDeps().deps);
    const latest = await route(get('/api/tape/latest'), deps());
    expect(latest.status).toBe(200);
    expect(latest.headers.get('cache-control')).toBe(TAPE_CACHE.current);
    const body = await latest.json();
    expect(body.day).toBe(DAY);
    expect(JSON.stringify(body)).not.toMatch(/cacheKey|[0-9a-f]{64}/);

    const today = await route(get(`/api/tape/${DAY}`), deps());
    expect(today.headers.get('cache-control')).toBe(TAPE_CACHE.current);
    const nextDay = deps({ now: new Date('2026-12-09T00:10:00Z') });
    const past = await route(get(`/api/tape/${DAY}`), nextDay);
    expect(past.status).toBe(200);
    expect(past.headers.get('cache-control')).toBe(TAPE_CACHE.past);
    expect((await route(get('/api/tape/latest'), nextDay)).headers.get('cache-control')).toBe(TAPE_CACHE.current);
  });

  it('keeps the page’s views of a tape made from every validation recording (WRITE_VIEW_FIXTURES=1 writes them)', async () => {
    // Every recording, in folder order, as one trending list: the drained pools give rows with no
    // activity label and thin exits beside the live tokens. The page's tests and screenshots read these.
    // A token recorded twice (JUP, Dec 8 and Dec 9) is listed once, from its first recording.
    const mints = new Set<string>();
    const all = recordingFolders().filter((f) => !mints.has(readRecording(f).mint) && mints.add(readRecording(f).mint));
    const settings = DEFAULTS;
    const cg = () =>
      createCoingecko({
        db: t.db,
        settings,
        apiKey: 'test-key-not-real',
        now: () => AT,
        fetch: recordedFetch(all, () => ({ status: 200, body: trendingFrom(all) })),
        allowance: { key: 'tape', cap: settings.capTapeCallsPerDay },
      });
    const write = (name: string, body: unknown) => {
      const file = new URL(`./fixtures/views/${name}.json`, import.meta.url);
      if (process.env.WRITE_VIEW_FIXTURES === '1') {
        mkdirSync(new URL('./fixtures/views/', import.meta.url), { recursive: true });
        writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
      }
      expect(JSON.parse(readFileSync(file, 'utf8')), name).toEqual(body);
    };

    await runTape({ db: t.db, settings, cg, now: () => AT, budgetMs: 0 });
    write('tape-running', await (await route(get('/api/tape/latest'), deps())).json());

    await runTape({ db: t.db, settings, cg, now: () => new Date('2026-12-08T03:10:00Z') });
    const done = await (await route(get('/api/tape/latest'), deps())).json();
    expect(done.state).toBe('done');
    write('tape-done', done);
  });

  it('refuses a date that isn’t a real day, or is after today, and says when there is no tape', async () => {
    for (const day of ['2026-12-09', '2026-02-30', '20261208', 'yesterday', '2026-12-8']) {
      const response = await route(get(`/api/tape/${day}`), deps());
      expect(response.status, day).toBe(400);
      expect(await response.json()).toEqual({ error: 'bad_date', message: TAPE_MESSAGES.bad_date });
    }
    const none = await route(get('/api/tape/2026-12-01'), deps());
    expect(none.status).toBe(404);
    expect(await none.json()).toEqual({ error: 'no_tape', message: TAPE_MESSAGES.no_tape });
    expect((await route(get('/api/tape/latest'), deps())).status).toBe(404);
    expect((await route(get('/api/tape/latest'), deps({ db: false }))).status).toBe(503);
    expect((await route(new Request('https://cleantape.test/api/tape/latest', { method: 'POST' }), deps())).status).toBe(405);
  });
});
