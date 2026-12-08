// The browser bundle can't hold a secret: no VITE_ variable names one, and no code under src/ reads a
// server-side variable or names CoinGecko's API host (CLAUDE.md, "Never leak the API key").
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

const browserFiles = [...files('src'), ...files('shared'), 'index.html'];
const SERVER_ONLY = /process\.env|COINGECKO_API_KEY|DATABASE_URL|CRON_SECRET|pro-api\.coingecko\.com|coingecko-typescript/;

describe('secrets stay on the server', () => {
  it('no browser file reads a server variable or calls CoinGecko', () => {
    const hits = browserFiles.filter((file) => SERVER_ONLY.test(readFileSync(file, 'utf8')));
    expect(hits).toEqual([]);
  });

  it('no VITE_ variable is declared anywhere', () => {
    const declared = readFileSync('env.example', 'utf8')
      .split('\n')
      .filter((line) => /^\s*VITE_/.test(line));
    expect(declared).toEqual([]);
    const used = browserFiles.filter((file) => /import\.meta\.env\.VITE_/.test(readFileSync(file, 'utf8')));
    expect(used).toEqual([]);
  });

  it('env.example has names only, no values', () => {
    const withValues = readFileSync('env.example', 'utf8')
      .split('\n')
      .filter((line) => /^[A-Z_]+=.+/.test(line.trim()));
    expect(withValues).toEqual([]);
  });
});
