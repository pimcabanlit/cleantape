// The words and numbers of a token check page, from a CheckView (shared/check.ts). Pure functions, so
// every sentence is tested. Labels and findings are CleanTape's own (look-and-feel.md, Rules 4 and 6):
// they describe what the data shows, never call a token or a wallet anything.
import type { ActivityContext, CheckView, ExitContext } from '../../shared/check';
import type { ActivitySignals } from '../../server/checks/activity';
import type { Evidence, Line } from '../../server/checks/common';
import type { ExitSignals } from '../../server/checks/exit';
import { T_spread } from '../../server/thresholds.js';
import { shortAddress } from '../../shared/validate.js';
import type { Answer } from '../theme/theme';

/** Each label's words and its colour (look-and-feel.md, Rules 3). */
export const LABELS: Record<string, { words: string; answer: Answer }> = {
  few_wallets: { words: 'Mostly a few wallets', answer: 'few' },
  mixed: { words: 'Mixed', answer: 'mixed' },
  spread: { words: 'Spread across many traders', answer: 'spread' },
  thin: { words: 'Thin', answer: 'few' },
  tight: { words: 'Tight', answer: 'mixed' },
  deep: { words: 'Deep', answer: 'spread' },
};

export const CONFIDENCE_WORDS = { high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence' } as const;

// ---------------------------------------------------------------------------------------------- numbers

export function count(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** `$96,378` under a million, `$2.73M`, `$15.0M`, `$1.2B` above; `under $0.01` for dust. */
export function usd(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `$${(n / 1e9).toPrecision(abs >= 1e10 ? 3 : 2)}B`;
  if (abs >= 1e6) return `$${(n / 1e6).toPrecision(3)}M`;
  if (abs >= 100) return `$${count(n)}`;
  if (abs >= 0.01) return `$${n.toFixed(2)}`;
  return n === 0 ? '$0' : 'under $0.01';
}

/** A share of 0 to 1 as a whole percent; under 1% and above 0 reads "under 1%". */
export function pct(share: number): string {
  if (share > 0 && share < 0.005) return 'under 1%';
  return `${Math.round(share * 100)}%`;
}

/** A multiple: one decimal under 10, whole above (`2.4×`, `90×`, `1,234×`); a small one reads `under 0.1×`. */
export function times(x: number): string {
  if (x > 0 && x < 0.05) return 'under 0.1×';
  return x < 10 ? `${x.toFixed(1)}×` : `${count(x)}×`;
}

/** A sample's span: `11 minutes`, `3 hours 20 minutes`, `24 hours`. */
export function span(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return `${h} hour${h === 1 ? '' : 's'}${rest ? ` ${rest} minute${rest === 1 ? '' : 's'}` : ''}`;
}

/** When the check was made, in the visitor's time zone: `Wed, Dec 9, 5:12 PM`. */
export function checkedAt(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
}

// ---------------------------------------------------------------------------------------------- views

const activity = (v: CheckView) => ({ s: v.signals as ActivitySignals, c: v.context as ActivityContext });
const exit = (v: CheckView) => ({ s: v.signals as ExitSignals, c: v.context as ExitContext });

/**
 * The trades A5 counts: the sample, less the round-trip and order-splitting wallets' trades set aside on an
 * established market (methodology, A5, A7 and A9). A view stored before A9 has no A9 signal.
 */
export function countedTrades(view: CheckView): number {
  const { s, c } = activity(view);
  const has = (code: Line['code']) => view.lines.some((l) => l.code === code);
  const roundTrip = has('market_makers') ? (s.A7.value?.share ?? 0) : 0;
  const splitting = has('order_splitting') ? (s.A9?.value?.share ?? 0) : 0;
  return c.sample.size - Math.round(c.sample.size * (roundTrip + splitting));
}

/** The exit answer's holders and depth, or nulls when the pool was emptied or data is missing. */
export function exitFigures(view: CheckView) {
  const { s, c } = exit(view);
  return {
    buyers: s.E2.value?.value ?? null,
    buyersCount: s.E2.value?.count ?? 0,
    outside: s.E3.value?.value ?? null,
    outsideCount: s.E3.value?.count ?? 0,
    depth: c.depth.usd,
    ratio: s.E4.value,
    counted: s.E1.value?.counted ?? null,
  };
}

/** One part of the title: `key` in the answer's colour, `before` and `after` plain. */
export interface Phrase {
  before?: string;
  key: string;
  after?: string;
  answer: Answer | null;
}

/** The activity half of the finding (look-and-feel.md, Rules 4). */
export function activityFinding(view: CheckView): Phrase {
  const { s, c } = activity(view);
  const answer = view.label ? LABELS[view.label]!.answer : null;
  const share = s.A5.value;
  if (view.label === 'few_wallets' && share !== null) return { key: `5 wallets made ${pct(share)} of the trades`, answer };
  // A mixed answer names what made it mixed. When the busiest wallets' share is low enough for "spread"
  // (T_spread), micro-trades did (methodology, Decided questions 1), and the share alone would read as a
  // healthy market.
  const micro = view.lines.find((l) => l.code === 'micro_trades');
  if (view.label === 'mixed' && micro?.value != null && (share === null || share <= T_spread))
    return { key: `${pct(micro.value)} of its trades were under $5`, answer };
  if (view.label === 'mixed' && share !== null) return { before: 'the busiest ', key: `5 wallets made ${pct(share)} of the trades`, answer };
  if (view.label === 'spread')
    return c.uniqueTraders24h !== null
      ? { before: 'its trading is ', key: `spread across ${count(c.uniqueTraders24h)} traders`, after: ' a day', answer }
      : { before: 'its trading is ', key: 'spread across many traders', answer };
  if (view.lines.some((l) => l.code === 'no_trades')) return { key: 'no trades in the last 24 hours', answer: null };
  return { key: 'too little data to say who is trading it', answer: null };
}

/** The exit half of the finding. */
export function exitFinding(view: CheckView): Phrase {
  const { ratio } = exitFigures(view);
  const answer = view.label ? LABELS[view.label]!.answer : null;
  if (view.lines.some((l) => l.code === 'liquidity_removed')) return { key: 'liquidity was removed from its pool', answer };
  if (view.lines.some((l) => l.code === 'pool_empty')) return { key: 'its pool is empty', answer };
  if (view.label === 'deep') return { key: 'its pools could absorb its market buyers', answer };
  if ((view.label === 'thin' || view.label === 'tight') && ratio !== null)
    return { before: 'its market buyers hold ', key: `${times(ratio)} what its pools could absorb`, answer };
  return { key: 'not enough holder data to say if its pools could absorb its holders', answer: null };
}

/** What the page calls the token: its symbol, its name, or its short mint. Untrusted text, shown as text. */
export function tokenTitle(views: (CheckView | undefined)[], mint: string): string {
  for (const v of views) if (v?.token.symbol) return v.token.symbol;
  for (const v of views) if (v?.token.name) return v.token.name;
  return shortAddress(mint);
}

/** A phrase as plain text. */
export function phraseText(p: Phrase): string {
  return `${p.before ?? ''}${p.key}${p.after ?? ''}`;
}

/** The check's title as one string (the page's h1, word for word), for the share card and the X post. */
export function checkFindingText(activity: CheckView | undefined, exit: CheckView | undefined, mint: string): string {
  const parts = [activity && phraseText(activityFinding(activity)), exit && phraseText(exitFinding(exit))].filter(Boolean);
  return `${tokenTitle([activity, exit], mint)}: ${parts.length ? parts.join(', and ') : 'checking who is trading it and whether its holders could get out'}`;
}

/** One sentence per extra line (data dictionary, `checks.lines`). */
export function lineSentence(line: Line, view: CheckView): string {
  switch (line.code) {
    case 'micro_trades':
      return `Mostly micro-trades: ${pct(line.value ?? 0)} of the sample's trades were under $5.`;
    case 'market_makers':
      return `${pct(line.value ?? 0)} of the sample's trades came from ${count(line.count ?? 0)} wallets that buy and sell in near-equal amounts at near-equal prices, like market makers or arbitrage bots. On an established market they are set aside.`;
    case 'order_splitting':
      return `${pct(line.value ?? 0)} of the sample's trades came from ${count(line.count ?? 0)} wallet${line.count === 1 ? '' : 's'} cutting one buy or sell into many small trades, as scheduled orders do. On an established market they are set aside.`;
    case 'turnover':
      return `${times(line.value ?? 0)} the pool's depth traded in 24 hours.`;
    case 'no_trades':
      return 'No trades in the last 24 hours.';
    case 'value_dropped':
      return view.answer === 'activity'
        ? `${count(line.count ?? 0)} trades were left out by a sanity limit.`
        : `${count(line.count ?? 0)} removal values looked wrong and were left out.`;
    case 'liquidity_removed':
      return `Liquidity was removed: ${pct(line.value ?? 0)} of the pool in ${count(line.count ?? 0)} removal${line.count === 1 ? '' : 's'} in the last 7 days.`;
    case 'pool_empty':
      return "The pool is empty. Holder values aren't shown: they come from a price no one could sell at.";
    case 'outside_market': {
      const { outside } = exitFigures(view);
      const value = outside === null ? '' : `${usd(outside)} `;
      return `Also ${value}in ${count(line.count ?? 0)} wallet${line.count === 1 ? '' : 's'} that didn't buy on the market, ${times(line.value ?? 0)} the depth. They don't set the label: CleanTape can't tell whether those tokens are locked, held by an exchange or free to sell.`;
    }
  }
}

// ---------------------------------------------------------------------------------------------- links

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,90}$/;

/** A Solscan link for an evidence item, or null when its address or hash isn't base58 (untrusted). */
export function evidenceUrl(item: Evidence): string | null {
  if (item.tx_hash) return BASE58.test(item.tx_hash) ? `https://solscan.io/tx/${item.tx_hash}` : null;
  if (item.address) return BASE58.test(item.address) ? `https://solscan.io/account/${item.address}` : null;
  return null;
}

/** A pool on GeckoTerminal, or null when the address isn't base58. */
export function poolUrl(address: string): string | null {
  return BASE58.test(address) ? `https://www.geckoterminal.com/solana/pools/${address}` : null;
}

/** Plain names for each input and its status, for "what was read". */
export const INPUT_WORDS: Record<string, string> = {
  tokenPools: "The token's pools",
  tokenInfo: 'Token info',
  pool: "The main pool's data, with its volume breakdown and composition",
  trades: 'Trades by time range, last 24 hours',
  topTraders: 'Top traders (Beta)',
  pools: "Every pool's data, with composition",
  topHolders: 'Top 40 holders (Beta)',
  holdersChart: 'The holders chart',
  removals: 'Liquidity events (removals)',
};

export const STATUS_WORDS: Record<string, string> = {
  ok: 'read',
  missing: 'came back empty',
  not_tracked: 'not tracked for this DEX',
  not_found: 'not found',
  rate_limited: 'refused: CoinGecko was busy',
  refused: 'refused by a CleanTape limit',
  error: 'failed',
  not_fetched: 'not needed',
};
