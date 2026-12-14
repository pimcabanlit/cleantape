// The forward test's words (docs/forward-test.md, forward-test/result.json). Pure functions, so every
// sentence is tested, and the result is said in plain words whatever it shows.
import type { ForwardFile } from '../../shared/forward-files';
import { COUNTED_DAYS } from '../../shared/forward-files';
import { ALPHA, PERMUTATIONS, WINDOW_HOURS } from '../../shared/forward-test';

const LEFT_OUT: Record<string, string> = {
  no_exit_ratio: 'no exit ratio',
  no_start: 'no price at the start',
  no_end: 'no price at the end',
  unreadable: "its prices couldn't be read",
};

/** "Dec 9" from "2026-12-09". */
export function shortDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** "Dec 9 and Dec 10", "Dec 9, Dec 10 and Dec 11". */
function joined(items: string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

const pct = (n: number, of: number) => `${Math.round((n / of) * 100)}%`;
const signed = (x: number) => `${x < 0 ? '−' : '+'}${Math.abs(Math.round(x * 100))}%`;

export function isInterim(r: ForwardFile): boolean {
  return r.graded > 0 && r.daysWaiting.length > 0;
}

/** The section's title: the finding, or that there is none yet. */
export function forwardTitle(r: ForwardFile): string {
  if (r.graded === 0) return 'The forward test: waiting for its first grade';
  const interim = isInterim(r);
  const finding = r.primary.supported
    ? 'higher exit ratios went with bigger falls'
    : r.primary.n < 3
      ? `too few tokens graded to say${interim ? ' yet' : ''}`
      : `no clear link${interim ? ' yet' : ''} between the exit ratio and the fall`;
  return `The forward test${interim ? ' so far' : ''}: ${finding}`;
}

/** What the test is, in one paragraph. */
export function forwardIntro(): string {
  return `Each day's tape is locked in the repository, with a proof anchored in Bitcoin, before anything can happen to its tokens. ${WINDOW_HOURS} hours later, each token is graded on its pool's price, by rules written before the first grade. The test counts the tapes of ${joined(COUNTED_DAYS.map(shortDay))}.`;
}

/** Where the test stands, as figures beside its title. */
export function forwardFigures(r: ForwardFile): { value: string; label: string }[] {
  return [
    { value: `${r.daysGraded.length} of ${COUNTED_DAYS.length}`, label: 'days graded' },
    { value: String(r.graded), label: 'tokens graded' },
    { value: String(WINDOW_HOURS), label: 'hours from lock to grade' },
  ];
}

/** The thin tokens against the rest, in plain words. Null before any grade. */
export function forwardPlain(r: ForwardFile): string | null {
  const { thin, others } = r.secondary;
  if (!thin.n && !others.n) return null;
  const part = (g: { n: number; collapsed: number }, who: string) =>
    `${g.collapsed} of the ${g.n} ${who} (${pct(g.collapsed, g.n)})`;
  const fell = `fell by more than half within ${WINDOW_HOURS} hours`;
  if (!others.n) return `${part(thin, 'tokens called thin')} ${fell}; no token was called tight or deep.`;
  if (!thin.n) return `${part(others, 'tokens called tight or deep')} ${fell}; no token was called thin.`;
  return `${part(thin, 'tokens called thin')} ${fell}, against ${part(others, 'called tight or deep')}.`;
}

/** The primary test's numbers, and what support would have needed. */
export function forwardNumbers(r: ForwardFile): string | null {
  const { n, rho, p } = r.primary;
  if (rho === null || p === null) return null;
  return `The main test: Spearman's correlation between the exit ratio and the ${WINDOW_HOURS}-hour price change is ${rho < 0 ? '−' : ''}${Math.abs(rho).toFixed(2)} across ${n} tokens, with a one-sided p-value of ${p.toFixed(3)} from ${PERMUTATIONS.toLocaleString('en-US')} shuffles. Support needs a negative correlation with a p-value under ${ALPHA}.`;
}

/** The weak secondary comparison, said to be weak. */
export function forwardSecondary(r: ForwardFile): string | null {
  if (r.secondary.p === null) return null;
  return `The thin-against-the-rest comparison has a one-sided Fisher p-value of ${r.secondary.p.toFixed(3)}. With about three times as many thin tokens as others, it is weak.`;
}

/** Which days are graded, and which are still to come. */
export function forwardDays(r: ForwardFile): string {
  const graded = r.daysGraded.length ? `Graded: the tapes of ${joined(r.daysGraded.map(shortDay))}.` : '';
  const waiting = r.daysWaiting.map((w) => shortDay(w.day));
  const rest = waiting.length
    ? ` Still to come: the ${waiting.length > 1 ? 'tapes' : 'tape'} of ${joined(waiting)}, ${waiting.length > 1 ? 'each ' : ''}graded ${WINDOW_HOURS} hours after it was made${r.graded ? ', after which this result is final' : ''}.`
    : ' All three days are graded, so this result is final.';
  return `${graded}${rest}`.trim();
}

/** The tokens left out of the main test, named with why. Symbols are untrusted text, shown as text. */
export function forwardLeftOut(r: ForwardFile): string | null {
  if (!r.left.length) return null;
  const byWhy = new Map<string, string[]>();
  for (const l of r.left) byWhy.set(l.why, [...(byWhy.get(l.why) ?? []), `${l.symbol} (${shortDay(l.day)})`]);
  const parts = [...byWhy].map(([why, names]) => `${joined(names)}: ${LEFT_OUT[why] ?? why}`);
  return `Left out of the main test, as the rules say: ${parts.join('; ')}.`;
}

/** The activity answers, described only. */
export function forwardActivity(r: ForwardFile): string | null {
  const words: Record<string, string> = { few_wallets: 'mostly a few wallets', mixed: 'mixed', spread: 'spread across many traders', null: 'no label' };
  const groups = r.activity.filter((g) => g.medianChange !== null);
  if (!groups.length) return null;
  const parts = groups.map((g) => `${words[String(g.label)]} ${signed(g.medianChange!)} (${g.n} token${g.n === 1 ? '' : 's'})`);
  return `Described only, not tested: the median ${WINDOW_HOURS}-hour change by activity answer: ${parts.join(', ')}.`;
}

/** The front page's one line, once there is a grade. */
export function forwardLine(r: ForwardFile): string | null {
  const plain = forwardPlain(r);
  if (!plain) return null;
  return `Forward test${isInterim(r) ? ' so far' : ''}: ${plain}`;
}
