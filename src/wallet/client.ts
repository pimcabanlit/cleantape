// The wallet connection for the wallet check: read-only, no RPC, nothing to sign (build plan, spike 8).
//
// `walletWithoutSigner` only discovers Wallet Standard wallets and holds the connected account: it never
// sets a payer or an identity, so nothing in CleanTape can ask the wallet to sign. There is no RPC plugin:
// the address is all the wallet check needs, and its holdings come from /api/wallet through the CoinGecko
// module. `storage: null` keeps the address out of localStorage, so a later visit starts disconnected
// (CLAUDE.md, Wallets: wallet addresses are personal data).
import { createClient } from '@solana/kit';
import { walletWithoutSigner } from '@solana/kit-plugin-wallet';

export const walletClient = createClient().use(
  walletWithoutSigner({ chain: 'solana:mainnet', autoConnect: false, storage: null }),
);

export type WalletClient = typeof walletClient;
