// The Solana memo that records one forward-test lock (docs/forward-test.md, Locks on Solana). It carries
// the lock's day and the SHA-256 of its file, so anyone can hash forward-test/<day>.json and compare it
// with a memo whose time on the chain comes before the lock's grading window ends.
export const LOCK_FILE = /^\d{4}-\d{2}-\d{2}$/;

/** The memo's text, ASCII only, well under the Memo program's limit. */
export function lockMemo(day: string, sha256: string): string {
  if (!LOCK_FILE.test(day)) throw new Error(`not a lock day: ${day}`);
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error('not a SHA-256 in hex');
  return `CleanTape forward test lock ${day} sha256 ${sha256} github.com/pimcabanlit/cleantape/blob/main/forward-test/${day}.json`;
}

/** The SHA-256 of a lock file's exact text, in hex (the browser's and Node's Web Crypto). */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const solscanTx = (signature: string) => `https://solscan.io/tx/${signature}`;
