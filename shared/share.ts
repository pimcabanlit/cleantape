// Share links and the copy-ready X post (build plan, Phase 4, task 4). A share link is a small page under
// /s/ that carries the card's Open Graph tags and sends a visitor on to the check or the tape; the card
// image is drawn from stored answers only (server/routes/share.ts), never from a new CoinGecko call.

export const tokenSharePath = (mint: string) => `/s/token/${mint}`;
export const tapeSharePath = (day: string) => `/s/tape/${day}`;
export const tokenCardPath = (mint: string) => `/api/card/token/${mint}`;
export const tapeCardPath = (day: string) => `/api/card/tape/${day}`;

/** The attribution and the disclaimer every shared text carries (CLAUDE.md, Guardrails). */
export const SHARE_FOOT = "Data by CoinGecko API. Labels are CleanTape's own, not financial advice.";

/** The post's text: the finding as the page states it, then the attribution and the disclaimer. */
export function postText(finding: string): string {
  const said = finding.replace(/[.\s]+$/, '');
  return `${said}${/[?!]$/.test(said) ? '' : '.'} ${SHARE_FOOT}`;
}

/** X's post intent: opens X with the text and link filled in; nothing is posted until the visitor does. */
export function xPostUrl(text: string, url: string): string {
  const u = new URL('https://x.com/intent/post');
  u.searchParams.set('text', text);
  u.searchParams.set('url', url);
  return u.toString();
}
