// The words and numbers of the wallet check, from a WalletView (shared/wallet.ts). Pure functions, so
// every sentence is tested. A holding's answers read the same as on the tape and the token check.
import type { TapeRow } from '../../shared/tape';
import type { WalletRow, WalletView } from '../../shared/wallet';
import { count, pct, usd } from '../check/words';

/** A wallet row as the tape's rows show it: checked, not found (skipped) or not reached (pending). */
export function asTapeRow(row: WalletRow, index: number): TapeRow {
  return {
    mint: row.mint,
    rank: index + 1,
    pool: row.activity?.pool ?? row.exit?.pool ?? '',
    dex: null,
    volume24hUsd: null,
    trades24h: null,
    state: row.state === 'checked' ? 'checked' : row.state === 'not_found' ? 'skipped' : 'pending',
    token: row.token,
    activity: row.activity,
    exit: row.exit,
  };
}

export const NOT_REACHED = 'Not checked yet.';

/** The line under the two circles: what was checked, out of what, and what was left aside. */
export function coverageLine(view: WalletView): string {
  const checked = view.rows.filter((r) => r.state === 'checked').length;
  const parts = [
    view.rows.length === 0
      ? 'No token in this wallet has $10,000 or more in its pools, so there was nothing to check.'
      : `Tokens checked: ${checked} of the ${view.rows.length} largest with at least $10,000 in pools, ${pct(view.shares.checked)} of the value counted (${usd(view.countedUsd)}).`,
  ];
  if (view.baseUsd > 0) parts.push(`SOL and stablecoins (${usd(view.baseUsd)}) are counted but not checked.`);
  if (view.beyondCap > 0) parts.push(`${count(view.beyondCap)} smaller token${view.beyondCap === 1 ? ' was' : 's were'} not checked.`);
  if (view.leftOut > 0)
    parts.push(
      `${count(view.leftOut)} holding${view.leftOut === 1 ? ' was' : 's were'} left out: ${view.leftOut === 1 ? 'its token has' : 'their tokens have'} less than $10,000 in pools, so ${view.leftOut === 1 ? 'its price' : 'their prices'} can't be trusted.`,
    );
  if (view.holdings > view.read) parts.push(`CoinGecko lists ${count(view.holdings)} holdings; the ${count(view.read)} largest were read.`);
  return parts.join(' ');
}

/** The two figures: the shares in tokens traded mostly by a few wallets and with a thin exit. */
export function shareFigures(view: WalletView) {
  return [
    { key: 'few' as const, share: view.shares.fewWallets, words: 'of its value is in tokens traded mostly by a few wallets' },
    { key: 'thin' as const, share: view.shares.thin, words: 'is in tokens whose pools look too thin for the big holders to get out' },
  ];
}

/** The result's title: the finding, in plain words. */
export function walletFinding(view: WalletView): string {
  if (view.rows.length === 0) return 'Nothing in this wallet could be checked';
  const few = view.shares.fewWallets;
  const thin = view.shares.thin;
  if (few === 0 && thin === 0) {
    return view.state === 'complete' ? 'None of the tokens checked is flagged' : 'None of the tokens checked so far is flagged';
  }
  return `${pct(Math.max(few, thin))} of this wallet sits in tokens with ${few >= thin ? 'concentrated trading' : 'a thin exit'}`;
}

export const PRIVACY =
  'CleanTape uses the address only to read its holdings from CoinGecko. They are kept in the cache under a one-way hash of the address for 10 minutes, then deleted. The address is never logged, shown in a link or shared, and the results are not stored with it.';
