// The daily caps in usage_counters (data dictionary, "Caps and the cost guard") and the words a visitor
// reads at each one. A claim is one conditional upsert, so two requests can't both take the last one.
import { and, eq, lt, sql } from 'drizzle-orm';
import type { Db } from './db/client.js';
import { usageCounters } from './db/schema.js';

/** The UTC date, the "day" of every cap and tape. */
export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export type CapKey = `check:visitor:${string}` | 'check:all' | `wallet:visitor:${string}` | 'tape' | `tape:run:${number}`;

/** Takes one from today's allowance under `key`. False when `cap` is already reached (or is 0). */
export async function claim(db: Db, key: CapKey, cap: number, now: Date): Promise<boolean> {
  if (cap < 1) return false;
  const rows = await db
    .insert(usageCounters)
    .values({ day: utcDay(now), key, count: 1 })
    .onConflictDoUpdate({
      target: [usageCounters.day, usageCounters.key],
      set: { count: sql`${usageCounters.count} + 1` },
      setWhere: sql`${usageCounters.count} < ${cap}`,
    })
    .returning({ count: usageCounters.count });
  return rows.length === 1;
}

/** Gives one back, for a check that found no token (it cost a call or two, not a check). */
export async function giveBack(db: Db, key: CapKey, now: Date): Promise<void> {
  await db
    .update(usageCounters)
    .set({ count: sql`greatest(${usageCounters.count} - 1, 0)` })
    .where(and(eq(usageCounters.day, utcDay(now)), eq(usageCounters.key, key)));
}

/** Deletes counters older than 2 days (the tape job's housekeeping). */
export async function pruneCounters(db: Db, now: Date): Promise<void> {
  const cutoff = utcDay(new Date(now.getTime() - 2 * 86_400_000));
  await db.delete(usageCounters).where(lt(usageCounters.day, cutoff));
}

export type Refusal =
  | 'visitor_checks'
  | 'site_checks'
  | 'visitor_wallets'
  | 'per_minute'
  | 'per_month'
  | 'checks_off'
  | 'key_unset'
  | 'key_ended'
  | 'tape_calls';

/** The words a visitor reads at each guard (data dictionary, "Caps and the cost guard"). */
export const REFUSAL_MESSAGE: Record<Refusal, string> = {
  visitor_checks:
    "You've used today's live checks. Tokens on Today's tape and tokens checked recently still open. Try again tomorrow.",
  site_checks:
    "Today's live checks are used up across the site. Tokens on Today's tape and tokens checked recently still open.",
  visitor_wallets: "You've used today's wallet checks. Try again tomorrow, or open the sample wallet.",
  per_minute: 'CleanTape is busy. Try again in a minute.',
  per_month:
    'Live checks are paused for the rest of the month to keep the site up. Stored checks and tapes still open.',
  checks_off: 'Live checks are paused. Stored checks and tapes still open.',
  key_unset: 'Live checks are paused. Stored checks and tapes still open.',
  key_ended: 'Live checks ended with the hackathon on Dec 31. This is the last check, made on <date>.',
  tape_calls: "Today's tape has used its calls; the rest of its tokens wait for tomorrow.",
};
