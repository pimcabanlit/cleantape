// Share cards and share links: the card drawn from stored answers only (never a CoinGecko call), its
// words the page's own, a stranger's long or hostile name cut and drawn as text, the share page's Open
// Graph tags escaped and pointing at a versioned card, each refusal, and the CDN cache headers.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { CheckView } from '../shared/check';
import type { TapeView } from '../shared/tape';
import { postText, SHARE_FOOT, tapeSharePath, tokenSharePath, xPostUrl } from '../shared/share';
import { CARD_HEIGHT, CARD_NAME_CHARS, CARD_WIDTH, renderCard, tapeCard, tokenCard } from '../server/card';
import { createCoingecko } from '../server/coingecko';
import { route, type Deps } from '../server/router';
import { CARD_CACHE, escapeHtml, SHARE_MESSAGES } from '../server/routes/share';
import { TAPE_MESSAGES } from '../server/routes/tape';
import { DEFAULTS } from '../server/settings';
import { runTape } from '../server/tape';
import { checkFindingText } from '../src/check/words';
import { findingText, tapeFinding } from '../src/tape/words';
import { emptyTables, testDb } from './db';
import { readRecording, recordedFetch, recordedModule, trendingFrom } from './recorded';

const view = (name: string) => JSON.parse(readFileSync(`test/fixtures/views/${name}.json`, 'utf8'));
const TAPE: TapeView = view('tape-done');
const JUP = readRecording('JUP-JUPy');
const QRL = readRecording('QRL-7zob');
const AT = new Date('2026-12-08T03:10:00Z');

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

/** Deps whose CoinGecko module can't be made: a share route that tried would fail the test. */
function noCalls(now = AT): Deps {
  return {
    db: () => t.db,
    settings: () => DEFAULTS,
    cg: () => {
      throw new Error('a share route asked for CoinGecko');
    },
    now: () => now,
  };
}

const get = (path: string, method = 'GET') => new Request(`https://cleantape.test${path}`, { method });

/** Stores both answers for `folder` through the check route, as a visitor's check would. */
async function check(folder: string) {
  const rec = readRecording(folder);
  const at = new Date(rec.recordedAt);
  const d: Deps = { db: () => t.db, settings: () => DEFAULTS, cg: (db, s) => recordedModule(folder, db, () => at, s), now: () => at };
  const answers: CheckView[] = [];
  for (const answer of ['activity', 'exit']) {
    const r = await route(new Request(`https://cleantape.test/api/check/${rec.mint}/${answer}`), d);
    expect(r.status).toBe(200);
    answers.push(await r.json());
  }
  return answers as [CheckView, CheckView];
}

/** The width and height in a PNG's IHDR. */
function pngSize(bytes: Uint8Array) {
  expect([...bytes.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const dv = new DataView(bytes.buffer, bytes.byteOffset);
  return { width: dv.getUint32(16), height: dv.getUint32(20) };
}

describe('the card', () => {
  it("says a check's finding in the page's own words, with both pills and their confidence", () => {
    const a = view('JUP-live-JUPy-activity');
    const e = view('JUP-live-JUPy-exit');
    const card = tokenCard(a, e, a.mint);
    expect(card.title.map((r) => r.text).join('')).toBe(checkFindingText(a, e, a.mint));
    expect(card.title.find((r) => r.answer === 'spread')?.text).toMatch(/^spread across [\d,]+ traders$/);
    expect(card.pills).toEqual([
      { question: 'Who is trading it', items: [{ words: 'Spread across many traders', answer: 'spread' }], note: 'High confidence' },
      { question: 'Could the big holders get out', items: [{ words: 'Tight', answer: 'mixed' }], note: 'Low confidence' },
    ]);
    expect(card.kicker).toBe('Token check · Wed, Dec 9, 12:17 PM UTC');
  });

  it("says the tape's two-sided finding, with each label's count as its own pill", () => {
    const card = tapeCard(TAPE);
    expect(card.title.map((r) => r.text).join('')).toBe(findingText(tapeFinding(TAPE)));
    expect(card.pills[0]!.items).toEqual([
      { words: '4 mixed', answer: 'mixed' },
      { words: '2 spread across many traders', answer: 'spread' },
    ]);
    expect(card.pills[1]!.items).toEqual([
      { words: '4 thin', answer: 'few' },
      { words: '4 tight', answer: 'mixed' },
      { words: '2 deep', answer: 'spread' },
    ]);
    expect(card.kicker).toBe('Trending Solana tokens · Tue, Dec 8, 2026 · checked at 11:10 AM Manila time');
  });

  it("cuts a stranger's long name and keeps markup as text", async () => {
    const a = view('QAURA-DCgF-activity');
    const hostile = '<img src=x onerror=alert(1)> FREE MONEY CLAIM NOW';
    const card = tokenCard({ ...a, token: { name: null, symbol: hostile } }, undefined, a.mint);
    expect(card.title[0]!.text).toBe(`${hostile.slice(0, CARD_NAME_CHARS - 1)}…: `);
    expect(pngSize(await renderCard(card))).toEqual({ width: CARD_WIDTH, height: CARD_HEIGHT });

    const named = { ...TAPE, rows: TAPE.rows.map((r) => (r.token.symbol === 'FEPE' ? { ...r, token: { name: null, symbol: hostile } } : r)) };
    const oneThin = { ...named, rows: named.rows.map((r) => (r.exit?.label === 'thin' && r.token.symbol !== hostile ? { ...r, exit: { ...r.exit, label: 'tight' as const } } : r)) };
    expect(tapeCard(oneThin).title.map((r) => r.text).join('')).toContain(`${hostile.slice(0, CARD_NAME_CHARS - 1)}… has a thin exit`);
  });

  it('draws a 1200 × 630 PNG for a check and for a tape', async () => {
    expect(pngSize(await renderCard(tokenCard(view('QRL-7zob-activity'), view('QRL-7zob-exit'), QRL.mint)))).toEqual({ width: 1200, height: 630 });
    expect(pngSize(await renderCard(tapeCard(TAPE)))).toEqual({ width: 1200, height: 630 });
  }, 20_000);
});

describe('the share text', () => {
  it('ends with the attribution and the disclaimer, and opens X without posting', () => {
    expect(postText('JUP: its trading is spread across 1,288 traders a day.')).toBe(`JUP: its trading is spread across 1,288 traders a day. ${SHARE_FOOT}`);
    expect(postText('Could its pools absorb them?')).toBe(`Could its pools absorb them? ${SHARE_FOOT}`);
    const u = new URL(xPostUrl(postText('A & B'), 'https://cleantape.vercel.app/s/token/x'));
    expect(u.origin + u.pathname).toBe('https://x.com/intent/post');
    expect(u.searchParams.get('text')).toBe(`A & B. ${SHARE_FOOT}`);
    expect(u.searchParams.get('url')).toBe('https://cleantape.vercel.app/s/token/x');
    expect(tokenSharePath(JUP.mint)).toBe(`/s/token/${JUP.mint}`);
    expect(tapeSharePath('2026-12-08')).toBe('/s/tape/2026-12-08');
  });
});

describe('GET /api/card/token/:mint and /s/token/:mint', () => {
  it('draws the stored check without a call, cached at the CDN, only at its versioned URL', async () => {
    const [a, e] = await check('JUP-JUPy');
    const v = Date.parse([a.madeAt, e.madeAt].sort().at(-1)!);
    for (const query of ['', '?v=1', `?v=${v}&x=1`]) {
      const moved = await route(get(`/api/card/token/${JUP.mint}${query}`), noCalls());
      expect(moved.status, query).toBe(307);
      expect(moved.headers.get('location')).toBe(`/api/card/token/${JUP.mint}?v=${v}`);
    }
    const r = await route(get(`/api/card/token/${JUP.mint}?v=${v}`), noCalls());
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/png');
    expect(r.headers.get('cache-control')).toBe(CARD_CACHE.current);
    expect(pngSize(new Uint8Array(await r.arrayBuffer()))).toEqual({ width: 1200, height: 630 });
  }, 20_000);

  it('gives a share page with the Open Graph tags, a versioned card and a redirect to the check', async () => {
    const [a, e] = await check('JUP-JUPy');
    const r = await route(get(`/s/token/${JUP.mint}`), noCalls());
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(r.headers.get('cache-control')).toBe(CARD_CACHE.page);
    const html = await r.text();
    const title = escapeHtml(checkFindingText(a, e, JUP.mint));
    expect(html).toContain(`<meta property="og:title" content="${title}">`);
    const v = Date.parse([a.madeAt, e.madeAt].sort().at(-1)!);
    expect(html).toContain(`<meta property="og:image" content="https://cleantape.test/api/card/token/${JUP.mint}?v=${v}">`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain(`<meta http-equiv="refresh" content="0; url=/token/${JUP.mint}">`);
    expect(html).toContain(escapeHtml(SHARE_FOOT));
    expect(html).toContain('could its pools absorb the big holders leaving? Data by CoinGecko API.');
    expect(html).not.toMatch(/<script/i);
  });

  it("escapes a stranger's name in every tag", async () => {
    await check('JUP-JUPy');
    await t.client.query(`update checks set token_symbol = $1 where mint = $2`, ['"><script>alert(1)</script>', JUP.mint]);
    const html = await (await route(get(`/s/token/${JUP.mint}`), noCalls())).text();
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#34;&#62;&#60;script&#62;alert(1)&#60;/script&#62;');
  });

  it('still sends a visitor on when the token was never checked, with no card', async () => {
    const r = await route(get(`/s/token/${QRL.mint}`), noCalls());
    expect(r.status).toBe(200);
    // Kept only briefly, so a check made just after the first visit gets its card.
    expect(r.headers.get('cache-control')).toBe(CARD_CACHE.empty);
    const html = await r.text();
    expect(html).not.toContain('og:image');
    expect(html).toContain(`url=/token/${QRL.mint}`);
    const card = await route(get(`/api/card/token/${QRL.mint}`), noCalls());
    expect(card.status).toBe(404);
    expect(await card.json()).toEqual({ error: 'not_checked', message: SHARE_MESSAGES.not_checked });
  });

  it('refuses a bad mint and anything but GET', async () => {
    for (const path of ['/api/card/token/not-a-mint', '/s/token/0OIl']) {
      const r = await route(get(path), noCalls());
      expect(r.status, path).toBe(400);
      expect(await r.json()).toEqual({ error: 'bad_mint', message: SHARE_MESSAGES.bad_mint });
    }
    expect((await route(get(`/api/card/token/${JUP.mint}`, 'POST'), noCalls())).status).toBe(405);
    expect((await route(get(`/s/tape/2026-12-08`, 'DELETE'), noCalls())).status).toBe(405);
  });
});

describe('GET /api/card/tape/:day and /s/tape/:day', () => {
  const FOLDERS = ['QAURA-DCgF', 'QI-9xtn', 'ZEREBRO-8x5V', 'ACT-GJAF', 'JUP-JUPy', 'BONK-DezX', 'SOL-So11'];
  async function makeTape(now: Date) {
    await runTape({
      db: t.db,
      settings: DEFAULTS,
      now: () => now,
      cg: () =>
        createCoingecko({
          db: t.db,
          settings: DEFAULTS,
          apiKey: 'test-key-not-real',
          now: () => now,
          fetch: recordedFetch(FOLDERS, () => ({ status: 200, body: trendingFrom(FOLDERS) })),
          allowance: { key: 'tape', cap: DEFAULTS.capTapeCallsPerDay },
        }),
    });
  }

  it("draws the day's tape, a day's cache once the day is over, and a share page with its finding", async () => {
    await makeTape(AT);
    const moved = await route(get('/api/card/tape/2026-12-08'), noCalls(AT));
    expect(moved.status).toBe(307);
    const card = moved.headers.get('location')!;
    expect(card).toMatch(/^\/api\/card\/tape\/2026-12-08\?v=\d+$/);
    const today = await route(get(card), noCalls(AT));
    expect(today.status).toBe(200);
    expect(today.headers.get('cache-control')).toBe(CARD_CACHE.current);
    const later = await route(get(card), noCalls(new Date('2026-12-09T05:00:00Z')));
    expect(later.headers.get('cache-control')).toBe(CARD_CACHE.past);
    expect(pngSize(new Uint8Array(await later.arrayBuffer()))).toEqual({ width: 1200, height: 630 });

    const tape: TapeView = await (await route(get('/api/tape/2026-12-08'), noCalls(AT))).json();
    const html = await (await route(get('/s/tape/2026-12-08'), noCalls(AT))).text();
    expect(html).toContain(`<meta property="og:title" content="${escapeHtml(findingText(tapeFinding(tape)))}">`);
    expect(html).toContain(`content="https://cleantape.test/api/card/tape/2026-12-08?v=${Date.parse(tape.finishedAt!)}"`);
    expect(html).toContain('url=/tape/2026-12-08');
  }, 30_000);

  it('refuses a bad or future day and says when there is no tape', async () => {
    for (const day of ['2026-02-30', 'latest', '2026-12-09']) {
      const r = await route(get(`/api/card/tape/${day}`), noCalls(AT));
      expect(r.status, day).toBe(400);
      expect(await r.json()).toEqual({ error: 'bad_date', message: TAPE_MESSAGES.bad_date });
    }
    const none = await route(get('/api/card/tape/2026-12-07'), noCalls(AT));
    expect(none.status).toBe(404);
    const page = await (await route(get('/s/tape/2026-12-07'), noCalls(AT))).text();
    expect(page).not.toContain('og:image');
    expect(page).toContain('url=/tape/2026-12-07');
  });
});
