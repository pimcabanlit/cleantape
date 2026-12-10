// @vitest-environment jsdom
// The tape page against the route's own tapes made from the validation recordings (test/fixtures/views/
// tape-*.json, written by test/tape.test.ts): the finding as the title, the bubbles and their text, each
// row with its pills, lines and figure linked to its check, past tapes, an untrusted symbol shown as text,
// and each state (running, loading, no tape yet, no tape that day, a bad date, a failure). Plus the
// packing of the circles and the page's words.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TapeAnswer, TapeRow, TapeView } from '../shared/tape';
import { routes } from '../src/App';
import { bounds, pack } from '../src/tape/pack';
import { dayWords, findingText, utcTime, rowLine, rowPill, tapeFinding, thinNote, totalVolume } from '../src/tape/words';
import { theme } from '../src/theme/theme';
import { postText, xPostUrl } from '../shared/share';

const fixture = (name: string): TapeView => JSON.parse(readFileSync(join('test', 'fixtures', 'views', `${name}.json`), 'utf8'));
const DONE = fixture('tape-done');
const RUNNING = fixture('tape-running');

type Reply = { status: number; body: unknown } | 'hang' | 'throw';

function serve(reply: Reply) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    calls.push(input);
    if (reply === 'hang') return new Promise(() => {});
    if (reply === 'throw') throw new TypeError('network');
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': 'application/json' } });
  });
  return calls;
}

function show(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
}

const h1 = async (text: string | RegExp) => waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(text));
const rowsOf = () => within(screen.getByRole('region', { name: 'Ranked by how concentrated the trading is' })).getAllByRole('listitem');

beforeEach(() => {
  // The tape was made on Dec 8; the page reads it on the same day, in the morning UTC.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-08T05:00:00Z'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the tape page', () => {
  it("shows today's tape: the finding as the title, its key phrase in the answer's colour", async () => {
    const calls = serve({ status: 200, body: DONE });
    show('/');
    await h1('Of 10 trending tokens, 2 are traded by many people, and 4 have a thin exit');
    expect(calls).toEqual(['/api/tape/latest']);
    const key = within(screen.getByRole('heading', { level: 1 })).getByText('2 are traded by many people');
    expect(getComputedStyle(key).color).toBe('rgb(97, 254, 195)');
    const exitKey = within(screen.getByRole('heading', { level: 1 })).getByText('4 have a thin exit');
    expect(getComputedStyle(exitKey).color).toBe('rgb(255, 107, 129)');
    expect(screen.getByText(/A thin exit means the holders who bought on the market hold more than twice/)).toBeTruthy();
    expect(screen.getByText(/^Today's tape · Tue, Dec 8, 2026 · checked at 3:10 AM UTC$/)).toBeTruthy();
    expect(screen.getByText(/traded in their trending pools in 24 hours/).textContent).toContain(`$3.44M`);
    expect(document.title).toMatch(/Today's tape/);
  });

  it('offers the tape’s share link and an X post of its finding, but not while it is being checked', async () => {
    serve({ status: 200, body: DONE });
    show('/');
    await h1(/thin exit/);
    const share = screen.getByRole('region', { name: 'Share this tape' });
    const url = `${window.location.origin}/s/tape/${DONE.day}`;
    expect(within(share).getByRole('link', { name: 'Post on X' }).getAttribute('href')).toBe(xPostUrl(postText(findingText(tapeFinding(DONE))), url));
    cleanup();
    serve({ status: 200, body: RUNNING });
    show('/');
    await h1(/./);
    expect(screen.queryByRole('region', { name: 'Share this tape' })).toBeNull();
  });

  it('says so on the page when most exits are thin, and not otherwise', async () => {
    const most = { ...DONE, rows: DONE.rows.map((r, i) => (i < 2 && r.exit ? { ...r, exit: { ...r.exit, label: 'thin' as TapeAnswer['label'] } } : r)) };
    serve({ status: 200, body: most });
    show('/');
    await screen.findByText(/the label alone doesn't tell them apart/);
    cleanup();
    serve({ status: 200, body: DONE });
    show('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/the label alone doesn't tell them apart/)).toBeNull();
  });

  it('lists every token, few wallets first, each linked to its check with both pills, lines and its figure', async () => {
    serve({ status: 200, body: DONE });
    show('/');
    await h1(/trending tokens/);
    const rows = rowsOf();
    expect(rows).toHaveLength(10);
    expect(rows.map((r) => within(r).getAllByRole('link')[0]!.textContent)).toEqual(DONE.rows.map((r) => r.token.symbol));
    for (const [i, row] of DONE.rows.entries()) {
      expect(within(rows[i]!).getByRole('link').getAttribute('href')).toBe(`/token/${row.mint}`);
    }

    const qaura = rows[0]!;
    expect(within(qaura).getByText('Mixed')).toBeTruthy();
    expect(within(qaura).getByText('Low confidence')).toBeTruthy();
    expect(within(qaura).getByText('Tight')).toBeTruthy();
    expect(within(qaura).getByText(/^DCgF…pump · PumpSwap$/)).toBeTruthy();
    expect(within(qaura).getByText('trades in 24 h · $96.10')).toBeTruthy();

    const jup = rows.find((r) => within(r).queryByRole('link', { name: 'JUP' }))!;
    expect(within(jup).getByText('Spread across many traders')).toBeTruthy();
    expect(within(jup).getByText(/^Its trading is spread across [\d,]+ traders a day$/)).toBeTruthy();

    // A drained pool: no pool left to read trades from, so no activity answer, and the removals make the exit thin.
    const fepe = rows.find((r) => within(r).queryByRole('link', { name: 'FEPE' }))!;
    expect(within(fepe).getByText('No answer')).toBeTruthy();
    expect(within(fepe).getByText('Too little data to say who is trading it')).toBeTruthy();
    expect(within(fepe).getByText('Thin')).toBeTruthy();
    expect(within(fepe).getByText('Liquidity was removed from its pool')).toBeTruthy();
  });

  it('draws a circle per token with volume, and says the same in words', async () => {
    serve({ status: 200, body: DONE });
    show('/');
    await h1(/trending tokens/);
    const chart = screen.getByRole('img', { name: /^Circles sized by 24-hour volume/ });
    const label = chart.getAttribute('aria-label')!;
    expect(label).toContain('JUP $1.92M, spread across many traders');
    expect(label).toContain('QAURA $96.10, mixed');
    expect(chart.querySelectorAll('circle')).toHaveLength(6);
    expect(screen.getByText(/4 with no 24-hour volume are not drawn\./)).toBeTruthy();
  });

  it('names a past day by its date and links the other tapes', async () => {
    const calls = serve({ status: 200, body: { ...DONE, days: ['2026-12-08', '2026-12-07'] } });
    vi.setSystemTime(new Date('2026-12-10T05:00:00Z'));
    show('/tape/2026-12-08');
    await h1(/trending tokens/);
    expect(calls).toEqual(['/api/tape/2026-12-08']);
    expect(screen.getByText(/^The tape for Tue, Dec 8, 2026 · checked at/)).toBeTruthy();
    const past = screen.getByRole('navigation', { name: 'Past tapes' });
    expect(within(past).getByRole('link', { name: 'Mon, Dec 7' }).getAttribute('href')).toBe('/tape/2026-12-07');
    expect(within(past).queryByRole('link', { name: 'Tue, Dec 8' })).toBeNull();
  });

  it('says how far a running tape has got', async () => {
    serve({ status: 200, body: RUNNING });
    show('/');
    await h1("Today's trending tokens are being checked");
    expect(screen.getByText('0 of 10 tokens checked so far; the rest are checked within the hour.')).toBeTruthy();
    expect(within(rowsOf()[0]!).getAllByText('Not checked')).toHaveLength(2);
    expect(within(rowsOf()[0]!).getAllByText("The day's check didn't reach it.")).toHaveLength(2);
  });

  it('says a partial tape left some tokens unchecked', async () => {
    serve({ status: 200, body: { ...RUNNING, state: 'partial' } });
    show('/');
    await h1(/none had enough trading data/);
    expect(screen.getByText("0 of 10 tokens were checked; the rest weren't reached in time.")).toBeTruthy();
  });

  it('shows an untrusted symbol and DEX as text', async () => {
    const hostile = '<img src=x onerror=alert(1)>';
    const rows: TapeRow[] = DONE.rows.map((r, i) => (i === 0 ? { ...r, token: { name: hostile, symbol: hostile }, dex: hostile } : r));
    serve({ status: 200, body: { ...DONE, rows } });
    show('/');
    await h1(/trending tokens/);
    expect(document.querySelector('img')).toBeNull();
    expect(within(rowsOf()[0]!).getByRole('link', { name: hostile })).toBeTruthy();
  });

  it('holds the space while the tape loads', async () => {
    serve('hang');
    show('/');
    await h1("Today's trending Solana tokens");
    expect(screen.getByText('Reading the tape…')).toBeTruthy();
  });

  it('explains the tape before the first one is made', async () => {
    serve({ status: 404, body: { error: 'no_tape', message: 'There is no tape for that day.' } });
    show('/');
    await h1("Is the trading on today's trending Solana tokens real?");
    expect(screen.getByText(/The first tape appears after the daily check runs/)).toBeTruthy();
  });

  it('says when a day has no tape, a date is wrong, or the tape can’t be read', async () => {
    serve({ status: 404, body: { error: 'no_tape', message: 'There is no tape for that day.' } });
    show('/tape/2026-12-01');
    await h1('There is no tape for that day');
    expect(screen.getByRole('link', { name: "Open today's tape" }).getAttribute('href')).toBe('/');
    cleanup();

    serve({ status: 400, body: { error: 'bad_date', message: 'A tape date is a UTC day written YYYY-MM-DD, not after today.' } });
    show('/tape/2026-02-30');
    await h1("That isn't a tape date");
    cleanup();

    serve('throw');
    show('/');
    await h1("Couldn't read the tape");
    expect(screen.getByText(/Try again in a moment/)).toBeTruthy();
  });
});

describe('the tape’s words', () => {
  type Label = TapeAnswer['label'];
  const row = (label: Label, i = 0): TapeRow => ({
    ...DONE.rows[i]!,
    activity: DONE.rows[i]!.activity ? { ...DONE.rows[i]!.activity!, label } : null,
  });

  it('names the finding: a few wallets first, then many people, then none', () => {
    const few = { ...DONE, rows: [row('few_wallets', 0), ...DONE.rows.slice(1)] };
    expect(tapeFinding(few)).toMatchObject({ lead: 'Of 10 trending tokens, ', key: 'QAURA is traded mostly by a few wallets', answer: 'few' });
    const twoFew = { ...DONE, rows: [row('few_wallets', 0), row('few_wallets', 1), ...DONE.rows.slice(2)] };
    expect(tapeFinding(twoFew).key).toBe('2 are traded mostly by a few wallets');
    const oneSpread = { ...DONE, rows: DONE.rows.map((r) => (r.token.symbol === 'Bonk' ? { ...r, activity: { ...r.activity!, label: 'mixed' as Label } } : r)) };
    expect(tapeFinding(oneSpread)).toMatchObject({ key: 'only JUP is traded by many people', answer: 'spread' });
    const noSpread = { ...DONE, rows: DONE.rows.map((r) => (r.activity?.label === 'spread' ? { ...r, activity: { ...r.activity!, label: 'mixed' as Label } } : r)) };
    expect(tapeFinding(noSpread)).toMatchObject({ key: 'none is traded by many people', answer: 'mixed' });
    expect(tapeFinding({ ...DONE, entries: 1, rows: [row(null, 6)] })).toMatchObject({ lead: 'Of 1 trending token, ', answer: null });
  });

  it('adds the exit half: how many have a thin exit, one by name, or none', () => {
    const exitRow = (r: TapeRow, label: Label): TapeRow => ({ ...r, exit: r.exit ? { ...r.exit, label } : null });
    expect(tapeFinding(DONE).exit).toEqual({ before: ', and ', key: '4 have a thin exit', answer: 'few' });
    const oneThin = { ...DONE, rows: DONE.rows.map((r) => (r.exit?.label === 'thin' && r.token.symbol !== 'FEPE' ? exitRow(r, 'tight') : r)) };
    expect(tapeFinding(oneThin).exit).toEqual({ before: ', and ', key: 'FEPE has a thin exit', answer: 'few' });
    const none = { ...DONE, rows: DONE.rows.map((r) => (r.exit?.label === 'thin' ? exitRow(r, 'tight') : r)) };
    expect(tapeFinding(none).exit).toEqual({ before: ', and ', key: 'none has a thin exit', answer: 'spread' });
    expect(tapeFinding({ ...DONE, rows: DONE.rows.map((r) => ({ ...r, exit: null })) }).exit).toBeNull();
    expect(tapeFinding({ ...DONE, state: 'running' }).exit).toBeNull();
    expect(findingText(tapeFinding(DONE))).toBe('Of 10 trending tokens, 2 are traded by many people, and 4 have a thin exit');
  });

  it('says the label alone does not tell the tokens apart when most exits are thin', () => {
    const exitRow = (r: TapeRow, label: Label): TapeRow => ({ ...r, exit: r.exit ? { ...r.exit, label } : null });
    expect(thinNote(DONE)).toBeNull(); // 4 of 10
    const half = { ...DONE, rows: DONE.rows.map((r, i) => (i === 0 ? exitRow(r, 'thin') : r)) };
    expect(thinNote(half)).toBeNull(); // 5 of 10 is not most
    const most = { ...DONE, rows: DONE.rows.map((r, i) => (i < 2 ? exitRow(r, 'thin') : r)) };
    expect(thinNote(most)).toBe("Most of the day's tokens have a thin exit, so the label alone doesn't tell them apart: each row's multiple says how thin.");
    expect(thinNote({ ...DONE, rows: DONE.rows.map((r) => ({ ...r, exit: null })) })).toBeNull();
  });

  it('sums the volume, words a skipped row, and writes days and UTC times', () => {
    expect(totalVolume(DONE)).toBeCloseTo(DONE.rows.reduce((a, r) => a + (r.volume24hUsd ?? 0), 0));
    expect(totalVolume({ ...DONE, rows: DONE.rows.map((r) => ({ ...r, volume24hUsd: null })) })).toBeNull();
    const skipped: TapeRow = { ...DONE.rows[0]!, state: 'skipped', activity: null, exit: null };
    expect(rowLine(skipped, 'activity')).toBe('CoinGecko has no Solana token at this address.');
    expect(rowPill(skipped, 'exit')).toEqual({ kind: 'none', words: 'Not found' });
    expect(dayWords('2026-12-08')).toBe('Tue, Dec 8, 2026');
    expect(utcTime('2026-12-08T00:05:00Z')).toBe('12:05 AM UTC');
  });
});

describe('packing the circles', () => {
  it('puts the first at the centre and never lets two overlap', () => {
    const radii = [120, 80, 60, 60, 44, 30, 22, 20, 12, 8, 6, 6];
    const placed = pack(radii, 4);
    expect(placed[0]).toEqual({ x: 0, y: 0, r: 120 });
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i]!;
        const b = placed[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r + 4 - 1e-6);
      }
    }
    expect(pack(radii, 4)).toEqual(placed);
    const [x, y, w, h] = bounds(placed);
    for (const p of placed) {
      expect(p.x - p.r).toBeGreaterThanOrEqual(x - 1e-9);
      expect(p.y + p.r).toBeLessThanOrEqual(y + h + 1e-9);
      expect(p.x + p.r).toBeLessThanOrEqual(x + w + 1e-9);
    }
    // Tight: the circles fill more than half of their box.
    expect(radii.reduce((a, r) => a + Math.PI * r * r, 0) / (w * h)).toBeGreaterThan(0.5);
  });

  it('handles none and one', () => {
    expect(pack([])).toEqual([]);
    expect(bounds([])).toEqual([0, 0, 0, 0]);
    expect(pack([5])).toEqual([{ x: 0, y: 0, r: 5 }]);
  });
});
