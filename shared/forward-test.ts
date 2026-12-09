// The forward test's grading (docs/forward-test.md): each locked call against the token's price 72 hours
// later, and the two tests written before any grade. Pure functions: the recordings are read by the
// grading script and the tests, never fetched here.

export type ExitLabel = 'thin' | 'tight' | 'deep';
export type ActivityLabel = 'few_wallets' | 'mixed' | 'spread';

/** One token of a lock file, `forward-test/<day>.json`. */
export interface LockedCall {
  rank: number;
  mint: string;
  symbol: string;
  pool: string;
  dex: string;
  volume24hUsd: number;
  activity: { label: ActivityLabel | null; confidence: string };
  exit: { label: ExitLabel | null; confidence: string; exitRatio: number | null };
}

export interface Lock {
  day: string;
  source: string;
  tapeMadeAt: string;
  tapeFinishedAt: string;
  methodologyVersion: string;
  gradeAfter: string;
  tokens: LockedCall[];
}

/** CoinGecko's `ohlcv_list` entry: [unix seconds, open, high, low, close, volume]. */
export type Candle = [number, number, number, number, number, number];

export const HOUR = 3600;
export const WINDOW_HOURS = 72;
/** A fall of more than this is a collapse. */
export const COLLAPSE = -0.5;
/** Hours with no volume at the end of the window that mean the pool stopped trading. */
export const STOPPED_HOURS = 24;
export const PERMUTATIONS = 10_000;
export const SEED = 20261209;
export const ALPHA = 0.05;

/** The hour candles a grade reads, in unix seconds: the start candle's open and the end candle's open. */
export function gradeWindow(tapeMadeAt: string): { start: number; end: number; beforeTimestamp: number } {
  const made = Math.floor(Date.parse(tapeMadeAt) / 1000);
  // The last whole hour before the tape: the candle that opened an hour before the tape's hour.
  const start = Math.floor(made / HOUR) * HOUR - HOUR;
  const end = start + WINDOW_HOURS * HOUR;
  return { start, end, beforeTimestamp: end + HOUR };
}

export type Grade =
  | { graded: true; startPrice: number; endPrice: number; change: number; deepestFall: number; collapsed: boolean; stoppedTrading: boolean }
  | { graded: false; reason: 'no_start' | 'no_end' | 'unreadable' };

/** One token's outcome from its pool's hour candles (any order, gaps filled or not). */
export function gradeCall(tapeMadeAt: string, candles: Candle[] | null): Grade {
  if (!candles) return { graded: false, reason: 'unreadable' };
  const { start, end } = gradeWindow(tapeMadeAt);
  const byTime = new Map(candles.map((c) => [c[0], c]));
  const first = byTime.get(start);
  if (!first || !(first[4] > 0)) return { graded: false, reason: 'no_start' };
  const inWindow = candles.filter((c) => c[0] > start && c[0] <= end).sort((a, b) => a[0] - b[0]);
  // The end candle, or the last close before it when CoinGecko skipped the empty hours.
  const last = byTime.get(end) ?? inWindow.at(-1);
  if (!last) return { graded: false, reason: 'no_end' };
  const startPrice = first[4];
  const endPrice = last[4];
  const lowest = Math.min(endPrice, ...inWindow.map((c) => c[3]));
  const quietFrom = end - (STOPPED_HOURS - 1) * HOUR;
  const traded = inWindow.some((c) => c[0] >= quietFrom && c[5] > 0);
  const change = endPrice / startPrice - 1;
  return {
    graded: true,
    startPrice,
    endPrice,
    change,
    deepestFall: Math.min(0, lowest / startPrice - 1),
    collapsed: change < COLLAPSE,
    stoppedTrading: !traded,
  };
}

/** Ranks from 1, ties sharing their average rank. */
export function ranks(values: number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(values.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k]![1]] = rank;
    i = j + 1;
  }
  return out;
}

function pearson(x: number[], y: number[]): number {
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i]! - mx;
    const dy = y[i]! - my;
    sxy += dx * dy;
    sxx += dx ** 2;
    syy += dy ** 2;
  }
  return sxx === 0 || syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy);
}

/** Spearman's rank correlation: Pearson's on the ranks, so ties are handled. */
export function spearman(x: number[], y: number[]): number {
  return pearson(ranks(x), ranks(y));
}

/** A small seeded generator (mulberry32), so the p-value is the same on every run. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The one-sided p-value for a negative correlation: the share of random pairings of x with a shuffled y
 * whose correlation is as low as the one seen, counting the one seen ((k + 1) / (n + 1)).
 */
export function permutationP(x: number[], y: number[], times = PERMUTATIONS, seed = SEED): number {
  const seen = spearman(x, y);
  const rx = ranks(x);
  const ry = ranks(y);
  const next = random(seed);
  const shuffled = [...ry];
  let asLow = 0;
  for (let t = 0; t < times; t++) {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    if (pearson(rx, shuffled) <= seen + 1e-12) asLow++;
  }
  return (asLow + 1) / (times + 1);
}

function logFactorial(n: number): number {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log(i);
  return s;
}

/**
 * Fisher's exact test, one-sided: the chance of at least `a` collapses among the thin tokens if collapses
 * fell on thin and other tokens alike. a = thin collapsed, b = thin not, c = others collapsed, d = others not.
 */
export function fisherGreater(a: number, b: number, c: number, d: number): number {
  const n = a + b + c + d;
  const row = a + b;
  const col = a + c;
  const p = (x: number) =>
    Math.exp(
      logFactorial(row) + logFactorial(n - row) + logFactorial(col) + logFactorial(n - col) -
        logFactorial(n) - logFactorial(x) - logFactorial(row - x) - logFactorial(col - x) - logFactorial(n - row - col + x),
    );
  let sum = 0;
  for (let x = a; x <= Math.min(row, col); x++) sum += p(x);
  return Math.min(1, sum);
}

export interface GradedCall extends LockedCall {
  day: string;
  grade: Grade;
}

export interface ForwardResult {
  days: string[];
  graded: number;
  left: { day: string; symbol: string; why: string }[];
  primary: { n: number; rho: number | null; p: number | null; supported: boolean };
  secondary: { thin: { n: number; collapsed: number }; others: { n: number; collapsed: number }; p: number | null };
  activity: { label: ActivityLabel | null; n: number; medianChange: number | null }[];
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** The test's result over every graded call of the counted days, by docs/forward-test.md's rules. */
export function forwardResult(calls: GradedCall[]): ForwardResult {
  const left: ForwardResult['left'] = [];
  const graded = calls.filter((c) => {
    if (c.grade.graded) return true;
    left.push({ day: c.day, symbol: c.symbol, why: c.grade.reason });
    return false;
  }) as (GradedCall & { grade: Extract<Grade, { graded: true }> })[];

  const withRatio = graded.filter((c) => c.exit.exitRatio !== null && Number.isFinite(c.exit.exitRatio));
  for (const c of graded) if (!withRatio.includes(c)) left.push({ day: c.day, symbol: c.symbol, why: 'no_exit_ratio' });
  const x = withRatio.map((c) => c.exit.exitRatio!);
  const y = withRatio.map((c) => c.grade.change);
  const n = withRatio.length;
  const rho = n >= 3 ? spearman(x, y) : null;
  const p = n >= 3 ? permutationP(x, y) : null;

  const labelled = graded.filter((c) => c.exit.label !== null);
  const thin = labelled.filter((c) => c.exit.label === 'thin');
  const others = labelled.filter((c) => c.exit.label !== 'thin');
  const thinC = thin.filter((c) => c.grade.collapsed).length;
  const othersC = others.filter((c) => c.grade.collapsed).length;

  const labels: (ActivityLabel | null)[] = ['few_wallets', 'mixed', 'spread', null];
  return {
    days: [...new Set(calls.map((c) => c.day))].sort(),
    graded: graded.length,
    left,
    primary: { n, rho, p, supported: rho !== null && p !== null && rho < 0 && p < ALPHA },
    secondary: {
      thin: { n: thin.length, collapsed: thinC },
      others: { n: others.length, collapsed: othersC },
      p: thin.length && others.length ? fisherGreater(thinC, thin.length - thinC, othersC, others.length - othersC) : null,
    },
    activity: labels
      .map((label) => {
        const group = graded.filter((c) => c.activity.label === label);
        return { label, n: group.length, medianChange: median(group.map((c) => c.grade.change)) };
      })
      .filter((g) => g.n > 0),
  };
}
