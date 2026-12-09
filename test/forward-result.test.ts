// forward-test/result.json is what the locks and the recorded candles give (scripts/forward-result.ts).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeForward, COUNTED_DAYS } from '../shared/forward-files';

const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);

describe('the forward test result', () => {
  it('matches the locks and the recordings (run npx tsx scripts/forward-result.ts after recording)', () => {
    const stored = JSON.parse(readFileSync('forward-test/result.json', 'utf8'));
    expect(stored).toEqual(JSON.parse(JSON.stringify(computeForward(read))));
  });

  it('counts only the three days fixed before any grade', () => {
    expect(COUNTED_DAYS).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
  });
});
