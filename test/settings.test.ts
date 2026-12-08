import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as limits from '../server/limits';
import { DEFAULTS, readSettings } from '../server/settings';

const doc = readFileSync(new URL('../docs/data-dictionary.md', import.meta.url), 'utf8');
const section = (title: string) => {
  const start = doc.indexOf(`## ${title}`);
  return doc.slice(start, doc.indexOf('\n## ', start + 1));
};

describe('settings', () => {
  it('fall back to the defaults', () => {
    expect(readSettings({})).toEqual(DEFAULTS);
  });

  it('read booleans and whole numbers, and ignore anything else', () => {
    const s = readSettings({
      CHECKS_ON: 'FALSE',
      KEY_ENDED: 'true',
      TAPE_ON: 'nope',
      CG_CALLS_PER_MINUTE_MAX: '100',
      CG_CALLS_PER_MONTH_STOP: '-5',
      CAP_CHECKS_PER_DAY: '0',
      TAPE_SIZE: '1e3',
    });
    expect(s).toMatchObject({
      checksOn: false,
      keyEnded: true,
      tapeOn: true,
      callsPerMinuteMax: 100,
      callsPerMonthStop: DEFAULTS.callsPerMonthStop,
      capChecksPerDay: 0,
      tapeSize: DEFAULTS.tapeSize,
    });
  });

  it("match the data dictionary's defaults", () => {
    const table = section('Settings');
    const row = (name: string) => table.match(new RegExp('\\| `' + name + '` \\| [^|]+\\| `([^`]+)`'))?.[1];
    expect(row('CHECKS_ON')).toBe(String(DEFAULTS.checksOn));
    expect(row('TAPE_ON')).toBe(String(DEFAULTS.tapeOn));
    expect(row('KEY_ENDED')).toBe(String(DEFAULTS.keyEnded));
    expect(row('CG_CALLS_PER_MINUTE_MAX')).toBe(String(DEFAULTS.callsPerMinuteMax));
    expect(row('CG_CALLS_PER_MONTH_STOP')).toBe(String(DEFAULTS.callsPerMonthStop));
    expect(row('CAP_CHECKS_PER_VISITOR_PER_DAY')).toBe(String(DEFAULTS.capChecksPerVisitorPerDay));
    expect(row('CAP_CHECKS_PER_DAY')).toBe(String(DEFAULTS.capChecksPerDay));
    expect(row('CAP_WALLETS_PER_VISITOR_PER_DAY')).toBe(String(DEFAULTS.capWalletsPerVisitorPerDay));
    expect(row('CAP_TAPE_CALLS_PER_DAY')).toBe(String(DEFAULTS.capTapeCallsPerDay));
    expect(row('TAPE_SIZE')).toBe(String(DEFAULTS.tapeSize));
  });
});

describe('limits', () => {
  it("match the data dictionary's Limits table", () => {
    const table = section('Limits');
    const values = new Map<string, string>();
    for (const m of table.matchAll(/^\| ((?:`[A-Z_]+`(?:, )?)+) \| ([^|]+) \|/gm)) {
      const names = [...m[1]!.matchAll(/`([A-Z_]+)`/g)].map((n) => n[1]!);
      const parts = m[2]!.split(',').map((p) => p.trim().replace(/`/g, '').replace(/'/g, ''));
      // "15,000" is one number; "4, 300" are two.
      const joined = names.length === 1 ? [m[2]!.trim().replace(/[`',]/g, '')] : parts;
      names.forEach((name, i) => values.set(name, joined[i]!));
    }
    const ours = limits as unknown as Record<string, unknown>;
    for (const [name, value] of values) {
      if (value === 'all') continue; // TAPES_KEPT_DAYS: nothing to enforce
      expect(String(ours[name]), name).toBe(value);
    }
    expect(values.size).toBeGreaterThanOrEqual(17);
  });

  it("match the data dictionary's Cache times", () => {
    const table = section('Cache times');
    for (const m of table.matchAll(/^\| `([a-zA-Z]+)`[^|]*\| ([^|]+) \|/gm)) {
      const [, endpoint, time] = m as unknown as [string, keyof typeof limits.CACHE_MINUTES, string];
      const minutes = /`CACHE_WALLET_MINUTES` \((\d+)\)/.exec(time)?.[1] ?? /(\d+) minutes/.exec(time)?.[1];
      const hours = /(\d+) hours/.exec(time)?.[1];
      const expected = minutes ? Number(minutes) : Number(hours) * 60;
      expect(limits.CACHE_MINUTES[endpoint], endpoint).toBe(expected);
    }
    const listed = [...table.matchAll(/^\| `([a-zA-Z]+)`/gm)].map((m) => m[1]).sort();
    expect(listed).toEqual([...limits.ENDPOINTS].sort());
  });
});
