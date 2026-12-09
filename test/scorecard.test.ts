// The Method page's scorecard (shared/scorecard.ts) says what docs/validation.md's Results table says:
// the same tokens, the same answers, the same scores and the same totals. validation.test.ts computes that
// table from the recordings, so the page can't show a result the code doesn't give.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCORECARD, scorecardTotals } from '../shared/scorecard';
import { readRecording, recordingFolders } from './recorded';

const doc = readFileSync('docs/validation.md', 'utf8');
const results = doc.slice(doc.indexOf('\n## Results'));
const rows = results
  .split('\n')
  .filter((l) => /^\| \d+ \|/.test(l))
  .map((l) =>
    l
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .map((c) => c.trim()),
  );
const got = (cell: string) => /`([^`]+)`/.exec(cell)?.[1];
const score = (cell: string, question: 'activity' | 'exit') => new RegExp(`${question} \\*\\*(\\w+)\\*\\*`, 'i').exec(cell)?.[1] ?? null;

describe('the scorecard', () => {
  it('lists the same tokens as validation.md, in order', () => {
    expect(SCORECARD.map((r) => String(r.n))).toEqual(rows.map((r) => r[0]));
  });

  for (const row of rows) {
    it(`#${row[0]} has validation.md's answers and scores`, () => {
      const card = SCORECARD.find((r) => String(r.n) === row[0])!;
      expect(card.activity.got).toBe(got(row[2]!));
      expect(card.exit.got).toBe(got(row[3]!));
      expect(card.activity.score).toBe(score(row[4]!, 'activity'));
      expect(card.exit.score).toBe(score(row[4]!, 'exit'));
      expect(card.why.length).toBeGreaterThan(20);
    });
  }

  it('gives each token a recorded mint and day', () => {
    const recorded = new Map(recordingFolders().map((f) => [readRecording(f).mint, f]));
    for (const r of SCORECARD) {
      expect(recorded.has(r.mint), r.token).toBe(true);
      expect(r.recorded).toMatch(/^2026-12-0[6-9]$/);
    }
  });

  it("matches validation.md's totals", () => {
    const m = /In all: (\d+) of the (\d+) scored answers are right, (\d+) is unclear and (\d+) are wrong/.exec(doc)!;
    expect(m).not.toBeNull();
    const t = scorecardTotals();
    expect([t.right, t.scored, t.unclear, t.wrong]).toEqual(m.slice(1, 5).map(Number));
    expect(t.right + t.unclear + t.wrong).toBe(t.scored);
  });
});
