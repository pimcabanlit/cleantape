// The thresholds in code equal methodology.md's Thresholds table, and the activity signals' names and
// formulas equal its activity table word for word.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTIVITY_SIGNALS } from '../server/checks/activity';
import { EXIT_SIGNALS } from '../server/checks/exit';
import * as thresholds from '../server/thresholds';

const doc = readFileSync('docs/methodology.md', 'utf8');

/** The text from the first heading `level + heading` to the next heading of the same level. */
function section(heading: string, level = '## '): string {
  const start = doc.indexOf(`\n${level}${heading}\n`);
  expect(start, heading).toBeGreaterThan(-1);
  const end = doc.indexOf(`\n${level}`, start + 1);
  return doc.slice(start + 1, end === -1 ? undefined : end);
}

const tableRows = (text: string) =>
  text
    .split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| ---'))
    .slice(1)
    .map((l) => l.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim()));

/** "$10k" → 10000, "70%" → 0.7, "15 minutes" → 15, "10×" → 10, "0.5" → 0.5. */
function parseValue(text: string): number {
  const t = text.trim();
  const m = /^\$?([\d.,]+)(k)?(%|×)?(?: [a-z]+)?$/.exec(t);
  if (!m) throw new Error(`can't read "${t}"`);
  let n = Number(m[1]!.replace(/,/g, ''));
  if (m[2]) n *= 1_000;
  if (m[3] === '%') n /= 100;
  return n;
}

describe('thresholds', () => {
  const rows = tableRows(section('Thresholds'));
  const fromDoc = new Map<string, number>();
  for (const [names, values] of rows) {
    const ns = names!.split(', ').map((n) => n.replace(/`/g, ''));
    const vs = values!.split(', ');
    expect(vs.length, names).toBe(ns.length);
    ns.forEach((n, i) => fromDoc.set(n, parseValue(vs[i]!)));
  }

  it('lists every threshold in code, with the same value', () => {
    const inCode = Object.entries(thresholds).filter(([k]) => k.startsWith('T_'));
    expect(new Set(fromDoc.keys())).toEqual(new Set(inCode.map(([k]) => k)));
    for (const [name, value] of inCode) expect(value, name).toBeCloseTo(fromDoc.get(name)!, 10);
  });

  it('has a methodology version', () => {
    expect(thresholds.METHODOLOGY_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
  });
});

describe('activity signals', () => {
  it('match the methodology table word for word', () => {
    const table = section('Signals', '### ');
    const rows = tableRows(table).filter((r) => /^A\d$/.test(r[0]!));
    expect(rows.map((r) => r[0])).toEqual(Object.keys(ACTIVITY_SIGNALS));
    for (const [id, name, formula] of rows) {
      const s = ACTIVITY_SIGNALS[id as keyof typeof ACTIVITY_SIGNALS];
      expect(name, id).toBe(s.name);
      expect(formula, id).toBe(s.formula);
    }
  });
});

describe('exit signals', () => {
  it('match the methodology table word for word', () => {
    const exit = doc.slice(doc.indexOf('\n## The exit answer'));
    const rows = tableRows(exit.slice(0, exit.indexOf('\n### Rules'))).filter((r) => /^E\d$/.test(r[0]!));
    expect(rows.map((r) => r[0])).toEqual(Object.keys(EXIT_SIGNALS));
    for (const [id, name, formula] of rows) {
      const s = EXIT_SIGNALS[id as keyof typeof EXIT_SIGNALS];
      expect(name, id).toBe(s.name);
      expect(formula, id).toBe(s.formula);
    }
  });
});
