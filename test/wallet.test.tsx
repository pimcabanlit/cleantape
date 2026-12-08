// @vitest-environment jsdom
// The read-only wallet connect (build plan, spike 8): no wallet, then a fake Wallet Standard wallet that
// connects and disconnects. Nothing signs; the client has no payer, no identity and no RPC.
import { ThemeProvider } from '@mui/material/styles';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConnectWallet from '../src/components/ConnectWallet';
import { walletClient } from '../src/wallet/client';
import { theme } from '../src/theme/theme';

afterEach(cleanup);

const ADDRESS = '11111111111111111111111111111111';

function fakeWallet() {
  const account = {
    address: ADDRESS,
    publicKey: new Uint8Array(32),
    chains: ['solana:mainnet'] as const,
    features: [] as const,
  };
  const wallet = {
    version: '1.0.0' as const,
    name: 'Test <b>Wallet</b>',
    icon: 'data:image/svg+xml;base64,PHN2Zy8+' as const,
    chains: ['solana:mainnet'] as const,
    accounts: [] as (typeof account)[],
    features: {
      'standard:connect': {
        version: '1.0.0',
        connect: vi.fn(async () => {
          wallet.accounts = [account];
          return { accounts: [account] };
        }),
      },
      'standard:disconnect': {
        version: '1.0.0',
        disconnect: vi.fn(async () => {
          wallet.accounts = [];
        }),
      },
      'standard:events': { version: '1.0.0', on: () => () => {} },
    },
  };
  return wallet;
}

function show(onAddress?: (address: string | null) => void) {
  return render(
    <ThemeProvider theme={theme}>
      <ConnectWallet onAddress={onAddress} />
    </ThemeProvider>,
  );
}

describe('read-only wallet connect', () => {
  it('has no signer, no payer and no RPC on its client', () => {
    expect('payer' in walletClient).toBe(false);
    expect('identity' in walletClient).toBe(false);
    expect('rpc' in walletClient).toBe(false);
    expect('wallet' in walletClient).toBe(true);
  });

  it('says so when the browser has no Solana wallet', async () => {
    show();
    expect(await screen.findByText(/No Solana wallet was found/)).toBeTruthy();
  });

  it('connects a wallet, shows its address as text, keeps nothing in storage, and disconnects', async () => {
    const wallet = fakeWallet();
    act(() => {
      window.dispatchEvent(
        new CustomEvent('wallet-standard:register-wallet', {
          detail: ({ register }: { register: (w: unknown) => void }) => register(wallet),
        }),
      );
    });
    const seen: (string | null)[] = [];
    show((a) => seen.push(a));

    const button = await screen.findByRole('button', { name: 'Connect Test <b>Wallet</b> (read-only)' });
    expect(document.querySelector('b')).toBeNull();
    fireEvent.click(button);

    expect(await screen.findByText(ADDRESS)).toBeTruthy();
    expect(wallet.features['standard:connect'].connect).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toBe(ADDRESS);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(ADDRESS);

    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(await screen.findByRole('button', { name: /Connect Test/ })).toBeTruthy();
    expect(seen.at(-1)).toBeNull();
  });
});
