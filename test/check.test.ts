// GET /api/check/:mint/:answer: both answers for every validation recording through the route, the
// stored answer served without a call, the visitor cookie, each cap and pause refusing with its words
// (and the stored answer when there is one), a token that isn't found, CoinGecko unreachable, and the
// time limit leaving a partial answer that is never served as fresh.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckView } from '../shared/check';
import { REFUSAL_MESSAGE } from '../server/caps';
import type { CgResult, CoingeckoModule } from '../server/coingecko';
import { activityAnswer } from '../server/checks/activity';
import { exitAnswer } from '../server/checks/exit';
import { ENDPOINTS } from '../server/limits';
import { gatherActivity, gatherExit, withDeadline } from '../server/checks/gather';
import { route, type Deps } from '../server/router';
import { MESSAGES, visitorCookie, visitorOf } from '../server/routes/check';
import { cleanText, stateOf, tokenOf } from '../server/store';
import { DEFAULTS, type Settings } from '../server/settings';
import { METHODOLOGY_VERSION } from '../server/thresholds';
import { emptyTables, testDb } from './db';
import { readRecording, recordedModule, recordingFolders } from './recorded';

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

const VISITOR = '6f1c2b9e-3d4a-4f5b-8c6d-7e8f9a0b1c2d';
const JUP = readRecording('JUP-JUPy');
const at = new Date(JUP.recordedAt);

function request(mint: string, answer: string, opts: { cookie?: string | null; method?: string } = {}) {
  const headers: Record<string, string> = {};
  const cookie = opts.cookie === undefined ? `ct_visitor=${VISITOR}` : opts.cookie;
  if (cookie) headers.cookie = cookie;
  return new Request(`https://cleantape.test/api/check/${mint}/${answer}`, { method: opts.method ?? 'GET', headers });
}

/** Deps serving `folder`'s recording, counting how often a module is made (a stored answer makes none). */
function deps(folder = 'JUP-JUPy', settings: Partial<Settings> = {}, now = at, wrap?: (cg: CoingeckoModule) => CoingeckoModule) {
  const made = { count: 0 };
  const d: Deps = {
    db: () => t.db,
    settings: () => ({ ...DEFAULTS, ...settings }),
    cg: (db, s) => {
      made.count += 1;
      const cg = recordedModule(folder, db, () => now, s);
      return wrap ? wrap(cg) : cg;
    },
    now: () => now,
  };
  return { d, made };
}

async function counter(key: string): Promise<number> {
  const r = await t.client.query<{ count: number }>(`select count from usage_counters where key = $1`, [key]);
  return r.rows[0]?.count ?? 0;
}

/** A module whose every function answers `status` with no data. */
const failing = (status: CgResult<unknown>['status']): CoingeckoModule =>
  Object.fromEntries(
    ENDPOINTS.map((name) => [name, async () => ({ status, data: null, fetchedAt: null, freshness: null, cacheKey: 'x' })]),
  ) as unknown as CoingeckoModule;

describe('every validation recording through the route', () => {
  for (const folder of recordingFolders()) {
    it(`${folder}: both answers as the checks compute them, stored`, async () => {
      const rec = readRecording(folder);
      const now = new Date(rec.recordedAt);
      const a = activityAnswer(await gatherActivity(recordedModule(folder, t.db, () => now), rec.mint, now));
      const e = exitAnswer(await gatherExit(recordedModule(folder, t.db, () => now), rec.mint, now));
      await emptyTables(t.client);

      const { d } = deps(folder, {}, now);
      for (const [answer, expected] of [
        ['activity', a],
        ['exit', e],
      ] as const) {
        const response = await route(request(rec.mint, answer), d);
        expect(response.status, answer).toBe(200);
        const body = (await response.json()) as CheckView;
        expect(body).toMatchObject({
          answer,
          mint: rec.mint,
          label: expected.label,
          confidence: expected.confidence,
          methodologyVersion: METHODOLOGY_VERSION,
          current: true,
          fresh: true,
        });
        expect(body.gaps).toEqual(expected.gaps);
        expect(body.lines).toEqual(expected.lines);
        expect(body.evidence).toEqual(expected.evidence);
        expect(body.madeAt).toBe(now.toISOString());
        expect(JSON.stringify(body.coverage), 'no cache key leaves the server').not.toMatch(/cacheKey|[0-9a-f]{64}/);
        expect(Object.keys(body.coverage).sort()).toEqual(Object.keys(expected.coverage).sort());
        expect(body.pool).toBe(expected.answer === 'activity' ? expected.mainPool : expected.exitPool);
        // The page's tests and screenshots read these views; WRITE_VIEW_FIXTURES=1 writes them again.
        const file = new URL(`./fixtures/views/${folder}-${answer}.json`, import.meta.url);
        if (process.env.WRITE_VIEW_FIXTURES === '1') {
          mkdirSync(new URL('./fixtures/views/', import.meta.url), { recursive: true });
          writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
        }
        expect(JSON.parse(readFileSync(file, 'utf8')), `${answer} view fixture`).toEqual(body);
      }
      const stored = await t.client.query(`select answer from checks where mint = $1 order by answer`, [rec.mint]);
      expect(stored.rows.map((r) => (r as { answer: string }).answer)).toEqual(['activity', 'exit']);
    });
  }

  it("names the token from CoinGecko's own entry", async () => {
    const body = (await (await route(request(JUP.mint, 'exit'), deps().d)).json()) as CheckView;
    expect(body.token).toEqual({ name: 'Jupiter', symbol: 'JUP' });
    expect(body.context).toHaveProperty('depth');
  });
});

describe('a stored answer', () => {
  it('is served within CHECK_FRESH_MINUTES with no call and no claim', async () => {
    await route(request(JUP.mint, 'activity'), deps().d);
    expect(await counter(`check:visitor:${VISITOR}`)).toBe(1);
    const later = deps('JUP-JUPy', {}, new Date(at.getTime() + 14 * 60_000));
    const response = await route(request(JUP.mint, 'activity'), later.d);
    expect(response.status).toBe(200);
    expect(later.made.count).toBe(0);
    expect(await counter(`check:visitor:${VISITOR}`)).toBe(1);
    expect(((await response.json()) as CheckView).madeAt).toBe(at.toISOString());
  });

  it('is checked again once it is older, or made under another methodology version', async () => {
    await route(request(JUP.mint, 'activity'), deps().d);
    const later = deps('JUP-JUPy', {}, new Date(at.getTime() + 16 * 60_000));
    await route(request(JUP.mint, 'activity'), later.d);
    expect(later.made.count).toBe(1);

    await t.client.query(`update checks set methodology_version = 'old'`);
    const again = deps('JUP-JUPy', {}, new Date(at.getTime() + 17 * 60_000));
    await route(request(JUP.mint, 'activity'), again.d);
    expect(again.made.count).toBe(1);
  });
});

describe('the visitor cookie', () => {
  it('is set when absent or not a UUID, and kept when valid', async () => {
    for (const cookie of [null, 'ct_visitor=nope', 'other=1']) {
      const response = await route(request(JUP.mint, 'exit', { cookie }), deps().d);
      const set = response.headers.get('set-cookie') ?? '';
      expect(set, String(cookie)).toMatch(/^ct_visitor=[0-9a-f-]{36}; Expires=.+; Path=\/api; HttpOnly; Secure; SameSite=Lax$/);
    }
    const kept = await route(request(JUP.mint, 'exit'), deps().d);
    expect(kept.headers.get('set-cookie')).toBeNull();
  });

  it('expires at the end of the UTC day', () => {
    expect(visitorCookie(VISITOR, new Date('2026-12-09T23:59:00Z'))).toContain('Expires=Thu, 10 Dec 2026 00:00:00 GMT');
    expect(visitorOf(new Request('https://x', { headers: { cookie: `a=b; ct_visitor=${VISITOR}` } }))).toEqual({ id: VISITOR, isNew: false });
  });
});

describe('the input rules', () => {
  it('refuses a bad mint before any call or query', async () => {
    const { d, made } = deps();
    for (const mint of ['short', 'O0Il'.repeat(10), `${JUP.mint}%00`, 'x'.repeat(45)]) {
      const response = await route(request(mint, 'activity'), d);
      expect(response.status, mint).toBe(400);
      expect(await response.json()).toEqual({ error: 'bad_mint', message: MESSAGES.bad_mint });
    }
    expect(made.count).toBe(0);
    expect(await counter(`check:visitor:${VISITOR}`)).toBe(0);
  });

  it('knows only the two answers and GET', async () => {
    expect((await route(request(JUP.mint, 'price'), deps().d)).status).toBe(404);
    expect((await route(request(JUP.mint, 'exit', { method: 'POST' }), deps().d)).status).toBe(405);
  });

  it('says so when there is no database', async () => {
    const response = await route(request(JUP.mint, 'exit'), { db: () => undefined });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'unavailable', message: MESSAGES.unavailable });
  });
});

describe('the caps and pauses', () => {
  it('give a visitor twice the cap in answers, then refuse with the words', async () => {
    const { d } = deps('JUP-JUPy', { capChecksPerVisitorPerDay: 1 });
    expect((await route(request(JUP.mint, 'activity'), d)).status).toBe(200);
    expect((await route(request(JUP.mint, 'exit'), d)).status).toBe(200);
    const other = readRecording('BONK-DezX').mint;
    const refused = await route(request(other, 'activity'), d);
    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual({ error: 'visitor_checks', message: REFUSAL_MESSAGE.visitor_checks });
  });

  it('return the latest stored answer with the refusal when there is one', async () => {
    await route(request(JUP.mint, 'activity'), deps().d);
    const { d, made } = deps('JUP-JUPy', { capChecksPerVisitorPerDay: 0 }, new Date(at.getTime() + 60 * 60_000));
    const response = await route(request(JUP.mint, 'activity'), d);
    expect(response.status).toBe(200);
    const body = (await response.json()) as CheckView;
    expect(body).toMatchObject({ fresh: false, notice: { code: 'visitor_checks', message: REFUSAL_MESSAGE.visitor_checks } });
    expect(body.madeAt).toBe(at.toISOString());
    expect(made.count).toBe(0);
  });

  it('refuse at the site-wide cap and give the visitor theirs back', async () => {
    const { d } = deps('JUP-JUPy', { capChecksPerDay: 0 });
    const response = await route(request(JUP.mint, 'activity'), d);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'site_checks', message: REFUSAL_MESSAGE.site_checks });
    expect(await counter(`check:visitor:${VISITOR}`)).toBe(0);
  });

  it('pause with CHECKS_ON=false and KEY_ENDED=true, naming the stored date', async () => {
    const off = await route(request(JUP.mint, 'exit'), deps('JUP-JUPy', { checksOn: false }).d);
    expect(off.status).toBe(503);
    expect(await off.json()).toEqual({ error: 'checks_off', message: REFUSAL_MESSAGE.checks_off });

    const ended = await route(request(JUP.mint, 'exit'), deps('JUP-JUPy', { keyEnded: true }).d);
    expect(await ended.json()).toEqual({ error: 'key_ended', message: 'Live checks ended with the hackathon on Dec 31.' });

    await route(request(JUP.mint, 'exit'), deps().d);
    const later = new Date(at.getTime() + 30 * 86_400_000);
    const stored = (await (await route(request(JUP.mint, 'exit'), deps('JUP-JUPy', { keyEnded: true }, later).d)).json()) as CheckView;
    expect(stored.notice?.message).toBe(
      `Live checks ended with the hackathon on Dec 31. This is the last check, made on ${at.toISOString().slice(0, 10)}.`,
    );
  });

  it('pass on a refusal from the module and give the claim back', async () => {
    const { d } = deps('JUP-JUPy', { callsPerMinuteMax: 0 });
    const response = await route(request(JUP.mint, 'activity'), d);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'per_minute', message: REFUSAL_MESSAGE.per_minute });
    expect(await counter(`check:visitor:${VISITOR}`)).toBe(0);
    expect(await counter('check:all')).toBe(0);
  });
});

describe('when CoinGecko has no answer', () => {
  const only = (cg: CoingeckoModule): Deps => ({ db: () => t.db, settings: () => DEFAULTS, cg: () => cg, now: () => at });

  it('says a token that is not found, stores nothing and gives the claim back', async () => {
    const response = await route(request(JUP.mint, 'activity'), only(failing('not_found')));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found', message: MESSAGES.not_found });
    expect(await counter(`check:visitor:${VISITOR}`)).toBe(0);
    expect((await t.client.query('select 1 from checks')).rows).toHaveLength(0);
  });

  it('says CoinGecko is unreachable, and gives the claim back', async () => {
    const response = await route(request(JUP.mint, 'exit'), only(failing('error')));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'unreachable', message: MESSAGES.unreachable });
    expect(await counter('check:all')).toBe(0);
  });
});

describe('the time limit', () => {
  it('answers with what came back, names what did not, and is not served as fresh', async () => {
    const hang = (cg: CoingeckoModule): CoingeckoModule => ({ ...cg, trades: () => new Promise(() => {}) });
    const slow = deps('JUP-JUPy', {}, at, hang);
    const response = await route(request(JUP.mint, 'activity'), { ...slow.d, cg: (db, s) => withDeadline(slow.d.cg!(db, s), Date.now() + 300) });
    expect(response.status).toBe(200);
    const body = (await response.json()) as CheckView;
    expect(body.state).toBe('partial');
    expect(body.confidence).not.toBe('high');
    expect(body.gaps.map((g) => g.note)).toContain("the trade sample wasn't back within the time a check may take");

    const again = deps('JUP-JUPy', {}, new Date(at.getTime() + 60_000));
    await route(request(JUP.mint, 'activity'), again.d);
    expect(again.made.count).toBe(1);
  });

  it('answers a call already past the limit at once', async () => {
    const cg = withDeadline(failing('ok'), Date.now() - 1);
    expect(await cg.tokenInfo(JUP.mint)).toMatchObject({ status: 'error', timedOut: true });
  });
});

describe('untrusted text', () => {
  it('drops control and direction characters and cuts to the limit', () => {
    expect(cleanText('Jup\u0000iter‮', 64)).toBe('Jupiter');
    expect(cleanText('x'.repeat(100), 64)).toHaveLength(64);
    expect(cleanText('   ', 16)).toBeNull();
    expect(cleanText(42, 16)).toBeNull();
  });

  it('falls back to token info, and a missing input makes the answer partial', () => {
    const none = { status: 'error', data: null, fetchedAt: null, freshness: null, cacheKey: '' } as const;
    const info = { ...none, status: 'ok', data: { attributes: { name: 'A\nB', symbol: 'AB' } } } as never;
    expect(tokenOf(JUP.mint, none as never, info)).toEqual({ name: 'AB', symbol: 'AB' });
    expect(stateOf({ a: { status: 'ok', freshness: 'live', fetchedAt: null, cacheKey: 'k' } })).toBe('complete');
    expect(stateOf({ a: { status: 'not_tracked', freshness: 'live', fetchedAt: null, cacheKey: 'k' } })).toBe('complete');
    expect(stateOf({ a: { status: 'ok', freshness: 'stale', fetchedAt: null, cacheKey: 'k' } })).toBe('partial');
    expect(stateOf({ a: { status: 'missing', freshness: 'live', fetchedAt: null, cacheKey: 'k' } })).toBe('partial');
  });
});
