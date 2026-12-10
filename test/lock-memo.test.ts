// The Solana memo that records each forward-test lock (docs/forward-test.md, Locks on Solana).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCK_FILE, lockMemo, sha256Hex, solscanTx } from '../shared/lock-memo';

const locks = readdirSync('forward-test')
  .filter((f) => LOCK_FILE.test(f.replace(/\.json$/, '')))
  .map((f) => ({ day: f.replace(/\.json$/, ''), text: readFileSync(join('forward-test', f), 'utf8') }));
const doc = readFileSync(join('docs', 'forward-test.md'), 'utf8');

describe('the lock memos', () => {
  it('hash each lock file as Node does, and the doc pins that hash', async () => {
    expect(locks.length).toBeGreaterThanOrEqual(2);
    for (const l of locks) {
      const hash = await sha256Hex(l.text);
      expect(hash).toBe(createHash('sha256').update(l.text).digest('hex'));
      expect(doc).toContain(hash);
    }
  });

  it('name the day, the hash and the file, in ASCII well under the Memo program’s limit', async () => {
    const l = locks[0]!;
    const hash = await sha256Hex(l.text);
    const memo = lockMemo(l.day, hash);
    expect(memo).toBe(`CleanTape forward test lock ${l.day} sha256 ${hash} github.com/pimcabanlit/cleantape/blob/main/forward-test/${l.day}.json`);
    expect(/^[\x20-\x7e]+$/.test(memo)).toBe(true);
    expect(new TextEncoder().encode(memo).length).toBeLessThan(566);
  });

  it('refuse anything but a lock day and a hex SHA-256', () => {
    expect(() => lockMemo('result', 'a'.repeat(64))).toThrow();
    expect(() => lockMemo('2026-12-09', 'not a hash')).toThrow();
    expect(solscanTx('abc')).toBe('https://solscan.io/tx/abc');
  });

  it('keep the signing page out of the site: its route exists only in Vite’s dev mode', () => {
    const app = readFileSync(join('src', 'App.tsx'), 'utf8');
    expect(app).toMatch(/import\.meta\.env\.DEV\s*\?\s*\[\{ path: '\/dev\/lock-memo'/);
    for (const file of ['src/main.tsx', 'src/App.tsx']) expect(readFileSync(file, 'utf8')).not.toMatch(/from '\.\/dev\//);
  });
});
