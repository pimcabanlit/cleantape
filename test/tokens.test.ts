// The theme's colours must be the ones in docs/look-and-feel.md's Colour table, which is the source of truth.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colour, cssName, field } from '../src/theme/tokens';

const doc = readFileSync(new URL('../docs/look-and-feel.md', import.meta.url), 'utf8');
const section = doc.slice(doc.indexOf('## Colour'), doc.indexOf('\n## ', doc.indexOf('## Colour') + 1));

/** `| \`--name\` | \`value\` ... |` rows of the Colour table. */
const rows = new Map<string, string>();
for (const match of section.matchAll(/^\| `(--[a-z-]+)` \| `([^`]+)`/gm)) rows.set(match[1]!, match[2]!);

describe('colour tokens', () => {
  it('reads the Colour table', () => {
    expect(rows.size).toBeGreaterThanOrEqual(15);
  });

  for (const [key, value] of Object.entries(colour)) {
    it(`${key} matches ${cssName[key as keyof typeof colour]}`, () => {
      expect(rows.get(cssName[key as keyof typeof colour])).toBe(value);
    });
  }

  it('has a token for every colour on the page', () => {
    const ours = new Set([...Object.values(cssName), '--field']);
    expect([...rows.keys()].filter((name) => !ours.has(name))).toEqual([]);
  });

  it('builds the field from the page', () => {
    expect(rows.get('--field')).toBe(field);
  });
});
