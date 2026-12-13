// The Method page's scorecard words (shared/scorecard.ts). Pure functions, so every sentence is tested.
import type { Score, ScorecardRow } from '../../shared/scorecard';
import { scorecardTotals } from '../../shared/scorecard';
import type { Answer } from '../theme/theme';
import { CONFIDENCE_WORDS, LABELS } from '../check/words';

/** `mixed, low` → the label's words and colour, and the confidence's words. */
export function said(got: string): { words: string; answer: Answer | null; confidence: string } {
  const [label = '', confidence = ''] = got.split(', ');
  const key = label === 'few wallets' ? 'few_wallets' : label;
  const known = LABELS[key];
  return {
    words: known?.words ?? 'No label',
    answer: known?.answer ?? null,
    confidence: CONFIDENCE_WORDS[confidence as keyof typeof CONFIDENCE_WORDS] ?? confidence,
  };
}

export const VERDICT: Record<Score, { mark: string; words: string }> = {
  right: { mark: '✓', words: 'Right' },
  unclear: { mark: '?', words: 'Unclear' },
  wrong: { mark: '✗', words: 'Missed' },
};

/** "14 of 17 answers right", the scorecard's title. */
export function scorecardTitle(rows?: ScorecardRow[]): string {
  const t = scorecardTotals(rows);
  return `${t.right} of ${t.scored} answers right`;
}

/** The totals as figures beside the title: right, missed and unclear, the misses never hidden. */
export function scorecardFigures(rows?: ScorecardRow[]): { value: string; label: string }[] {
  const t = scorecardTotals(rows);
  return [
    { value: String(t.right), label: 'answers right' },
    { value: String(t.wrong), label: 'missed' },
    { value: String(t.unclear), label: 'unclear' },
  ];
}

/** The line under the title: the misses counted, never hidden. */
export function scorecardLine(rows?: ScorecardRow[]): string {
  const t = scorecardTotals(rows);
  const misses = [t.wrong ? `${t.wrong} missed` : '', t.unclear ? `${t.unclear} unclear` : ''].filter(Boolean).join(' and ');
  return `${t.tokens} Solana tokens with known stories: pulled liquidity, micro-trades, bots, and deep markets that must not raise an alarm. Each expectation was written on Dec 6, before CleanTape computed anything, then scored on recordings of CoinGecko's data.${misses ? ` ${misses[0]!.toUpperCase()}${misses.slice(1)}, each with the reason.` : ''}`;
}
