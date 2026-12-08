// Only server/coingecko.ts may import CoinGecko's SDK or name its API host, and only it and the database
// client read their secrets (CLAUDE.md, "One Coingecko module"; build plan, Phase 2, task 2).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const CODE = /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx|html|json)$/;
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    // Dot files (.mcp.json, .claude/) configure tools, not the app; docs and fixtures are text and data.
    if (name.startsWith('.') || ['node_modules', 'dist', 'docs', 'fixtures'].includes(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : CODE.test(name) ? [path] : [];
  });
}

const THIS_FILE = join('test', 'one-module.test.ts');
const files = walk('.').map((f) => f.replace(/^\.\//, '')).filter((f) => f !== THIS_FILE && f !== 'package-lock.json');
const holding = (pattern: RegExp) => files.filter((f) => pattern.test(readFileSync(f, 'utf8'))).sort();

describe('one CoinGecko module', () => {
  it('walks the code', () => {
    expect(files).toContain(join('server', 'coingecko.ts'));
    expect(files.length).toBeGreaterThan(30);
  });

  it('is the only importer of the SDK', () => {
    const importers = holding(/['"]@coingecko\/coingecko-typescript['"]/).filter((f) => f !== 'package.json');
    expect(importers).toEqual([join('server', 'coingecko.ts')]);
  });

  it("is the only code that names CoinGecko's API host", () => {
    expect(holding(/pro-api\.coingecko\.com|api\.coingecko\.com/)).toEqual([]);
  });

  it('is the only reader of the key', () => {
    expect(holding(/env(\.|\[['"])COINGECKO_API_KEY/)).toEqual([join('server', 'coingecko.ts')]);
  });
});
