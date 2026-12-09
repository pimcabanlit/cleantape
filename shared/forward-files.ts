// Where the forward test's files live, and the result computed from them (docs/forward-test.md). The
// reader is passed in, so the script and the tests read the same files the same way.
import { type Candle, forwardResult, type ForwardResult, gradeCall, type GradedCall, type Lock } from './forward-test.js';

/** The days the test counts, fixed before any grade. */
export const COUNTED_DAYS = ['2026-12-09', '2026-12-10', '2026-12-11'] as const;

export const lockPath = (day: string) => `forward-test/${day}.json`;
export const ohlcvPath = (day: string, mint: string) => `forward-test/ohlcv/${day}/${mint}.json`;

export interface ForwardFile extends ForwardResult {
  /** Counted days with a lock and at least one recording. */
  daysGraded: string[];
  /** Counted days not graded yet, with why. */
  daysWaiting: { day: string; why: 'not_locked' | 'not_graded' }[];
  calls: GradedCall[];
}

/** The candles in a recorded OHLCV response, or null when the recording is an error. */
export function candlesOf(text: string): Candle[] | null {
  const body = JSON.parse(text);
  const list = body?.data?.attributes?.ohlcv_list;
  return Array.isArray(list) ? (list as Candle[]) : null;
}

export function computeForward(read: (path: string) => string | null): ForwardFile {
  const calls: GradedCall[] = [];
  const daysGraded: string[] = [];
  const daysWaiting: ForwardFile['daysWaiting'] = [];
  for (const day of COUNTED_DAYS) {
    const lockText = read(lockPath(day));
    if (!lockText) {
      daysWaiting.push({ day, why: 'not_locked' });
      continue;
    }
    const lock: Lock = JSON.parse(lockText);
    const recorded = lock.tokens.map((t) => read(ohlcvPath(day, t.mint)));
    if (recorded.every((r) => r === null)) {
      daysWaiting.push({ day, why: 'not_graded' });
      continue;
    }
    daysGraded.push(day);
    lock.tokens.forEach((t, i) => {
      const text = recorded[i] ?? null;
      calls.push({ ...t, day, grade: gradeCall(lock.tapeMadeAt, text === null ? null : candlesOf(text)) });
    });
  }
  return { ...forwardResult(calls), daysGraded, daysWaiting, calls };
}
