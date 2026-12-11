// What POST /api/wallet returns (server/wallet.ts), for the wallet check page. The wallet's address is
// never in it: the page already has it, and the server keeps it only as a hash in the cache.
import type { TapeAnswer } from './tape.js';

/**
 * The sample wallet the page offers judges and visitors with no wallet (build plan, Open decisions 1,
 * chosen by Pim on Dec 11): an exchange's public hot wallet, which Solscan labels "Coinbase 1". An
 * organization's wallet, so no one's private data. Null would hide the button.
 */
export const SAMPLE_WALLET: string | null = 'H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS';

/** What the page says the sample wallet is, under its button and above its result. */
export const SAMPLE_WALLET_NOTE = "An exchange's public hot wallet, labelled Coinbase 1 on Solscan. It holds over a thousand tokens, far more than most wallets.";

/** Most bytes the route reads from a request body: `{"address":"…"}` needs under 64. */
export const WALLET_BODY_MAX_BYTES = 256;

export interface WalletRow {
  mint: string;
  /** Name and symbol: from the stored answers, else as CoinGecko lists the holding. Untrusted, shown as text. */
  token: { name: string | null; symbol: string | null };
  /** The holding's value as CoinGecko prices it, and its share of the value counted. */
  valueUsd: number;
  share: number;
  /**
   * `checked`: both answers (or the activity answer when the token has no exit answer). `not_found`:
   * CoinGecko has no pools for it. `not_checked`: time or a limit ran out before it was reached.
   */
  state: 'checked' | 'not_found' | 'not_checked';
  activity: TapeAnswer | null;
  exit: TapeAnswer | null;
}

export interface WalletView {
  /** True for the sample wallet, which doesn't count against the visitor's wallet checks. */
  sample: boolean;
  /** When the holdings were read from CoinGecko (cached up to CACHE_WALLET_MINUTES). */
  readAt: string;
  /** How many Solana holdings CoinGecko lists for the wallet, and how many of the largest it returned. */
  holdings: number;
  read: number;
  /** Value counted: holdings whose token has at least T_mainpool_depth in pools, base currencies included. */
  countedUsd: number;
  /** Holdings left out because their token has less than T_mainpool_depth in pools (their price can't be trusted). */
  leftOut: number;
  /** SOL, wrapped SOL, USDC and USDT: counted, not checked. */
  baseUsd: number;
  /** Counted tokens past WALLET_TOKENS_MAX, not checked. */
  beyondCap: number;
  /** Shares of the counted value: in tokens checked, traded mostly by a few wallets, with a thin exit. */
  shares: { checked: number; fewWallets: number; thin: number };
  /** The checkable holdings, largest first. */
  rows: WalletRow[];
  /** `partial` when a holding in `rows` wasn't checked; `notice` says why. */
  state: 'complete' | 'partial';
  notice?: { code: string; message: string };
}
