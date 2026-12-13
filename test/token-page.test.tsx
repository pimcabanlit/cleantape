// @vitest-environment jsdom
// The token check page against the route's own answers for the validation tokens (test/fixtures/views/,
// written by test/check.test.ts): the finding as the title, both cards with their pills and confidence,
// evidence linked to Solscan only, untrusted names shown as text, and each state (loading, not found,
// a refusal with its stored answer, a failure, and "Check again" only where a second try can help). Plus
// the words and numbers it uses.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExitSignals } from '../server/checks/exit';
import type { CheckView } from '../shared/check';
import { postText, xPostUrl } from '../shared/share';
import { routes } from '../src/App';
import {
  activityFinding,
  checkFindingText,
  evidenceUrl,
  exitFinding,
  lineSentence,
  pct,
  phraseText,
  span,
  times,
  tokenTitle,
  usd,
} from '../src/check/words';
import { theme } from '../src/theme/theme';

const view = (folder: string, answer: 'activity' | 'exit'): CheckView =>
  JSON.parse(readFileSync(join('test', 'fixtures', 'views', `${folder}-${answer}.json`), 'utf8'));

type Reply = { status: number; body: unknown } | 'hang';

function serve(replies: Record<'activity' | 'exit', Reply>) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    calls.push(input);
    const answer = input.endsWith('/exit') ? 'exit' : 'activity';
    const reply = replies[answer];
    if (reply === 'hang') return new Promise(() => {});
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ok = (v: CheckView): Reply => ({ status: 200, body: v });

describe('the token check page', () => {
  it('shows the finding for each token, with one h1 and both cards', async () => {
    for (const folder of ['JUP-JUPy', 'QRL-7zob', 'ZEREBRO-8x5V', 'QI-9xtn', 'SOL-So11']) {
      const a = view(folder, 'activity');
      const e = view(folder, 'exit');
      const calls = serve({ activity: ok(a), exit: ok(e) });
      show(`/token/${a.mint}`);
      await screen.findByRole('heading', { level: 2, name: 'Who is trading it' });
      await screen.findByRole('heading', { level: 2, name: 'Could the big holders get out' });
      const h1 = screen.getByRole('heading', { level: 1 });
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(h1.textContent, folder).toContain(activityFinding(a).key);
      expect(h1.textContent, folder).toContain(exitFinding(e).key);
      expect(h1.textContent, folder).toBe(checkFindingText(a, e, a.mint));
      expect(calls.sort()).toEqual([`/api/check/${a.mint}/activity`, `/api/check/${a.mint}/exit`]);
      // One market buyer is "the one top holder ... owns", several are "the N top holders ... own".
      const buyers = (e.signals as ExitSignals).E2.value?.count ?? 0;
      if (folder === 'JUP-JUPy' || folder === 'ZEREBRO-8x5V') {
        const said = buyers === 1 ? /The one top holder who bought on the market owns \$/ : new RegExp(`The ${buyers} top holders who bought on the market own \\$`);
        expect(document.body.textContent, folder).toMatch(said);
      }
      cleanup();
    }
  });

  it('offers the share link and an X post of the finding once both answers are in', async () => {
    const a = view('JUP-live-JUPy', 'activity');
    const e = view('JUP-live-JUPy', 'exit');
    serve({ activity: ok(a), exit: ok(e) });
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    show(`/token/${a.mint}`);
    const share = await screen.findByRole('region', { name: 'Share this check' });
    const url = `${window.location.origin}/s/token/${a.mint}`;
    const x = within(share).getByRole('link', { name: 'Post on X' });
    expect(x.getAttribute('href')).toBe(xPostUrl(postText(checkFindingText(a, e, a.mint)), url));
    expect(x.getAttribute('rel')).toBe('noopener noreferrer');
    fireEvent.click(within(share).getByRole('button', { name: 'Copy share link' }));
    await within(share).findByRole('button', { name: 'Link copied' });
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it('shows the link to copy by hand when the clipboard refuses, and no share bar before both answers', async () => {
    const a = view('JUP-JUPy', 'activity');
    const e = view('JUP-JUPy', 'exit');
    serve({ activity: ok(a), exit: 'hang' });
    show(`/token/${a.mint}`);
    await screen.findByRole('heading', { level: 2, name: 'Who is trading it' });
    expect(screen.queryByRole('region', { name: 'Share this check' })).toBeNull();
    cleanup();
    serve({ activity: ok(a), exit: ok(e) });
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: async () => Promise.reject(new Error('denied')) } });
    show(`/token/${a.mint}`);
    const share = await screen.findByRole('region', { name: 'Share this check' });
    fireEvent.click(within(share).getByRole('button', { name: 'Copy share link' }));
    await within(share).findByText(`Couldn't copy. The link: ${window.location.origin}/s/token/${a.mint}`);
  });

  it('links every evidence item to Solscan and nothing else', async () => {
    const a = view('ZEREBRO-8x5V', 'activity');
    const e = view('ZEREBRO-8x5V', 'exit');
    serve({ activity: ok(a), exit: ok(e) });
    show(`/token/${a.mint}`);
    const drawer = await screen.findByText('Evidence and how this is computed');
    const details = drawer.closest('details')!;
    const links = within(details).getAllByRole('link').filter((l) => l.getAttribute('href')!.startsWith('http'));
    expect(links.length).toBe(a.evidence.length + e.evidence.length);
    for (const link of links) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/solscan\.io\/(tx|account)\/[1-9A-HJ-NP-Za-km-z]{32,90}$/);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('says low confidence and names each gap', async () => {
    const a = view('BONK-DezX', 'activity');
    const e = view('BONK-DezX', 'exit');
    serve({ activity: ok(a), exit: ok(e) });
    show(`/token/${a.mint}`);
    await screen.findByRole('heading', { level: 2, name: 'Who is trading it' });
    expect(screen.getAllByText('Low confidence').length).toBeGreaterThanOrEqual(1);
    for (const gap of [...a.gaps, ...e.gaps]) expect(screen.getAllByText(gap.note).length).toBeGreaterThanOrEqual(1);
  });

  it('holds each card while it loads, and fills in the one that arrives', async () => {
    const e = view('JUP-JUPy', 'exit');
    serve({ activity: 'hang', exit: ok(e) });
    show(`/token/${e.mint}`);
    await screen.findByRole('heading', { level: 2, name: 'Could the big holders get out' });
    expect(screen.getByRole('status').textContent).toBe('Checking the trades…');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(exitFinding(e).key);
  });

  it('says a token is not found, with one h1', async () => {
    const mint = view('JUP-JUPy', 'exit').mint;
    const missing: Reply = { status: 404, body: { error: 'not_found', message: 'CoinGecko has no Solana token at this address.' } };
    serve({ activity: missing, exit: missing });
    show(`/token/${mint}`);
    await screen.findByRole('heading', { level: 1, name: 'CoinGecko has no Solana token at this address' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('shows a refusal in its words, with the stored answer under it', async () => {
    const a = { ...view('JUP-JUPy', 'activity'), fresh: false, notice: { code: 'visitor_checks', message: "You've used today's live checks." } };
    serve({ activity: ok(a), exit: { status: 429, body: { error: 'site_checks', message: "Today's live checks are used up across the site." } } });
    show(`/token/${a.mint}`);
    await screen.findByText(/You've used today's live checks\./);
    await screen.findByText("Today's live checks are used up across the site.");
  });

  it('says a failure plainly when the API is unreachable', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network');
    });
    show(`/token/${view('JUP-JUPy', 'exit').mint}`);
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    expect(screen.getAllByRole('alert')[0]!.textContent).toBe("Couldn't check this token. Try again in a moment.");
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/: couldn't be checked just now$/);
  });

  it('offers "Check again" for a failure a second try can clear, asking again only for that answer', async () => {
    const a = view('JUP-JUPy', 'activity');
    const calls = serve({ activity: ok(a), exit: { status: 503, body: { error: 'unreachable', message: "CoinGecko couldn't be reached. Try again in a minute." } } });
    show(`/token/${a.mint}`);
    const again = await screen.findByRole('button', { name: 'Check again' });
    // The main action in this state, and the only filled button; "Check another token" steps down.
    expect(again.className).toMatch(/MuiButton-contained/);
    expect(screen.getByRole('link', { name: 'Check another token' }).className).toMatch(/MuiButton-outlined/);
    expect(calls.map((c) => c.split('/').pop()).sort()).toEqual(['activity', 'exit']);
    fireEvent.click(again);
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]).toMatch(/\/exit$/);
  });

  it('offers no "Check again" where trying again can\'t help, and "Check another token" outlined', async () => {
    const a = view('JUP-JUPy', 'activity');
    serve({ activity: ok(a), exit: { status: 429, body: { error: 'visitor_checks', message: "You've used today's live checks." } } });
    show(`/token/${a.mint}`);
    await screen.findByText("You've used today's live checks.");
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Check another token' }).className).toMatch(/MuiButton-outlined/);
  });

  it('says it is checking only while an answer is on its way', async () => {
    const mint = view('JUP-JUPy', 'exit').mint;
    serve({ activity: 'hang', exit: { status: 429, body: { error: 'per_minute', message: 'CleanTape is busy. Try again in a minute.' } } });
    show(`/token/${mint}`);
    await screen.findByText('CleanTape is busy. Try again in a minute.');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/: checking who is trading it and whether its holders could get out$/);
  });

  it('shows an untrusted name as text, never as markup', async () => {
    const a = view('JUP-JUPy', 'activity');
    const hostile = { ...a, token: { name: '<img src=x onerror=alert(1)>', symbol: '<b>JUP</b>' } };
    serve({ activity: ok(hostile), exit: 'hang' });
    show(`/token/${a.mint}`);
    const h1 = await screen.findByRole('heading', { level: 1, name: /<b>JUP<\/b>/ });
    expect(h1.querySelector('b')).toBeNull();
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});

describe('the words and numbers', () => {
  it('formats money, shares, multiples and spans', () => {
    expect(usd(96378)).toBe('$96,378');
    expect(usd(2_730_000)).toBe('$2.73M');
    expect(usd(15_040_000)).toBe('$15.0M');
    expect(usd(4.3)).toBe('$4.30');
    expect(usd(0.096)).toBe('$0.10');
    expect(usd(2.3e-8)).toBe('under $0.01');
    expect(pct(0.48)).toBe('48%');
    expect(pct(0.001)).toBe('under 1%');
    expect(pct(0)).toBe('0%');
    expect(times(5.04)).toBe('5.0×');
    expect(times(90.4)).toBe('90×');
    expect(times(0.02)).toBe('under 0.1×');
    expect(span(11)).toBe('11 minutes');
    expect(span(200)).toBe('3 hours 20 minutes');
    expect(span(1440)).toBe('24 hours');
  });

  it('writes a finding for every validation answer, never an accusation', () => {
    const folders = ['ACT-GJAF', 'BONK-DezX', 'FEPE-ECCn', 'JUP-JUPy', 'QAURA-DCgF', 'QI-9xtn', 'QI-lookalike-6S1K', 'QRL-7zob', 'QUANTONK-12YJ', 'SOL-So11', 'ZEREBRO-8x5V'];
    for (const folder of folders) {
      const a = view(folder, 'activity');
      const e = view(folder, 'exit');
      const words = [activityFinding(a), exitFinding(e)].map((p) => `${p.before ?? ''}${p.key}${p.after ?? ''}`).join(' ');
      const lines = [...a.lines.map((l) => lineSentence(l, a)), ...e.lines.map((l) => lineSentence(l, e))].join(' ');
      expect(`${words} ${lines}`, folder).not.toMatch(/scam|rug|fraud|wash trad|insider|manipulat/i);
      expect(words, folder).not.toMatch(/NaN|undefined|null/);
      expect(lines, folder).not.toMatch(/NaN|undefined|null/);
    }
  });

  it('names what made a mixed answer mixed', () => {
    // QI on Dec 8: the busiest 5 wallets made under 1% of the trades, but every trade was under $5.
    expect(phraseText(activityFinding(view('QI-9xtn', 'activity')))).toBe('100% of its trades were under $5');
    // ACT: the busiest wallets' share is above "spread", so it is the finding.
    expect(phraseText(activityFinding(view('ACT-GJAF', 'activity')))).toBe('the busiest 5 wallets made 42% of the trades');
  });

  it('says what each drained pool shows', () => {
    expect(exitFinding(view('QRL-7zob', 'exit')).key).toBe('liquidity was removed from its pool');
    expect(activityFinding(view('QRL-7zob', 'activity')).answer).toBeNull();
  });

  it('names a token by its symbol, its name, or its short mint', () => {
    const a = view('JUP-JUPy', 'activity');
    expect(tokenTitle([a], a.mint)).toBe('JUP');
    expect(tokenTitle([{ ...a, token: { name: 'Jupiter', symbol: null } }], a.mint)).toBe('Jupiter');
    expect(tokenTitle([undefined], a.mint)).toBe(`${a.mint.slice(0, 4)}…${a.mint.slice(-4)}`);
  });

  it('links evidence only when its address or hash is base58', () => {
    expect(evidenceUrl({ kind: 'wallet', address: 'javascript:alert(1)', note: '' })).toBeNull();
    expect(evidenceUrl({ kind: 'trade', tx_hash: '../../x', note: '' })).toBeNull();
    const addr = view('JUP-JUPy', 'exit').mint;
    expect(evidenceUrl({ kind: 'holder', address: addr, note: '' })).toBe(`https://solscan.io/account/${addr}`);
  });
});
