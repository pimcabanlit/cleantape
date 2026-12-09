// What GET /api/tape/:date returns (server/tape.ts readTape), for the tape page.
import type { CheckView } from './check.js';

/** One answer as a tape row needs it: a check's view without its evidence and coverage. */
export type TapeAnswer = Pick<
  CheckView,
  'answer' | 'label' | 'lines' | 'confidence' | 'gaps' | 'signals' | 'context' | 'state' | 'madeAt' | 'methodologyVersion' | 'pool'
>;

export interface TapeRow {
  mint: string;
  /** Its place in that day's trending pools. */
  rank: number;
  /** The trending pool, with its DEX's name (untrusted), 24-hour volume and trades as CoinGecko listed them. */
  pool: string;
  dex: string | null;
  volume24hUsd: number | null;
  trades24h: number | null;
  state: 'pending' | 'checked' | 'skipped';
  /** Name and symbol as stored with the answers: untrusted, shown as text. */
  token: { name: string | null; symbol: string | null };
  activity: TapeAnswer | null;
  exit: TapeAnswer | null;
}

export interface TapeView {
  day: string;
  state: 'running' | 'done' | 'partial' | 'failed';
  startedAt: string;
  finishedAt: string | null;
  entries: number;
  checked: number;
  /** Ranked by how concentrated the trading is: few wallets first, then mixed, spread, no answer; then the top-5 share. */
  rows: TapeRow[];
  /** Every day with a tape, newest first, for the links to past tapes. */
  days: string[];
}
