// Today's tape (architecture.md, How Today's tape flows): once a day the job takes the trending Solana
// pools, keeps the first TAPE_SIZE distinct tokens, checks each one with both answers inside its own
// call allowance and TAPE_BUDGET_MS, and stores the day. A second run the same day resumes the entries
// still pending. The page reads only what is stored here.
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { isAddress } from '../shared/validate.js';
import { claim, pruneCounters, utcDay } from './caps.js';
import { pruneCache, type CoingeckoModule, type TrendingPools } from './coingecko.js';
import { usable } from './checks/common.js';
import { withDeadline } from './checks/gather.js';
import type { Db } from './db/client.js';
import { checks, tapeDays, tapeEntries, usageCounters } from './db/schema.js';
import { CG_CONCURRENCY, TAPE_BUDGET_MS } from './limits.js';
import type { Settings } from './settings.js';
import type { TapeAnswer, TapeRow, TapeView } from '../shared/tape.js';
import { cleanText, isFresh, latestRow, runAnswer, view, type Row } from './store.js';

/** Quote tokens: when a trending pool's base is one of these and its quote isn't, the quote is the token. */
export const QUOTE_MINTS: ReadonlySet<string> = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
]);

/** In-flight calls are cut this long after TAPE_BUDGET_MS, inside Vercel Hobby's 300 seconds. */
const IN_FLIGHT_MS = 40_000;

const mintOf = (id: unknown): string | null => {
  if (typeof id !== 'string' || !id.startsWith('solana_')) return null;
  const mint = id.slice('solana_'.length);
  return isAddress(mint) ? mint : null;
};

/** A trending pool's token and its own figures that day. */
export interface TapePick {
  mint: string;
  pool: string;
  rank: number;
  dex: string | null;
  volume24hUsd: number | null;
  trades24h: number | null;
}

const figure = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Longest DEX name kept; it is untrusted text from CoinGecko. */
const DEX_MAX_CHARS = 32;

/**
 * The day's tokens in trending order: each pool's token (its base, unless the base is a quote token),
 * distinct, leaving out pools of two quote tokens.
 */
export function tapeEntriesFrom(trending: TrendingPools, size: number): TapePick[] {
  const out: TapePick[] = [];
  const seen = new Set<string>();
  const dexNames = new Map<string, unknown>();
  for (const item of (trending as { included?: { id?: unknown; type?: unknown; attributes?: { name?: unknown } }[] }).included ?? []) {
    if (item?.type === 'dex' && typeof item.id === 'string') dexNames.set(item.id, item.attributes?.name);
  }
  for (const pool of trending.data ?? []) {
    if (out.length >= size) break;
    const rel = (pool as unknown as { relationships?: Record<string, { data?: { id?: string } }> }).relationships;
    const base = mintOf(rel?.base_token?.data?.id);
    const quote = mintOf(rel?.quote_token?.data?.id);
    // A pool of two quote tokens (SOL/USDC) has no token for the tape.
    if (base && quote && QUOTE_MINTS.has(base) && QUOTE_MINTS.has(quote)) continue;
    const mint = base && QUOTE_MINTS.has(base) && quote ? quote : base;
    const attrs = pool.attributes as
      | { address?: unknown; volume_usd?: { h24?: unknown }; transactions?: { h24?: { buys?: unknown; sells?: unknown } } }
      | undefined;
    const address = attrs?.address;
    if (!mint || typeof address !== 'string' || !isAddress(address) || seen.has(mint)) continue;
    seen.add(mint);
    const dexId = rel?.dex?.data?.id;
    const buys = figure(attrs?.transactions?.h24?.buys);
    const sells = figure(attrs?.transactions?.h24?.sells);
    out.push({
      mint,
      pool: address,
      rank: out.length + 1,
      dex: cleanText(dexNames.get(dexId ?? '') ?? dexId, DEX_MAX_CHARS),
      volume24hUsd: figure(attrs?.volume_usd?.h24),
      trades24h: buys !== null && sells !== null ? Math.round(buys + sells) : null,
    });
  }
  return out;
}

export interface TapeDeps {
  db: Db;
  settings: Settings;
  /** The module with the tape's own allowance (`usage_counters` key `tape`). */
  cg: () => CoingeckoModule;
  now: () => Date;
  /** Tests only: a shorter time than TAPE_BUDGET_MS. */
  budgetMs?: number;
}

export interface TapeRun {
  day: string;
  state: 'off' | 'running' | 'done' | 'partial' | 'failed';
  entries: number;
  checked: number;
  calls: number;
  /** Entries this run checked. */
  ran: number;
}

/** One answer for a tape entry: a fresh stored one, or a new one stored with source `tape`. */
async function answerFor(db: Db, cg: CoingeckoModule, mint: string, answer: 'activity' | 'exit', at: Date) {
  const stored = await latestRow(db, mint, answer);
  if (stored && isFresh(stored, at)) return { kind: 'stored' as const, row: stored };
  return runAnswer(db, cg, mint, answer, at, 'tape');
}

export async function runTape(deps: TapeDeps): Promise<TapeRun> {
  const { db, settings } = deps;
  const at = deps.now();
  const day = utcDay(at);
  const started = Date.now();
  const budget = deps.budgetMs ?? TAPE_BUDGET_MS;
  const callsToday = async () =>
    (await db.select({ count: usageCounters.count }).from(usageCounters).where(and(eq(usageCounters.day, day), eq(usageCounters.key, 'tape'))))[0]
      ?.count ?? 0;

  if (!settings.tapeOn) return { day, state: 'off', entries: 0, checked: 0, calls: 0, ran: 0 };

  await db.insert(tapeDays).values({ day, state: 'running', startedAt: at }).onConflictDoNothing();
  let [today] = await db.select().from(tapeDays).where(eq(tapeDays.day, day));
  const unchanged = (): TapeRun => ({
    day,
    state: today!.state as TapeRun['state'],
    entries: today!.entries,
    checked: today!.checked,
    calls: today!.calls,
    ran: 0,
  });
  if (today!.state === 'done') return unchanged();
  // One run per UTC hour: Vercel can deliver a cron event twice, and a second copy would check the
  // same entries again. The scheduled run and its retry fall in different hours.
  if (!(await claim(db, `tape:run:${at.getUTCHours()}`, 1, at))) return unchanged();

  const cg = withDeadline(deps.cg(), started + budget + IN_FLIGHT_MS);

  // The day's entries, taken once: a second run resumes them.
  let entries = await db.select().from(tapeEntries).where(eq(tapeEntries.day, day)).orderBy(asc(tapeEntries.trendingRank));
  if (entries.length === 0) {
    const trending = await cg.trendingPools();
    const picked = usable(trending) ? tapeEntriesFrom(trending.data, settings.tapeSize) : [];
    if (picked.length === 0) {
      await db.update(tapeDays).set({ state: 'failed', finishedAt: at, calls: await callsToday() }).where(eq(tapeDays.day, day));
      return { day, state: 'failed', entries: 0, checked: 0, calls: await callsToday(), ran: 0 };
    }
    await db
      .insert(tapeEntries)
      .values(
        picked.map((p) => ({
          day,
          mint: p.mint,
          pool: p.pool,
          trendingRank: p.rank,
          dex: p.dex,
          volume24hUsd: p.volume24hUsd,
          trades24h: p.trades24h,
          state: 'pending',
        })),
      )
      .onConflictDoNothing();
    await db.update(tapeDays).set({ entries: picked.length }).where(eq(tapeDays.day, day));
    entries = await db.select().from(tapeEntries).where(eq(tapeEntries.day, day)).orderBy(asc(tapeEntries.trendingRank));
  }

  // Check the pending entries, CG_CONCURRENCY at a time, starting none past the budget or after a refusal.
  const queue = entries.filter((e) => e.state === 'pending');
  let stop = false;
  let ran = 0;
  const worker = async () => {
    while (!stop && queue.length && Date.now() - started < budget) {
      const entry = queue.shift()!;
      const activity = await answerFor(db, cg, entry.mint, 'activity', at);
      if (activity.kind === 'unavailable') {
        if (activity.refusal) stop = true;
        continue; // stays pending for the next run
      }
      if (activity.kind === 'not_found') {
        await db.update(tapeEntries).set({ state: 'skipped' }).where(and(eq(tapeEntries.day, day), eq(tapeEntries.mint, entry.mint)));
        ran += 1;
        continue;
      }
      const exit = await answerFor(db, cg, entry.mint, 'exit', at);
      if (exit.kind === 'unavailable') {
        if (exit.refusal) stop = true;
        continue;
      }
      await db
        .update(tapeEntries)
        .set(
          exit.kind === 'stored'
            ? { state: 'checked', activityCheck: activity.row.id, exitCheck: exit.row.id }
            : { state: 'skipped', activityCheck: activity.row.id },
        )
        .where(and(eq(tapeEntries.day, day), eq(tapeEntries.mint, entry.mint)));
      ran += 1;
    }
  };
  await Promise.all(Array.from({ length: CG_CONCURRENCY }, worker));

  const after = await db.select({ state: tapeEntries.state }).from(tapeEntries).where(eq(tapeEntries.day, day));
  const checked = after.filter((e) => e.state === 'checked').length;
  const pending = after.filter((e) => e.state === 'pending').length;
  // The retry (TAPE_RETRY_HOUR_UTC) runs in a later hour than the day's first run: what it leaves is partial.
  const retry = at.getUTCHours() > today!.startedAt.getUTCHours();
  const state: TapeRun['state'] = pending === 0 ? 'done' : retry ? 'partial' : 'running';
  const calls = await callsToday();
  await db
    .update(tapeDays)
    .set({ state, checked, calls, ...(state === 'running' ? {} : { finishedAt: deps.now() }) })
    .where(eq(tapeDays.day, day));

  // Housekeeping: expired cache rows, old minute counters and day counters (data dictionary).
  await pruneCache(db, at);
  await pruneCounters(db, at);
  [today] = await db.select().from(tapeDays).where(eq(tapeDays.day, day));
  return { day, state, entries: today!.entries, checked, calls, ran };
}

// ---------------------------------------------------------------------------------------------- reading

const ORDER: Record<string, number> = { few_wallets: 0, mixed: 1, spread: 2 };

/** The top-5 share (A5) of an activity answer, or null. */
function topFive(answer: TapeAnswer | null): number | null {
  const value = (answer?.signals as Record<string, { value?: unknown }> | undefined)?.A5?.value;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function rankRows(rows: TapeRow[]): TapeRow[] {
  return [...rows].sort((a, b) => {
    const la = ORDER[a.activity?.label ?? ''] ?? 3;
    const lb = ORDER[b.activity?.label ?? ''] ?? 3;
    if (la !== lb) return la - lb;
    const sa = topFive(a.activity) ?? -1;
    const sb = topFive(b.activity) ?? -1;
    if (sa !== sb) return sb - sa;
    return a.rank - b.rank;
  });
}

/** A stored answer as the tape shows it: its view without evidence and coverage. */
export function tapeAnswer(row: Row | undefined): TapeAnswer | null {
  if (!row) return null;
  const { answer, label, lines, confidence, gaps, signals, context, state, madeAt, methodologyVersion, pool } = view(row, false);
  return { answer, label, lines, confidence, gaps, signals, context, state, madeAt, methodologyVersion, pool };
}

/**
 * A stored day's tape, or null when there is none. `day` is a UTC date, or 'latest'. A past day left
 * running (its retry never came) reads as partial.
 */
export async function readTape(db: Db, day: string | 'latest', now: Date): Promise<TapeView | null> {
  const [found] =
    day === 'latest'
      ? await db.select().from(tapeDays).where(inArray(tapeDays.state, ['done', 'partial', 'running'])).orderBy(desc(tapeDays.day)).limit(1)
      : await db.select().from(tapeDays).where(eq(tapeDays.day, day));
  if (!found) return null;
  const entries = await db.select().from(tapeEntries).where(eq(tapeEntries.day, found.day)).orderBy(asc(tapeEntries.trendingRank));
  const ids = entries.flatMap((e) => [e.activityCheck, e.exitCheck]).filter((id): id is string => !!id);
  const rows = ids.length ? await db.select().from(checks).where(inArray(checks.id, ids)) : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const days = (await db.select({ day: tapeDays.day }).from(tapeDays).where(sql`${tapeDays.state} <> 'failed'`).orderBy(desc(tapeDays.day)).limit(60)).map(
    (d) => d.day,
  );
  return {
    day: found.day,
    state: found.state === 'running' && found.day < utcDay(now) ? 'partial' : (found.state as TapeView['state']),
    startedAt: found.startedAt.toISOString(),
    finishedAt: found.finishedAt?.toISOString() ?? null,
    entries: found.entries,
    checked: found.checked,
    days,
    rows: rankRows(
      entries.map((e) => {
        const a = e.activityCheck ? byId.get(e.activityCheck) : undefined;
        const x = e.exitCheck ? byId.get(e.exitCheck) : undefined;
        return {
          mint: e.mint,
          rank: e.trendingRank,
          pool: e.pool,
          dex: e.dex,
          volume24hUsd: e.volume24hUsd,
          trades24h: e.trades24h,
          state: e.state as TapeRow['state'],
          token: { name: a?.tokenName ?? x?.tokenName ?? null, symbol: a?.tokenSymbol ?? x?.tokenSymbol ?? null },
          activity: tapeAnswer(a),
          exit: tapeAnswer(x),
        };
      }),
    ),
  };
}
