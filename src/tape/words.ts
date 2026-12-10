// The words and numbers of the tape page, from a TapeView (shared/tape.ts). Pure functions, so every
// sentence is tested. Each row's lines are the token check's own findings (src/check/words.ts), so a
// token reads the same on the tape and on its check. Labels describe the trading, never the people.
import type { CheckView } from '../../shared/check';
import type { TapeAnswer, TapeRow, TapeView } from '../../shared/tape';
import { shortAddress } from '../../shared/validate.js';
import { activityFinding, exitFinding, LABELS, type Phrase } from '../check/words.js';

/** What the tape calls a token: its symbol, its name, or its short mint. Untrusted text, shown as text. */
export function rowTitle(row: TapeRow): string {
  return row.token.symbol ?? row.token.name ?? shortAddress(row.mint);
}

const asView = (answer: TapeAnswer) => answer as unknown as CheckView;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const phraseText = (p: Phrase) => sentence(`${p.before ?? ''}${p.key}${p.after ?? ''}`);

/** A row's line under each pill: the check's finding, or why there is no answer. */
export function rowLine(row: TapeRow, answer: 'activity' | 'exit', notReached = "The day's check didn't reach it."): string {
  if (row.state === 'skipped') return 'CoinGecko has no Solana token at this address.';
  const a = row[answer];
  if (!a) return notReached;
  return phraseText(answer === 'activity' ? activityFinding(asView(a)) : exitFinding(asView(a)));
}

/** The pill for one answer: its label's words and colour, or a dashed "no answer". */
export function rowPill(row: TapeRow, answer: 'activity' | 'exit') {
  const a = row[answer];
  if (row.state === 'skipped') return { kind: 'none' as const, words: 'Not found' };
  if (!a) return { kind: 'none' as const, words: 'Not checked' };
  const label = a.label ? LABELS[a.label] : undefined;
  if (!label) return { kind: 'none' as const, words: 'No answer' };
  return { kind: 'answer' as const, words: label.words, answer: label.answer };
}

/** When most of the day's exit answers are thin, the label alone doesn't tell the tokens apart: say so and
 * point at each row's multiple. Null when thin is not the majority, or before any exit answer. */
export function thinNote(tape: TapeView): string | null {
  const answered = tape.rows.filter((r) => r.exit?.label);
  const thin = answered.filter((r) => r.exit!.label === 'thin').length;
  if (answered.length === 0 || thin * 2 <= answered.length) return null;
  return "Most of the day's tokens have a thin exit, so the label alone doesn't tell them apart: each row's multiple says how thin.";
}

/** Rows with an answer of each activity label, in the tape's order. */
function byLabel(tape: TapeView, label: string) {
  return tape.rows.filter((r) => r.activity?.label === label);
}

/**
 * The finding as the title (look-and-feel.md, Rules 4), both halves: how many of the day's tokens are
 * traded mostly by a few wallets (else how many are spread across many traders), then how many have a
 * thin exit. Each key phrase is in its answer's colour.
 */
export function tapeFinding(tape: TapeView): Phrase & { lead: string; exit: Phrase | null } {
  const answered = tape.rows.filter((r) => r.activity?.label);
  const lead = `Of ${tape.entries} trending token${tape.entries === 1 ? '' : 's'}, `;
  const exit = exitHalf(tape);
  if (answered.length === 0) {
    return tape.state === 'running'
      ? { lead: '', key: "Today's trending tokens are being checked", answer: null, exit: null }
      : { lead, key: 'none had enough trading data to say who is trading it', answer: null, exit };
  }
  const few = byLabel(tape, 'few_wallets');
  if (few.length > 0) {
    return {
      lead,
      key: few.length === 1 ? `${rowTitle(few[0]!)} is traded mostly by a few wallets` : `${few.length} are traded mostly by a few wallets`,
      answer: 'few',
      exit,
    };
  }
  const spread = byLabel(tape, 'spread');
  if (spread.length === 1) return { lead, key: `only ${rowTitle(spread[0]!)} is traded by many people`, answer: 'spread', exit };
  if (spread.length > 1) return { lead, key: `${spread.length} are traded by many people`, answer: 'spread', exit };
  return { lead, key: 'none is traded by many people', answer: 'mixed', exit };
}

/**
 * The exit half: ", and 11 have a thin exit" (their market buyers hold more than `T_thin` times what the
 * pools could absorb, or the liquidity was pulled), or ", and none has a thin exit". Null while no exit
 * answer is in.
 */
function exitHalf(tape: TapeView): Phrase | null {
  if (tape.state === 'running' || !tape.rows.some((r) => r.exit?.label)) return null;
  const thin = tape.rows.filter((r) => r.exit?.label === 'thin');
  if (thin.length === 0) return { before: ', and ', key: 'none has a thin exit', answer: 'spread' };
  if (thin.length === 1) return { before: ', and ', key: `${rowTitle(thin[0]!)} has a thin exit`, answer: 'few' };
  return { before: ', and ', key: `${thin.length} have a thin exit`, answer: 'few' };
}

/** The title as one string, for the share card and the X post. */
export function findingText(f: Phrase & { lead: string; exit: Phrase | null }): string {
  return `${f.lead}${f.before ?? ''}${f.key}${f.after ?? ''}${f.exit ? `${f.exit.before ?? ''}${f.exit.key}${f.exit.after ?? ''}` : ''}`;
}

/** The 24-hour volume of the day's trending pools, summed; null when none was listed. */
export function totalVolume(tape: TapeView): number | null {
  const values = tape.rows.map((r) => r.volume24hUsd).filter((v): v is number => v !== null);
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
}

/** "Tue, Dec 8, 2026" for a UTC day, read as that calendar day. */
export function dayWords(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "12:17 AM UTC": when the tape was made, in the time zone its day is counted in. */
export function utcTime(iso: string): string {
  return `${new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })} UTC`;
}
