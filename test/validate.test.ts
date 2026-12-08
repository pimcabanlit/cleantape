import { describe, expect, it } from 'vitest';
import { cleanSearch, isAddress, SEARCH_MAX_CHARS, shortAddress } from '../shared/validate';

describe('isAddress', () => {
  it('takes a Solana mint', () => {
    expect(isAddress('So11111111111111111111111111111111111111112')).toBe(true);
  });
  it('refuses base58 look-alikes and wrong lengths', () => {
    expect(isAddress('0OIl'.padEnd(40, '1'))).toBe(false);
    expect(isAddress('1'.repeat(31))).toBe(false);
    expect(isAddress('1'.repeat(45))).toBe(false);
    expect(isAddress(' So11111111111111111111111111111111111111112')).toBe(false);
  });
});

describe('cleanSearch', () => {
  it('trims and keeps a normal query', () => {
    expect(cleanSearch('  bonk ')).toBe('bonk');
  });
  it('refuses empty, too long and control characters', () => {
    expect(cleanSearch('   ')).toBeNull();
    expect(cleanSearch('a'.repeat(SEARCH_MAX_CHARS + 1))).toBeNull();
    expect(cleanSearch('bo\u0000nk')).toBeNull();
  });
});

describe('shortAddress', () => {
  it('keeps the ends', () => {
    expect(shortAddress('So11111111111111111111111111111111111111112')).toMatch(/^So11.*1112$/);
  });
});
