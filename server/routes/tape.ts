// Today's tape over HTTP (architecture.md, How Today's tape flows).
//
//   GET /api/cron/tape   the daily job, called by Vercel Cron with `Authorization: Bearer $CRON_SECRET`
//   GET /api/tape/latest the newest stored tape
//   GET /api/tape/:date  a stored day's tape, `YYYY-MM-DD` (UTC), not after today
//
// The reads make no CoinGecko call and are cached at Vercel's CDN, so a visit to the tape keeps the
// database asleep. CRON_SECRET is read here and nowhere else, and never appears in a response or a log.
import { createHash, timingSafeEqual } from 'node:crypto';
import { utcDay } from '../caps.js';
import type { Db } from '../db/client.js';
import { json, problem } from '../http.js';
import { readTape, runTape, type TapeDeps } from '../tape.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Shorter than this, a configured CRON_SECRET is treated as unset (Vercel suggests 16 or more characters). */
const SECRET_MIN_CHARS = 16;

/** The CDN keeps today's tape 10 minutes (the retry can still add to it) and a finished past day a day. */
export const TAPE_CACHE = {
  current: 'public, max-age=0, s-maxage=600, stale-while-revalidate=60',
  past: 'public, max-age=0, s-maxage=86400, stale-while-revalidate=3600',
} as const;

export const TAPE_MESSAGES = {
  bad_date: 'A tape date is a UTC day written YYYY-MM-DD, not after today.',
  no_tape: 'There is no tape for that day.',
  unavailable: "Today's tape isn't available right now. Try again later.",
} as const;

/** The cron secret, from the server's environment (Vercel sets it on the project). */
export const cronSecret = (): string | undefined => process.env.CRON_SECRET;

const digest = (text: string) => createHash('sha256').update(text, 'utf8').digest();

/** True when the request carries `Bearer <secret>`, compared in constant time; false when no secret is set. */
export function cronAuthorized(request: Request, secret: string | undefined): boolean {
  if (!secret || secret.length < SECRET_MIN_CHARS) return false;
  const given = request.headers.get('authorization') ?? '';
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`));
}

export async function cronTapeRoute(request: Request, deps: TapeDeps & { secret: string | undefined }): Promise<Response> {
  // Vercel Cron sends GET. Authorization comes first, so nothing else is said to an unknown caller.
  if (!cronAuthorized(request, deps.secret)) return problem(401, 'unauthorized', 'This route is for the scheduled job only.');
  if (request.method !== 'GET') return problem(405, 'method_not_allowed', 'Only GET is allowed here.');
  const run = await runTape(deps);
  console.log(JSON.stringify({ tape: run.day, state: run.state, entries: run.entries, checked: run.checked, ran: run.ran, calls: run.calls }));
  return json(run);
}

/** A real calendar day: 2026-02-30 is not one. */
export function isDay(text: string): boolean {
  if (!DATE_RE.test(text)) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text;
}

export async function tapeRoute(request: Request, day: string, deps: { db: Db; now: () => Date }): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return problem(405, 'method_not_allowed', 'Only GET is allowed here.');
  const now = deps.now();
  const today = utcDay(now);
  if (day !== 'latest' && (!isDay(day) || day > today)) return problem(400, 'bad_date', TAPE_MESSAGES.bad_date);

  const tape = await readTape(deps.db, day, now);
  if (!tape) {
    // A day with no tape yet may get one at the next run: cache the answer only briefly.
    return json({ error: 'no_tape', message: TAPE_MESSAGES.no_tape }, 404, { 'cache-control': 'public, max-age=0, s-maxage=60' });
  }
  // A past day asked for by date is settled; 'latest' changes when the next tape starts.
  const settled = day !== 'latest' && tape.day < today && tape.state !== 'running';
  return json(tape, 200, { 'cache-control': settled ? TAPE_CACHE.past : TAPE_CACHE.current });
}
