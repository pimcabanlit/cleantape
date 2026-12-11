// The forward test's locks (docs/forward-test.md): each day's calls, copied from production before any
// outcome existed. A lock never changes: its SHA-256 is pinned here and in the doc.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAddress } from '../shared/validate';

const DIR = 'forward-test';
const LOCKS: Record<string, string> = {
  '2026-12-09.json': '4e011cfb4d88401bdad59efe291476171b28f453f1c36005698b55b790881495',
  '2026-12-10.json': 'fe5df8a92f3cc4757b8e3e58b17e521ccc7955ed152fbb97fe9b8d2f5933c2af',
  '2026-12-11.json': '23f636a69f71011f4d02f1a58943c0c97febe7d8508c4aa2ffab1e0c85c19a13',
};
const doc = readFileSync(join('docs', 'forward-test.md'), 'utf8');

describe('the forward test locks', () => {
  const files = readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f));

  it('pins every lock file, here and in the doc', () => {
    expect(files.sort()).toEqual(Object.keys(LOCKS).sort());
    for (const hash of Object.values(LOCKS)) expect(doc).toContain(hash);
  });

  for (const [file, hash] of Object.entries(LOCKS)) {
    describe(file, () => {
      const text = readFileSync(join(DIR, file), 'utf8');
      const lock = JSON.parse(text);

      it('is unchanged since it was committed', () => {
        expect(createHash('sha256').update(text).digest('hex')).toBe(hash);
      });

      it('holds one day of calls, each token once, graded 72 hours after the tape', () => {
        expect(file).toBe(`${lock.day}.json`);
        const mints = lock.tokens.map((t: { mint: string }) => t.mint);
        expect(new Set(mints).size).toBe(mints.length);
        for (const t of lock.tokens) {
          expect(isAddress(t.mint), t.symbol).toBe(true);
          expect(isAddress(t.pool), t.symbol).toBe(true);
          expect(['few_wallets', 'mixed', 'spread', null]).toContain(t.activity.label);
          expect(['thin', 'tight', 'deep', null]).toContain(t.exit.label);
        }
        const made = Date.parse(lock.tapeMadeAt);
        expect(Date.parse(lock.gradeAfter) - made).toBeGreaterThanOrEqual(72 * 3_600_000);
        expect(Date.parse(lock.gradeAfter) - made).toBeLessThan(73 * 3_600_000);
      });
    });
  }
});
