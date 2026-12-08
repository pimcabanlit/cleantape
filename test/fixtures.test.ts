// Every recording under test/fixtures/validation/ is complete, parses, and holds nothing key-like.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join('test', 'fixtures', 'validation');
const folders = readdirSync(ROOT).filter((name) => statSync(join(ROOT, name)).isDirectory());
const listed: { folder: string; mint: string }[] = JSON.parse(readFileSync(join('scripts', 'validation-tokens.json'), 'utf8')).tokens;

describe('validation recordings', () => {
  it('has the drained pools recorded on Dec 8', () => {
    expect(folders).toEqual(expect.arrayContaining(['QI-lookalike-6S1K', 'QRL-7zob', 'FEPE-ECCn', 'QUANTONK-12YJ']));
  });

  for (const folder of folders) {
    describe(folder, () => {
      const recording = JSON.parse(readFileSync(join(ROOT, folder, 'recording.json'), 'utf8'));

      it('lists a file for every call, and every file parses', () => {
        expect(recording.calls.length).toBeGreaterThanOrEqual(8);
        for (const call of recording.calls) {
          const path = join(ROOT, folder, call.file);
          expect(existsSync(path), call.file).toBe(true);
          expect(() => JSON.parse(readFileSync(path, 'utf8'))).not.toThrow();
        }
      });

      it('names the folder after its mint', () => {
        expect(folder.endsWith(`-${recording.mint.slice(0, 4)}`)).toBe(true);
      });

      it('holds nothing shaped like a key and no request header', () => {
        for (const file of readdirSync(join(ROOT, folder))) {
          const text = readFileSync(join(ROOT, folder, file), 'utf8');
          expect(text, file).not.toMatch(/CG-[A-Za-z0-9]{16,}/);
          expect(text.toLowerCase(), file).not.toContain('x-cg-pro-api-key');
        }
      });
    });
  }

  it('lists each token to record once, with a folder named after its mint', () => {
    expect(new Set(listed.map((t) => t.folder)).size).toBe(listed.length);
    for (const t of listed) expect(t.folder.endsWith(`-${t.mint.slice(0, 4)}`), t.folder).toBe(true);
  });
});
