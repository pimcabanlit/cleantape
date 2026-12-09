// The validation set's scorecard, as the Method page shows it (look-and-feel.md, Method). The answers and
// scores are docs/validation.md's Results table, which test/validation.test.ts computes from the
// recordings; test/scorecard.test.ts fails when this file and that table disagree.

/** How one scored answer came out. `null`: this question isn't scored for this token. */
export type Score = 'right' | 'wrong' | 'unclear';

export interface ScoredAnswer {
  /** What validation.md expected, in plain words (written Dec 6, before CleanTape computed anything). */
  expected: string;
  /** What CleanTape said, as `label, confidence` (validation.md's backticked answer). */
  got: string;
  score: Score | null;
}

export interface ScorecardRow {
  n: number;
  token: string;
  mint: string;
  /** What this token tests. */
  tests: string;
  /** The day of the recording that was scored. */
  recorded: string;
  activity: ScoredAnswer;
  exit: ScoredAnswer;
  /** Why, in a sentence or three; the misses say why they missed. */
  why: string;
}

export const SCORECARD: ScorecardRow[] = [
  {
    n: 1,
    token: 'QAURA',
    mint: 'DCgFwoVGQjDLHYvbwUSNar1t31RJMLk6RLzuHFW9pump',
    tests: 'A day-old launch traded in micro-trades by few wallets',
    recorded: '2026-12-08',
    activity: { expected: 'Mostly a few wallets', got: 'mixed, low', score: 'unclear' },
    exit: { expected: 'Thin', got: 'tight, high', score: 'wrong' },
    why: "It went quiet between the expectation (Dec 6) and the recording (Dec 8): 16 trades in 21 hours and $473 left in its pools. The activity answer says it can't tell rather than guess. The exit answer read the quiet market, where buyers held a quarter of the depth; on Dec 6's numbers it would have been thin. Scored as a miss all the same.",
  },
  {
    n: 2,
    token: 'QI',
    mint: '9xtn8md2dUVnbweTHaVGAD2TyNUayHDKHugv6H9npump',
    tests: 'Many wallets, almost all micro-trades',
    recorded: '2026-12-08',
    activity: { expected: 'Mixed, mostly micro-trades', got: 'mixed, medium', score: 'right' },
    exit: { expected: 'Not scored', got: 'tight, high', score: null },
    why: '1,200 trades in 42 minutes, every one under $5, on a pool that turned over 25 times its depth in a day.',
  },
  {
    n: 3,
    token: 'QI look-alike',
    mint: '6S1K9drmangp1ZQ3y4dUvNRR9M21TE2diamUSWkgxq1X',
    tests: 'The same symbol on another mint, liquidity pulled',
    recorded: '2026-12-08',
    activity: { expected: 'Not scored', got: 'no label, low', score: null },
    exit: { expected: 'Thin, liquidity pulled', got: 'thin, high', score: 'right' },
    why: 'Three removals took 100% of the pool, $272k at twice their SOL side, each one linked.',
  },
  {
    n: 4,
    token: 'QRL',
    mint: '7zobnBiBZmBZ3wou6s55aiVwz6HpBfRaYfTYaajZRgsG',
    tests: 'A pool that traded $18.6M, then held nothing',
    recorded: '2026-12-08',
    activity: { expected: 'Not scored', got: 'no label, low', score: null },
    exit: { expected: 'Thin, liquidity pulled', got: 'thin, high', score: 'right' },
    why: 'One removal of $183k emptied the pool. With nothing left to trade, the activity answer gives no label.',
  },
  {
    n: 5,
    token: 'FEPE',
    mint: 'ECCnNemjboxjtztfA938sjXNuWPfVdezFHXKpj4c6NxN',
    tests: 'The same pattern, removed in six steps',
    recorded: '2026-12-08',
    activity: { expected: 'Not scored', got: 'no label, low', score: null },
    exit: { expected: 'Thin, liquidity pulled', got: 'thin, high', score: 'right' },
    why: 'All six removals are added up: $330k, 100% of the pool.',
  },
  {
    n: 6,
    token: 'QUANTONK',
    mint: '12YJScsp8f93i74JGcFDQgevxtFCHKt7BtkChndeQxNA',
    tests: "A value that can't be true",
    recorded: '2026-12-08',
    activity: { expected: 'Not scored', got: 'no label, low', score: null },
    exit: { expected: 'Thin, liquidity pulled, the bad value left out', got: 'thin, medium', score: 'right' },
    why: 'A removal stated at $11.56 billion is left out, and the answer says so; it counts at twice its SOL side, $157k.',
  },
  {
    n: 7,
    token: 'ZEREBRO',
    mint: '8x5VqbHA8D7NkD52uNuS5nnt3PwA8pLD34ymskeSo2Wn',
    tests: 'An old, deep pool with market-making bots and one huge holder',
    recorded: '2026-12-08',
    activity: { expected: 'Mixed or spread', got: 'mixed, high', score: 'right' },
    exit: { expected: 'Low confidence', got: 'tight, low', score: 'right' },
    why: "Market-making bots made 86% of the sample and are set aside; the five busiest of the rest make 41%. Most of the holders' value sits with wallets that never bought on the market, so the exit answer is low confidence.",
  },
  {
    n: 8,
    token: 'ACT',
    mint: 'GJAFwWjJ3vnTsrQVabjBVK2TYB1YtRCQXRDfDgUnpump',
    tests: 'An old pool with bots on it and modest depth',
    recorded: '2026-12-08',
    activity: { expected: 'Mixed', got: 'mixed, high', score: 'right' },
    exit: { expected: 'Not scored', got: 'deep, low', score: null },
    why: 'Bots made 91% of the sample and are set aside; the five busiest of the 112 trades left make 42%.',
  },
  {
    n: 9,
    token: 'JUP',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    tests: 'A deep control: must not alarm',
    recorded: '2026-12-08',
    activity: { expected: 'Spread across many traders', got: 'spread, medium', score: 'right' },
    exit: { expected: 'Deep, or low confidence', got: 'tight, low', score: 'right' },
    why: 'Market makers and one order-splitting wallet set aside, the five busiest of the rest make 22%, from 1,507 traders a day. Its largest holders never bought on the market, so the exit answer is low confidence.',
  },
  {
    n: 10,
    token: 'BONK',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    tests: 'A deep control: must not alarm',
    recorded: '2026-12-08',
    activity: { expected: 'Spread across many traders', got: 'spread, low', score: 'right' },
    exit: { expected: 'Deep, or low confidence', got: 'deep, low', score: 'right' },
    why: "The five busiest wallets make 11% of trades, from 3,188 traders a day. Low confidence because CoinGecko's top traders don't cover a token this old.",
  },
  {
    n: 11,
    token: 'SOL/USDC',
    mint: 'So11111111111111111111111111111111111111112',
    tests: 'The control for the activity answer',
    recorded: '2026-12-08',
    activity: { expected: 'Spread across many traders, medium confidence', got: 'spread, low', score: 'wrong' },
    exit: { expected: 'Not scored', got: 'tight, low', score: null },
    why: "The label is right, but confidence came out low, not the medium expected: SOL's busiest pool holds under half the day's volume, a second gap the expectation didn't count. Scored as a miss.",
  },
  {
    n: 12,
    token: 'JUP, busiest pool',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    tests: 'Bots cutting big orders into many one-way trades on a deep market',
    recorded: '2026-12-09',
    activity: { expected: 'Spread across many traders', got: 'spread, high', score: 'right' },
    exit: { expected: 'Deep, or low confidence', got: 'tight, low', score: 'right' },
    why: 'The live site first said "mixed": three wallets cutting big orders into hundreds of one-way trades made a third of the sample. They are now set aside on established markets, as market makers are. This token is why that rule exists, so its result is a fix, not an independent test.',
  },
];

/** The totals the Method page leads with. */
export function scorecardTotals(rows: ScorecardRow[] = SCORECARD) {
  const scores = rows.flatMap((r) => [r.activity.score, r.exit.score]).filter((s): s is Score => s !== null);
  return {
    tokens: rows.length,
    scored: scores.length,
    right: scores.filter((s) => s === 'right').length,
    unclear: scores.filter((s) => s === 'unclear').length,
    wrong: scores.filter((s) => s === 'wrong').length,
  };
}
