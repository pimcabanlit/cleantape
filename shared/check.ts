// What GET /api/check/:mint/:answer returns, shared by the route and the token check page. Type-only
// imports from server/ are erased by the build, so no server code reaches the browser.
import type { ActivityAnswer } from '../server/checks/activity.js';
import type { Confidence, Evidence, Gap, InputCoverage, Line } from '../server/checks/common.js';
import type { ExitAnswer } from '../server/checks/exit.js';

export type AnswerName = 'activity' | 'exit';
export const ANSWER_NAMES: readonly AnswerName[] = ['activity', 'exit'];

/** What the page shows beside the signals: the activity answer's market, or the exit answer's depth. */
export type ActivityContext = Pick<ActivityAnswer, 'established' | 'depth' | 'marketDepth' | 'age' | 'uniqueTraders24h' | 'sample'>;
export type ExitContext = Pick<ExitAnswer, 'depth'>;

/**
 * Each input as the answer read it, without the cache keys: they stay in `checks.coverage` on the
 * server, and the page has no use for them.
 */
export type PublicCoverage = Record<
  string,
  Omit<InputCoverage, 'cacheKey' | 'pages'> & { pages?: Omit<NonNullable<InputCoverage['pages']>[number], 'cacheKey'>[] }
>;

export interface CheckView {
  answer: AnswerName;
  mint: string;
  /** ISO time the answer was computed. */
  madeAt: string;
  /** `complete`, or `partial` when an input was missing, stale or cut short by the time limit. */
  state: 'complete' | 'partial';
  /** The token's name and symbol as CoinGecko gives them: untrusted text, cut and stripped of control characters. */
  token: { name: string | null; symbol: string | null };
  /** The pool the answer read: the main pool for activity, the exit pool for exit. */
  pool: string | null;
  label: ActivityAnswer['label'] | ExitAnswer['label'];
  lines: Line[];
  confidence: Confidence;
  gaps: Gap[];
  signals: ActivityAnswer['signals'] | ExitAnswer['signals'];
  evidence: Evidence[];
  coverage: PublicCoverage;
  context: ActivityContext | ExitContext;
  methodologyVersion: string;
  /** False when the stored answer was made under an older methodology version. */
  current: boolean;
  /** True when it was made by this request or within CHECK_FRESH_MINUTES. */
  fresh: boolean;
  /** Why a stored answer is shown instead of a new one: a cap, a pause, CoinGecko unreachable. */
  notice?: { code: string; message: string };
}

/** Every refusal or error the route returns: `{ error, message }`, the message written for a visitor. */
export interface CheckProblem {
  error: string;
  message: string;
}
