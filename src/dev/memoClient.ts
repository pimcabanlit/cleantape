// The wallet client for recording the forward-test locks on Solana (src/dev/LockMemoPage.tsx). Local
// development only: the route is added only when Vite runs in dev mode, so none of this is in the site.
//
// Unlike src/wallet/client.ts (read-only, no signer, no RPC), this client lets the connected wallet pay
// for and sign one memo transaction, and only when Pim clicks. It uses Solana's public mainnet RPC.
import { createClient } from '@solana/kit';
import { solanaRpc } from '@solana/kit-plugin-rpc';
import { walletSigner } from '@solana/kit-plugin-wallet';

export const MAINNET_RPC = 'https://api.mainnet-beta.solana.com';

/** Version 0, which every current wallet signs; a memo of about 160 bytes doesn't need v1's larger size. */
export const memoClient = createClient()
  .use(walletSigner({ chain: 'solana:mainnet', autoConnect: false, storage: null }))
  .use(solanaRpc({ rpcUrl: MAINNET_RPC, transactionConfig: { version: 0 } }));

export type MemoClient = typeof memoClient;
