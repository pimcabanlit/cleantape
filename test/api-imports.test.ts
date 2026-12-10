// The Vercel function runs the server's files as Node ES modules, unbundled, so every relative import it
// reaches at run time must name its file with `.js`. Vite and Vitest resolve an import without one, so only
// this walk catches it (Dec 10: an extensionless import in src/check/words.ts took every /api route down).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Value imports and re-exports (not `import type`), with the module they name. */
const IMPORT = /^\s*(?:import|export)\s+(?!type\s)(?:[^'";]*?\sfrom\s+)?['"](\.{1,2}\/[^'"]+)['"]/gm;

function walk(entry: string) {
  const seen = new Set<string>();
  const missing: string[] = [];
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const spec = m[1]!;
      if (spec.endsWith('.json')) continue;
      if (!spec.endsWith('.js')) {
        missing.push(`${file.replace(`${process.cwd()}/`, '')} imports ${spec}`);
        continue;
      }
      const base = resolve(dirname(file), spec.slice(0, -3));
      const target = ['.ts', '.tsx', '.js'].map((ext) => base + ext).find((p) => existsSync(p));
      if (target) visit(target);
    }
  };
  visit(resolve(entry));
  return { seen, missing };
}

describe('the function’s imports', () => {
  it('name every file it reaches at run time with .js', () => {
    const { seen, missing } = walk('api/index.ts');
    expect(seen.size).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  it('would catch an import without .js', () => {
    expect([...`import { T_spread } from '../../server/thresholds';`.matchAll(IMPORT)].map((m) => m[1])).toEqual(['../../server/thresholds']);
    expect([...`import type { A } from '../a';`.matchAll(IMPORT)]).toEqual([]);
  });
});
