// The wallet check (architecture.md, How a wallet check flows): from a wallet's holdings, pick the
// largest tokens worth checking, check each one with both answers (a fresh stored answer is reused) inside
// WALLET_BUDGET_MS and the site's daily checks, and say how much of the wallet's value sits in tokens
// traded mostly by a few wallets or with a thin exit. The address never reaches this file: the route reads
// the holdings and passes them here without it.
import { isAddress } from '../shared/validate.js';
import type { WalletRow, WalletView } from '../shared/wallet.js';
import { claim, giveBack, REFUSAL_MESSAGE, type Refusal } from './caps.js';
import type { CoingeckoModule, WalletBalances } from './coingecko.js';
import type { Db } from './db/client.js';
import { CG_CONCURRENCY, NAME_MAX_CHARS, SYMBOL_MAX_CHARS, WALLET_BUDGET_MS, WALLET_TOKENS_MAX } from './limits.js';
import type { Settings } from './settings.js';
import { cleanText, isFresh, latestRow, runAnswer, type Row } from './store.js';
import { QUOTE_MINTS, tapeAnswer } from './tape.js';
import { T_mainpool_depth } from './thresholds.js';

const figure = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

export interface Picked {
  holdings: number;
  read: number;
  countedUsd: number;
  leftOut: number;
  baseUsd: number;
  beyondCap: number;
  /** The holdings to check, largest first: at most WALLET_TOKENS_MAX. */
  toCheck: { mint: string; token: { name: string | null; symbol: string | null }; valueUsd: number }[];
}

/**
 * Sorts a wallet's holdings into what is counted and what is checked. A holding's value is only as good
 * as its price, so a token with less than T_mainpool_depth in pools is left out (spike 11 found a
 * $185M "ETH" with no real market). SOL, wrapped SOL, USDC and USDT are counted but not checked.
 */
export function pickHoldings(balances: WalletBalances, max = WALLET_TOKENS_MAX): Picked {
  const tokens = new Map<string, Picked['toCheck'][number]>();
  let countedUsd = 0;
  let leftOut = 0;
  let baseUsd = 0;
  for (const b of balances.balances ?? []) {
    if (b?.network !== 'solana') continue;
    const value = figure(b.value_usd);
    if (!value) continue; // no price, or nothing held: nothing to weigh
    const address = typeof b.address === 'string' ? b.address : '';
    if (b.token_type === 'native' || QUOTE_MINTS.has(address)) {
      baseUsd += value;
      countedUsd += value;
      continue;
    }
    const reserve = figure(b.total_reserve_in_usd);
    if (!isAddress(address) || reserve === null || reserve < T_mainpool_depth) {
      leftOut += 1;
      continue;
    }
    countedUsd += value;
    const seen = tokens.get(address);
    if (seen) seen.valueUsd += value;
    else
      tokens.set(address, {
        mint: address,
        token: { name: cleanText(b.name, NAME_MAX_CHARS), symbol: cleanText(b.symbol, SYMBOL_MAX_CHARS) },
        valueUsd: value,
      });
  }
  const sorted = [...tokens.values()].sort((a, b) => b.valueUsd - a.valueUsd);
  return {
    holdings: figure(balances.total_holdings) ?? (balances.balances ?? []).length,
    read: (balances.balances ?? []).length,
    countedUsd,
    leftOut,
    baseUsd,
    beyondCap: Math.max(0, sorted.length - max),
    toCheck: sorted.slice(0, max),
  };
}

export const WALLET_NOTICES = {
  time: "Some tokens weren't reached in time. Check again within 10 minutes to finish them; it won't count as another wallet check.",
  unreachable: "CoinGecko couldn't be reached for some tokens. Try again in a minute.",
} as const;

export interface HoldingDeps {
  db: Db;
  settings: Settings;
  /** The module, already cut at the request's time limit. */
  cg: CoingeckoModule;
  at: Date;
  /** When the request started (Date.now()), and the time after which no new token starts. */
  started: number;
  budgetMs?: number;
}

/** Checks the picked holdings, CG_CONCURRENCY at a time, and returns the view without `sample` and `readAt`. */
export async function checkHoldings(picked: Picked, deps: HoldingDeps): Promise<Omit<WalletView, 'sample' | 'readAt'>> {
  const { db, settings, cg, at, started } = deps;
  const budget = deps.budgetMs ?? WALLET_BUDGET_MS;
  const found = new Map<string, { state: WalletRow['state']; activity?: Row; exit?: Row }>();
  let stop: { code: string; message: string } | undefined;
  let missed: { code: string; message: string } | undefined;

  /** One answer: a fresh stored one, or a new one claimed from the site's daily checks. */
  const answer = async (mint: string, name: 'activity' | 'exit'): Promise<Row | 'not_found' | null> => {
    const stored = await latestRow(db, mint, name);
    if (stored && isFresh(stored, at)) return stored;
    if (!(await claim(db, 'check:all', settings.capChecksPerDay * 2, at))) {
      stop ??= { code: 'site_checks', message: REFUSAL_MESSAGE.site_checks };
      return null;
    }
    const result = await runAnswer(db, cg, mint, name, at, 'wallet');
    if (result.kind === 'stored') return result.row;
    await giveBack(db, 'check:all', at);
    if (result.kind === 'not_found') return 'not_found';
    if (result.refusal) stop ??= { code: result.refusal, message: REFUSAL_MESSAGE[result.refusal as Refusal] };
    else missed ??= { code: 'unreachable', message: WALLET_NOTICES.unreachable };
    return null;
  };

  const queue = [...picked.toCheck];
  const worker = async () => {
    while (!stop && queue.length && Date.now() - started < budget) {
      const { mint } = queue.shift()!;
      const activity = await answer(mint, 'activity');
      if (activity === 'not_found') {
        found.set(mint, { state: 'not_found' });
        continue;
      }
      if (!activity) continue;
      const exit = await answer(mint, 'exit');
      if (exit === 'not_found' || !exit) {
        found.set(mint, { state: 'not_checked', activity });
        continue;
      }
      found.set(mint, { state: 'checked', activity, exit });
    }
  };
  await Promise.all(Array.from({ length: CG_CONCURRENCY }, worker));

  const rows: WalletRow[] = picked.toCheck.map((h) => {
    const f = found.get(h.mint);
    const a = f?.activity;
    const x = f?.exit;
    return {
      mint: h.mint,
      token: {
        name: a?.tokenName ?? x?.tokenName ?? h.token.name,
        symbol: a?.tokenSymbol ?? x?.tokenSymbol ?? h.token.symbol,
      },
      valueUsd: h.valueUsd,
      share: picked.countedUsd > 0 ? h.valueUsd / picked.countedUsd : 0,
      state: f?.state ?? 'not_checked',
      activity: tapeAnswer(a),
      exit: tapeAnswer(x),
    };
  });

  const shareOf = (keep: (row: WalletRow) => boolean) => rows.filter(keep).reduce((sum, row) => sum + row.share, 0);
  const unfinished = rows.some((r) => r.state === 'not_checked');
  const notice = unfinished ? (stop ?? missed ?? { code: 'time', message: WALLET_NOTICES.time }) : undefined;
  return {
    holdings: picked.holdings,
    read: picked.read,
    countedUsd: picked.countedUsd,
    leftOut: picked.leftOut,
    baseUsd: picked.baseUsd,
    beyondCap: picked.beyondCap,
    shares: {
      checked: shareOf((r) => r.state === 'checked'),
      fewWallets: shareOf((r) => r.activity?.label === 'few_wallets'),
      thin: shareOf((r) => r.exit?.label === 'thin'),
    },
    rows,
    state: unfinished ? 'partial' : 'complete',
    ...(notice ? { notice } : {}),
  };
}
