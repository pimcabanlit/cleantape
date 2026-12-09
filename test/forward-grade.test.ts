// The forward test's grading rules (docs/forward-test.md), on hand-made candles and numbers.
import { describe, expect, it } from 'vitest';
import {
  type Candle,
  fisherGreater,
  forwardResult,
  gradeCall,
  gradeWindow,
  type GradedCall,
  HOUR,
  permutationP,
  ranks,
  spearman,
} from '../shared/forward-test';

const MADE = '2026-12-09T11:27:58.670Z';
const START = Date.parse('2026-12-09T10:00:00Z') / 1000;

/** Hour candles from START, one close per hour; open, high and low follow the close unless given. */
function candles(closes: number[], opts: { low?: Record<number, number>; volume?: (h: number) => number } = {}): Candle[] {
  return closes.map((c, h) => [START + h * HOUR, c, c, opts.low?.[h] ?? c, c, opts.volume ? opts.volume(h) : 100]);
}

describe('the grade window', () => {
  it('starts at the last whole hour before the tape and ends 72 hours on', () => {
    const w = gradeWindow(MADE);
    expect(new Date(w.start * 1000).toISOString()).toBe('2026-12-09T10:00:00.000Z');
    expect(new Date(w.end * 1000).toISOString()).toBe('2026-12-12T10:00:00.000Z');
    expect(w.beforeTimestamp).toBe(w.end + HOUR);
  });

  it('starts an hour back even when the tape is made on the hour', () => {
    expect(new Date(gradeWindow('2026-12-10T00:00:05Z').start * 1000).toISOString()).toBe('2026-12-09T23:00:00.000Z');
  });
});

describe('one call graded', () => {
  it('reads the change from the start close to the close 72 hours on, and the deepest fall', () => {
    const closes = Array.from({ length: 73 }, () => 1);
    closes[72] = 0.4;
    const g = gradeCall(MADE, candles(closes, { low: { 30: 0.25 } }));
    expect(g).toMatchObject({ graded: true, startPrice: 1, endPrice: 0.4, collapsed: true, stoppedTrading: false });
    if (!g.graded) throw new Error('not graded');
    expect(g.change).toBeCloseTo(-0.6);
    expect(g.deepestFall).toBeCloseTo(-0.75);
  });

  it('is not a collapse at exactly half', () => {
    const closes = Array.from({ length: 73 }, () => 2);
    closes[72] = 1;
    expect(gradeCall(MADE, candles(closes))).toMatchObject({ collapsed: false });
  });

  it('ignores candles outside the window, in any order', () => {
    const closes = Array.from({ length: 80 }, (_, h) => (h > 72 ? 0.01 : 1 + h / 72));
    const g = gradeCall(MADE, candles(closes).reverse());
    if (!g.graded) throw new Error('not graded');
    expect(g.change).toBeCloseTo(1);
    expect(g.deepestFall).toBe(0);
  });

  it('uses the last close when CoinGecko skipped the empty end hours, and says the pool stopped trading', () => {
    const closes = Array.from({ length: 40 }, () => 1);
    closes[39] = 0.1;
    const g = gradeCall(MADE, candles(closes));
    expect(g).toMatchObject({ graded: true, endPrice: 0.1, collapsed: true, stoppedTrading: true });
  });

  it('says the pool stopped trading when the filled last day has no volume', () => {
    const closes = Array.from({ length: 73 }, () => 1);
    const g = gradeCall(MADE, candles(closes, { volume: (h) => (h > 48 ? 0 : 100) }));
    expect(g).toMatchObject({ graded: true, stoppedTrading: true });
  });

  it('leaves a token out when its start or its whole window is missing, or the pool could not be read', () => {
    expect(gradeCall(MADE, candles([1, 1]).slice(1))).toEqual({ graded: false, reason: 'no_start' });
    expect(gradeCall(MADE, candles([1]))).toEqual({ graded: false, reason: 'no_end' });
    expect(gradeCall(MADE, null)).toEqual({ graded: false, reason: 'unreadable' });
  });
});

describe('the statistics', () => {
  it('ranks with ties sharing their average', () => {
    expect(ranks([10, 30, 20, 20])).toEqual([1, 4, 2.5, 2.5]);
  });

  it("computes Spearman's correlation", () => {
    expect(spearman([1, 2, 3, 4, 5], [5, 6, 7, 8, 9])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4, 5], [9, 7, 5, 3, 1])).toBeCloseTo(-1);
    // A textbook case: d² sums to 4 over 5 pairs, so 1 − 6·4 / (5·24) = 0.8.
    expect(spearman([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])).toBeCloseTo(0.8);
  });

  it('gives a small p-value to a strong negative link and a large one to none', () => {
    const x = Array.from({ length: 20 }, (_, i) => i);
    expect(permutationP(x, x.map((v) => -v))).toBeLessThan(0.001);
    expect(permutationP(x, x)).toBeGreaterThan(0.99);
    // The same seed gives the same p-value.
    const y = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3, 2, 3, 8, 4];
    expect(permutationP(x, y)).toBe(permutationP(x, y));
  });

  it("computes Fisher's exact test, one-sided", () => {
    // [[3, 1], [1, 3]]: (C(4,3)·C(4,1) + C(4,4)·C(4,0)) / C(8,4) = 17 / 70.
    expect(fisherGreater(3, 1, 1, 3)).toBeCloseTo(17 / 70, 10);
    expect(fisherGreater(0, 4, 4, 0)).toBeCloseTo(1, 10);
  });
});

describe('the result', () => {
  function call(symbol: string, ratio: number | null, label: 'thin' | 'tight', change: number | null, activity: 'spread' | 'mixed' = 'spread'): GradedCall {
    return {
      day: '2026-12-09',
      rank: 1,
      mint: symbol,
      symbol,
      pool: symbol,
      dex: 'PumpSwap',
      volume24hUsd: 1,
      activity: { label: activity, confidence: 'high' },
      exit: { label, confidence: 'medium', exitRatio: ratio },
      grade:
        change === null
          ? { graded: false, reason: 'no_start' }
          : { graded: true, startPrice: 1, endPrice: 1 + change, change, deepestFall: Math.min(0, change), collapsed: change < -0.5, stoppedTrading: false },
    };
  }

  it('supports the link only when the correlation is negative and its p-value under 0.05', () => {
    const calls = Array.from({ length: 12 }, (_, i) => call(`T${i}`, i + 1, i > 5 ? 'thin' : 'tight', -i / 12));
    const r = forwardResult(calls);
    expect(r.primary.n).toBe(12);
    expect(r.primary.rho).toBeCloseTo(-1);
    expect(r.primary.supported).toBe(true);
    expect(r.secondary.thin).toEqual({ n: 6, collapsed: 5 });
    expect(r.secondary.others).toEqual({ n: 6, collapsed: 0 });
    expect(r.secondary.p).toBeLessThan(0.05);

    const flat = forwardResult(Array.from({ length: 12 }, (_, i) => call(`T${i}`, i + 1, 'thin', i / 12)));
    expect(flat.primary.supported).toBe(false);
    expect(flat.secondary.p).toBeNull();
  });

  it('names what it leaves out, and describes activity without testing it', () => {
    const r = forwardResult([
      call('A', 1, 'thin', -0.2),
      call('B', null, 'tight', -0.1),
      call('C', 3, 'thin', null),
      call('D', 2, 'tight', 0.3, 'mixed'),
      call('E', 4, 'thin', -0.6, 'mixed'),
    ]);
    expect(r.graded).toBe(4);
    expect(r.left).toEqual([
      { day: '2026-12-09', symbol: 'C', why: 'no_start' },
      { day: '2026-12-09', symbol: 'B', why: 'no_exit_ratio' },
    ]);
    expect(r.primary.n).toBe(3);
    expect(r.activity).toEqual([
      { label: 'mixed', n: 2, medianChange: expect.closeTo(-0.15) },
      { label: 'spread', n: 2, medianChange: expect.closeTo(-0.15) },
    ]);
  });
});
