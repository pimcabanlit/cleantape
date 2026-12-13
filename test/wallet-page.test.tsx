// @vitest-environment jsdom
// The wallet check page against the route's own answers for a made-up wallet holding seven validation
// tokens (test/fixtures/views/wallet-*.json, written by test/wallet-check.test.ts): an address refused
// before any request, the address sent in a POST body and never put in the page's address or a link, the
// finding, the two shares, the line saying what was counted, each token with its answers linked to its
// check, a check cut short and checked again, a refusal, the loading state, and the privacy note.
import { ThemeProvider } from '@mui/material/styles';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_WALLET, SAMPLE_WALLET_NOTE, type WalletView } from '../shared/wallet';
import { routes } from '../src/App';
import { theme } from '../src/theme/theme';
import { coverageLine, PRIVACY, walletFinding } from '../src/wallet/words';

const fixture = (name: string): WalletView => JSON.parse(readFileSync(join('test', 'fixtures', 'views', `${name}.json`), 'utf8'));
const DONE = fixture('wallet-done');
const PARTIAL = fixture('wallet-partial');
const WALLET = 'HXtBm8XZbxaTt41uqaKhwUAa6Z1aPyvJdsZVENiWsetg';

type Reply = { status: number; body: unknown } | 'hang';

function serve(...replies: Reply[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const reply = replies[Math.min(calls.length, replies.length) - 1]!;
    if (reply === 'hang') return new Promise(() => {});
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': 'application/json' } });
  });
  return calls;
}

function show() {
  const router = createMemoryRouter(routes, { initialEntries: ['/wallet'] });
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  return router;
}

function paste(address: string) {
  fireEvent.change(screen.getByLabelText('Solana wallet address'), { target: { value: address } });
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the wallet check page', () => {
  it('says read-only before any button, and keeps the privacy note on the page', () => {
    serve({ status: 200, body: DONE });
    show();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('How much of a wallet sits in tokens with concentrated trading or a thin exit?');
    const note = screen.getByText(/^Read-only: CleanTape reads the public address/);
    expect(note.compareDocumentPosition(screen.getByRole('button', { name: 'Check' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText(PRIVACY)).toBeTruthy();
    expect(document.title).toMatch(/Wallet check/);
  });

  it('refuses an address that isn’t one before any request', () => {
    const calls = serve({ status: 200, body: DONE });
    show();
    paste('not a wallet');
    expect(screen.getByRole('status').textContent).toMatch(/isn't a Solana wallet address/);
    paste('');
    expect(screen.getByRole('status').textContent).toBe('Paste a Solana wallet address to check.');
    expect(calls).toHaveLength(0);
  });

  it('sends the address in a POST body, never in the page’s address or a link', async () => {
    const calls = serve({ status: 200, body: DONE });
    const router = show();
    paste(` ${WALLET} `);
    await screen.findByRole('heading', { level: 2, name: walletFinding(DONE) });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('/api/wallet');
    expect(calls[0]!.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({ address: WALLET });
    expect(router.state.location.pathname + router.state.location.search).toBe('/wallet');
    for (const link of screen.getAllByRole('link')) expect(link.getAttribute('href') ?? '').not.toContain(WALLET);
  });

  it('shows the finding, the two shares, what was counted, and each token linked to its check', async () => {
    serve({ status: 200, body: DONE });
    show();
    paste(WALLET);
    await screen.findByRole('heading', { level: 2, name: '5% of this wallet sits in tokens with a thin exit' });
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('5%')).toBeTruthy();
    expect(screen.getByText(/of its value is in tokens traded mostly by a few wallets/)).toBeTruthy();
    expect(screen.getByText(/^The circles fill to each share by area\./).textContent).toContain(coverageLine(DONE));

    const rows = within(screen.getByRole('region', { name: 'The tokens checked, largest first' })).getAllByRole('listitem');
    expect(rows).toHaveLength(DONE.rows.length);
    const fepe = DONE.rows.find((r) => r.token.symbol === 'FEPE')!;
    const fepeRow = rows.find((r) => within(r).queryByRole('link', { name: 'FEPE' }))!;
    expect(within(fepeRow).getByRole('link', { name: 'FEPE' }).getAttribute('href')).toBe(`/token/${fepe.mint}`);
    expect(within(fepeRow).getByText('Thin')).toBeTruthy();
    expect(within(fepeRow).getByText('$80.00')).toBeTruthy();
    const unknown = rows.at(-1)!;
    expect(within(unknown).getAllByText('Not found')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
  });

  it('says why a check stopped short, and offers to check again only when that can help', async () => {
    const cut: WalletView = { ...PARTIAL, notice: { code: 'time', message: 'Some tokens weren’t reached in time.' } };
    const calls = serve({ status: 200, body: PARTIAL }, { status: 200, body: cut }, { status: 200, body: DONE });
    show();
    paste(WALLET);
    await screen.findByText(PARTIAL.notice!.message);
    expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
    expect(screen.getAllByText('Not checked yet.').length).toBeGreaterThan(0);

    paste(WALLET);
    fireEvent.click(await screen.findByRole('button', { name: 'Check again' }));
    await screen.findByRole('heading', { level: 2, name: walletFinding(DONE) });
    expect(calls).toHaveLength(3);
    expect(JSON.parse(String(calls[2]!.init?.body))).toEqual({ address: WALLET });
  });

  it('shows a refusal in its own words, and a loading state while it waits', async () => {
    serve({ status: 429, body: { error: 'visitor_wallets', message: "You've used today's wallet checks." } });
    show();
    paste(WALLET);
    expect(await screen.findByText("You've used today's wallet checks.")).toBeTruthy();
    cleanup();
    serve('hang');
    show();
    paste(WALLET);
    expect(await screen.findByText(/^Reading the holdings of HXtB…setg and checking up to 10 of its tokens/)).toBeTruthy();
    // The button says the check is under way, and can't be pressed again meanwhile.
    expect((screen.getByRole('button', { name: 'Checking…' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('offers the sample wallet, says it is an exchange’s public wallet, and sends it in a POST body', async () => {
    const calls = serve({ status: 200, body: { ...DONE, sample: true } });
    const router = show();
    expect(SAMPLE_WALLET).toBe('H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS');
    expect(screen.getByText(SAMPLE_WALLET_NOTE, { exact: false })).toBeTruthy();
    const solscan = screen.getByRole('link', { name: 'See it on Solscan' }) as HTMLAnchorElement;
    expect(solscan.href).toBe(`https://solscan.io/account/${SAMPLE_WALLET}`);
    expect(solscan.rel).toBe('noopener noreferrer');
    fireEvent.click(screen.getByRole('button', { name: 'Use the sample wallet' }));
    expect(await screen.findByText(/^The sample wallet, an exchange's public wallet · Holdings read at/)).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(calls[0]!.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({ address: SAMPLE_WALLET });
    expect(router.state.location.pathname + router.state.location.search).toBe('/wallet');
  });
});

describe('the wallet check’s words', () => {
  it('says what was checked, counted and left out', () => {
    expect(coverageLine(DONE)).toBe(
      'Tokens checked: 7 of the 8 largest with at least $10,000 in pools, 64% of the value counted ($1,530). SOL and stablecoins ($500) are counted but not checked. 1 holding was left out: its token has less than $10,000 in pools, so its price can’t be trusted. CoinGecko lists 240 holdings; the 11 largest were read.'.replace(
        '’',
        "'",
      ),
    );
    expect(coverageLine({ ...DONE, rows: [], baseUsd: 0, leftOut: 3, holdings: 3, read: 3 })).toBe(
      "No token in this wallet has $10,000 or more in its pools, so there was nothing to check. 3 holdings were left out: their tokens have less than $10,000 in pools, so their prices can't be trusted.",
    );
    expect(coverageLine({ ...DONE, beyondCap: 2 })).toContain('2 smaller tokens were not checked.');
  });

  it('writes the finding from the larger share, or says nothing is flagged', () => {
    expect(walletFinding(DONE)).toBe('5% of this wallet sits in tokens with a thin exit');
    expect(walletFinding({ ...DONE, shares: { checked: 1, fewWallets: 0.4, thin: 0.1 } })).toBe('40% of this wallet sits in tokens with concentrated trading');
    expect(walletFinding({ ...DONE, shares: { checked: 1, fewWallets: 0, thin: 0 } })).toBe('None of the tokens checked is flagged');
    expect(walletFinding({ ...PARTIAL, shares: { checked: 0.1, fewWallets: 0, thin: 0 } })).toBe('None of the tokens checked so far is flagged');
    expect(walletFinding({ ...DONE, rows: [] })).toBe('Nothing in this wallet could be checked');
  });
});
