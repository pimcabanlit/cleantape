// Input rules from docs/data-dictionary.md (Validation rules), shared by the pages and the routes.

/** A Solana mint or wallet address: base58, 32 to 44 characters. */
export const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export const SEARCH_MAX_CHARS = 64;

export function isAddress(value: string): boolean {
  return ADDRESS_RE.test(value);
}

/** A search query: trimmed, 1 to SEARCH_MAX_CHARS printable characters; otherwise null. */
export function cleanSearch(value: string): string | null {
  const q = value.trim();
  if (q.length < 1 || q.length > SEARCH_MAX_CHARS) return null;
  // Printable only: no control characters (C0, DEL, C1).
  if (/[\u0000-\u001f\u007f-\u009f]/.test(q)) return null;
  return q;
}

/** A short form of an address for rows and titles: the first 4 and last 4 characters. */
export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
}
