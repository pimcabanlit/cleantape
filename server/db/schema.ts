// The tables in docs/data-dictionary.md ("Tables"), column for column. A change here is a new migration
// (`npm run db:generate -- --name <slug>`) and an update to that page in the same PR.
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const tz = { withTimezone: true } as const;

/** One row per CoinGecko request, by endpoint and parameters. A wallet address is only ever hashed into `key`. */
export const cgCache = pgTable(
  'cg_cache',
  {
    key: text('key').primaryKey(),
    endpoint: text('endpoint').notNull(),
    status: text('status').notNull(),
    body: jsonb('body'),
    fetchedAt: timestamp('fetched_at', tz).notNull(),
    expiresAt: timestamp('expires_at', tz).notNull(),
  },
  (t) => [
    index('cg_cache_expires_at_idx').on(t.expiresAt),
    check('cg_cache_status_check', sql`${t.status} in ('ok', 'missing', 'not_tracked', 'not_found')`),
  ],
);

/** The module's own count of CoinGecko calls, per minute and per month. */
export const cgUsage = pgTable('cg_usage', {
  window: text('window').primaryKey(),
  calls: integer('calls').notNull().default(0),
  keyUsage: integer('key_usage'),
  keyCheckedAt: timestamp('key_checked_at', tz),
});

/** Daily caps for visitors and the site, claimed by one conditional upsert. */
export const usageCounters = pgTable(
  'usage_counters',
  {
    day: date('day').notNull(),
    key: text('key').notNull(),
    count: integer('count').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.key] })],
);

/** One answer about one token, as computed. A token check is two rows, one per answer. */
export const checks = pgTable(
  'checks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    mint: text('mint').notNull(),
    answer: text('answer').notNull(),
    madeAt: timestamp('made_at', tz).notNull().defaultNow(),
    source: text('source').notNull(),
    mainPool: text('main_pool'),
    tokenName: text('token_name'),
    tokenSymbol: text('token_symbol'),
    label: text('label'),
    lines: jsonb('lines').notNull().default(sql`'[]'::jsonb`),
    confidence: text('confidence').notNull(),
    signals: jsonb('signals').notNull().default(sql`'{}'::jsonb`),
    evidence: jsonb('evidence').notNull().default(sql`'[]'::jsonb`),
    coverage: jsonb('coverage').notNull().default(sql`'{}'::jsonb`),
    gaps: jsonb('gaps').notNull().default(sql`'[]'::jsonb`),
    context: jsonb('context').notNull().default(sql`'{}'::jsonb`),
    methodologyVersion: text('methodology_version').notNull(),
    state: text('state').notNull(),
  },
  (t) => [
    index('checks_mint_answer_made_at_idx').on(t.mint, t.answer, t.madeAt),
    check('checks_answer_check', sql`${t.answer} in ('activity', 'exit')`),
    check('checks_source_check', sql`${t.source} in ('visitor', 'tape', 'wallet')`),
    check(
      'checks_label_check',
      sql`${t.label} is null or ${t.label} in ('few_wallets', 'mixed', 'spread', 'thin', 'tight', 'deep')`,
    ),
    check('checks_confidence_check', sql`${t.confidence} in ('high', 'medium', 'low')`),
    // `refused` is returned to the page but never stored (data-dictionary.md, checks.state).
    check('checks_state_check', sql`${t.state} in ('complete', 'partial')`),
  ],
);

/** One row per UTC day of Today's tape. */
export const tapeDays = pgTable(
  'tape_days',
  {
    day: date('day').primaryKey(),
    state: text('state').notNull(),
    startedAt: timestamp('started_at', tz).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', tz),
    entries: integer('entries').notNull().default(0),
    checked: integer('checked').notNull().default(0),
    calls: integer('calls').notNull().default(0),
  },
  (t) => [check('tape_days_state_check', sql`${t.state} in ('running', 'done', 'partial', 'failed')`)],
);

/** One trending token on a day's tape, with its two checks once made. */
export const tapeEntries = pgTable(
  'tape_entries',
  {
    day: date('day')
      .notNull()
      .references(() => tapeDays.day),
    mint: text('mint').notNull(),
    trendingRank: integer('trending_rank').notNull(),
    pool: text('pool').notNull(),
    /** The trending pool's own figures that day, as CoinGecko listed them. Added Dec 9. */
    dex: text('dex'),
    volume24hUsd: doublePrecision('volume_24h_usd'),
    trades24h: integer('trades_24h'),
    activityCheck: uuid('activity_check').references(() => checks.id),
    exitCheck: uuid('exit_check').references(() => checks.id),
    state: text('state').notNull().default('pending'),
  },
  (t) => [
    primaryKey({ columns: [t.day, t.mint] }),
    check('tape_entries_state_check', sql`${t.state} in ('pending', 'checked', 'skipped')`),
  ],
);
