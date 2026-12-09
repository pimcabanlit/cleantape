// Share cards and share links (build plan, Phase 4, task 4; architecture.md, Share cards). Everything here
// reads stored answers and tapes only: no CoinGecko call, no cap to claim, nothing written.
//
//   GET /api/card/token/:mint   the check's card, a 1200 × 630 PNG
//   GET /api/card/tape/:day     the day's tape card
//   GET /s/token/:mint          a small page with the card's Open Graph tags, sending visitors to /token/:mint
//   GET /s/tape/:day            the same for /tape/:day
import { checkFindingText } from '../../src/check/words.js';
import { findingText, tapeFinding } from '../../src/tape/words.js';
import type { CheckView } from '../../shared/check.js';
import { postText, tapeCardPath, tokenCardPath } from '../../shared/share.js';
import { isAddress } from '../../shared/validate.js';
import { renderCard, tapeCard, tokenCard } from '../card.js';
import { utcDay } from '../caps.js';
import type { Db } from '../db/client.js';
import { problem } from '../http.js';
import { latestRow, view } from '../store.js';
import { readTape } from '../tape.js';
import { isDay, TAPE_MESSAGES } from './tape.js';

/**
 * A check's card can change when the token is checked again (CHECK_FRESH_MINUTES), so the CDN keeps it 15
 * minutes; a share link asks for it with `?v=<made at>`, so a new check gets a new image. A settled past
 * tape's card keeps a day.
 */
export const CARD_CACHE = {
  current: 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
  past: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600',
  page: 'public, max-age=0, s-maxage=300, stale-while-revalidate=60',
  /** A link with nothing to draw yet (no check, no tape): kept briefly, so a check made just after shows its card. */
  empty: 'public, max-age=0, s-maxage=30',
} as const;

export const SHARE_MESSAGES = {
  bad_mint: "That isn't a Solana mint address.",
  not_checked: "This token hasn't been checked yet. Open its page to check it.",
} as const;

/**
 * A card is drawn only at its one versioned URL: any other query (none, an old version, anything added)
 * is sent there, so varying the query can't make the function draw the same card again and again.
 */
function canonical(request: Request, path: string, madeAt: string): Response | null {
  const want = `?v=${Date.parse(madeAt)}`;
  if (new URL(request.url).search === want) return null;
  return new Response(null, { status: 307, headers: { location: `${path}${want}`, 'cache-control': CARD_CACHE.page } });
}

const isGet = (r: Request) => r.method === 'GET' || r.method === 'HEAD';
const notGet = () => problem(405, 'method_not_allowed', 'Only GET is allowed here.');

function png(body: Uint8Array<ArrayBuffer>, cache: string): Response {
  return new Response(body, { headers: { 'content-type': 'image/png', 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
}

async function checkViews(db: Db, mint: string) {
  const [a, e] = await Promise.all([latestRow(db, mint, 'activity'), latestRow(db, mint, 'exit')]);
  return { activity: a && view(a, false), exit: e && view(e, false) };
}

const lastMade = (...views: (CheckView | undefined)[]) =>
  views
    .map((v) => v?.madeAt)
    .filter((t): t is string => !!t)
    .sort()
    .at(-1);

export async function tokenCardRoute(request: Request, mint: string, deps: { db: Db }): Promise<Response> {
  if (!isGet(request)) return notGet();
  if (!isAddress(mint)) return problem(400, 'bad_mint', SHARE_MESSAGES.bad_mint);
  const { activity, exit } = await checkViews(deps.db, mint);
  if (!activity && !exit) return problem(404, 'not_checked', SHARE_MESSAGES.not_checked);
  const moved = canonical(request, tokenCardPath(mint), lastMade(activity, exit)!);
  if (moved) return moved;
  return png(await renderCard(tokenCard(activity, exit, mint)), CARD_CACHE.current);
}

export async function tapeCardRoute(request: Request, day: string, deps: { db: Db; now: () => Date }): Promise<Response> {
  if (!isGet(request)) return notGet();
  const now = deps.now();
  const today = utcDay(now);
  if (!isDay(day) || day > today) return problem(400, 'bad_date', TAPE_MESSAGES.bad_date);
  const tape = await readTape(deps.db, day, now);
  if (!tape || tape.state === 'failed') return problem(404, 'no_tape', TAPE_MESSAGES.no_tape);
  const moved = canonical(request, tapeCardPath(day), tape.finishedAt ?? tape.startedAt);
  if (moved) return moved;
  const settled = tape.day < today && tape.state !== 'running';
  return png(await renderCard(tapeCard(tape)), settled ? CARD_CACHE.past : CARD_CACHE.current);
}

/** Text for an HTML attribute or element: every character that could end one is escaped. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
}

interface SharePage {
  title: string;
  description: string;
  /** The page a visitor is sent to, a path on this site. */
  target: string;
  /** The card's path with its version, or null when there is nothing to draw yet. */
  image: string | null;
}

function sharePage(origin: string, page: SharePage): Response {
  const e = escapeHtml;
  const url = `${origin}${page.target}`;
  const image = page.image ? `${origin}${page.image}` : null;
  const tags = [
    `<meta name="description" content="${e(page.description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="CleanTape">`,
    `<meta property="og:title" content="${e(page.title)}">`,
    `<meta property="og:description" content="${e(page.description)}">`,
    `<meta property="og:url" content="${e(url)}">`,
    ...(image
      ? [
          `<meta property="og:image" content="${e(image)}">`,
          `<meta property="og:image:type" content="image/png">`,
          `<meta property="og:image:width" content="1200">`,
          `<meta property="og:image:height" content="630">`,
          `<meta property="og:image:alt" content="${e(page.title)}">`,
          `<meta name="twitter:card" content="summary_large_image">`,
          `<meta name="twitter:image" content="${e(image)}">`,
        ]
      : [`<meta name="twitter:card" content="summary">`]),
    `<meta name="twitter:title" content="${e(page.title)}">`,
    `<meta name="twitter:description" content="${e(page.description)}">`,
    `<link rel="canonical" href="${e(url)}">`,
    // Crawlers read the tags above; a visitor is sent on at once, with no script.
    `<meta http-equiv="refresh" content="0; url=${e(page.target)}">`,
  ];
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(page.title)}</title>
${tags.join('\n')}
</head>
<body>
<p><a href="${e(page.target)}">Open it on CleanTape</a></p>
</body>
</html>
`;
  const cache = image ? CARD_CACHE.page : CARD_CACHE.empty;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache } });
}

const versioned = (path: string, madeAt: string | undefined) => (madeAt ? `${path}?v=${Date.parse(madeAt)}` : path);

export async function tokenShareRoute(request: Request, mint: string, deps: { db: Db }): Promise<Response> {
  if (!isGet(request)) return notGet();
  if (!isAddress(mint)) return problem(400, 'bad_mint', SHARE_MESSAGES.bad_mint);
  const { activity, exit } = await checkViews(deps.db, mint);
  const checked = !!(activity || exit);
  const finding = checked ? checkFindingText(activity, exit, mint) : 'A CleanTape token check';
  return sharePage(new URL(request.url).origin, {
    title: finding,
    description: postText('Who is trading this Solana token, and could its pools absorb the big holders leaving?'),
    target: `/token/${mint}`,
    image: checked ? versioned(tokenCardPath(mint), lastMade(activity, exit)) : null,
  });
}

export async function tapeShareRoute(request: Request, day: string, deps: { db: Db; now: () => Date }): Promise<Response> {
  if (!isGet(request)) return notGet();
  const now = deps.now();
  if (!isDay(day) || day > utcDay(now)) return problem(400, 'bad_date', TAPE_MESSAGES.bad_date);
  const tape = await readTape(deps.db, day, now);
  const drawn = tape && tape.state !== 'failed' ? tape : null;
  return sharePage(new URL(request.url).origin, {
    title: drawn ? findingText(tapeFinding(drawn)) : 'CleanTape: the day’s trending Solana tokens',
    description: postText('The day’s trending Solana tokens, checked for who is trading them and whether their pools could absorb the big holders leaving'),
    target: `/tape/${day}`,
    image: drawn ? versioned(tapeCardPath(day), drawn.finishedAt ?? drawn.startedAt) : null,
  });
}
