// The stored answers (`checks`, data dictionary): computing one answer and storing it, finding the
// latest, deciding whether it is fresh, and the view the API returns. The check route and the tape job
// both go through here, so an answer is computed and stored one way.
import { and, desc, eq } from 'drizzle-orm';
import type { AnswerName, CheckView } from '../shared/check.js';
import type { Refusal } from './caps.js';
import type { CgResult, CoingeckoModule, TokenInfo, TokenPools } from './coingecko.js';
import { activityAnswer, type ActivityAnswer } from './checks/activity.js';
import { usable, type Coverage } from './checks/common.js';
import { exitAnswer, type ExitAnswer } from './checks/exit.js';
import { gatherActivity, gatherExit } from './checks/gather.js';
import type { Db } from './db/client.js';
import { checks } from './db/schema.js';
import { CHECK_FRESH_MINUTES, NAME_MAX_CHARS, SYMBOL_MAX_CHARS } from './limits.js';
import { METHODOLOGY_VERSION } from './thresholds.js';

export type Row = typeof checks.$inferSelect;
export type Source = 'visitor' | 'tape' | 'wallet';

/** Untrusted text from CoinGecko: control characters removed, cut to `max` characters, null when empty. */
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = [...value.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim()]
    .slice(0, max)
    .join('');
  return text.length ? text : null;
}

/** The token's name and symbol: from its own entry in the pools' `included` list, else from token info. */
export function tokenOf(mint: string, tokenPools: CgResult<TokenPools>, tokenInfo?: CgResult<TokenInfo> | null): CheckView['token'] {
  const listed = usable(tokenPools)
    ? (tokenPools.data.included ?? []).find((t) => (t.attributes as { address?: string } | undefined)?.address === mint)
    : undefined;
  const attrs = (listed?.attributes ?? (usable(tokenInfo) ? tokenInfo.data.attributes : undefined)) as
    | { name?: unknown; symbol?: unknown }
    | undefined;
  return { name: cleanText(attrs?.name, NAME_MAX_CHARS), symbol: cleanText(attrs?.symbol, SYMBOL_MAX_CHARS) };
}

/** Partial when an input that was fetched didn't answer, or came from an expired cache row. */
export function stateOf(coverage: Coverage): 'complete' | 'partial' {
  for (const input of Object.values(coverage)) {
    if (input.freshness === 'stale') return 'partial';
    if (!['ok', 'not_fetched', 'not_tracked'].includes(input.status)) return 'partial';
  }
  return 'complete';
}

/** The stored coverage without its cache keys (shared/check.ts, PublicCoverage). */
export function publicCoverage(coverage: Coverage): CheckView['coverage'] {
  const out: CheckView['coverage'] = {};
  for (const [name, { cacheKey: _key, pages, ...rest }] of Object.entries(coverage)) {
    out[name] = { ...rest, ...(pages ? { pages: pages.map(({ cacheKey: _k, ...page }) => page) } : {}) };
  }
  return out;
}

export function view(row: Row, fresh: boolean, notice?: CheckView['notice']): CheckView {
  return {
    answer: row.answer as AnswerName,
    mint: row.mint,
    madeAt: row.madeAt.toISOString(),
    state: row.state as CheckView['state'],
    token: { name: row.tokenName, symbol: row.tokenSymbol },
    pool: row.mainPool,
    label: row.label as CheckView['label'],
    lines: row.lines as CheckView['lines'],
    confidence: row.confidence as CheckView['confidence'],
    gaps: row.gaps as CheckView['gaps'],
    signals: row.signals as CheckView['signals'],
    evidence: row.evidence as CheckView['evidence'],
    coverage: publicCoverage(row.coverage as Coverage),
    context: row.context as CheckView['context'],
    methodologyVersion: row.methodologyVersion,
    current: row.methodologyVersion === METHODOLOGY_VERSION,
    fresh,
    ...(notice ? { notice } : {}),
  };
}

export async function latestRow(db: Db, mint: string, answer: AnswerName): Promise<Row | undefined> {
  const [row] = await db
    .select()
    .from(checks)
    .where(and(eq(checks.mint, mint), eq(checks.answer, answer)))
    .orderBy(desc(checks.madeAt))
    .limit(1);
  return row;
}

/** A stored answer served as is: complete, made under the current methodology, within CHECK_FRESH_MINUTES. */
export function isFresh(row: Row, at: Date): boolean {
  return row.state === 'complete' && row.methodologyVersion === METHODOLOGY_VERSION && at.getTime() - row.madeAt.getTime() < CHECK_FRESH_MINUTES * 60_000;
}

export type RunResult =
  | { kind: 'stored'; row: Row }
  /** CoinGecko has no Solana token at this address: nothing stored. */
  | { kind: 'not_found' }
  /** The token's pools couldn't be read (refused by a limit, an error, CoinGecko busy): nothing stored. */
  | { kind: 'unavailable'; refusal?: Refusal };

/** Gathers one answer's inputs through `cg`, computes the answer and stores it with `source`. */
export async function runAnswer(db: Db, cg: CoingeckoModule, mint: string, answer: AnswerName, at: Date, source: Source): Promise<RunResult> {
  let result: ActivityAnswer | ExitAnswer;
  let token: CheckView['token'];
  let tokenPools: CgResult<TokenPools>;
  if (answer === 'activity') {
    const input = await gatherActivity(cg, mint, at);
    tokenPools = input.tokenPools;
    token = tokenOf(mint, input.tokenPools, input.tokenInfo);
    result = activityAnswer(input);
  } else {
    const input = await gatherExit(cg, mint, at);
    tokenPools = input.tokenPools;
    token = tokenOf(mint, input.tokenPools);
    result = exitAnswer(input);
  }

  // Without the token's pools there is nothing to answer from.
  if (tokenPools.status === 'not_found') return { kind: 'not_found' };
  if (!usable(tokenPools) && tokenPools.status !== 'missing')
    return tokenPools.status === 'refused' && tokenPools.refusal ? { kind: 'unavailable', refusal: tokenPools.refusal } : { kind: 'unavailable' };

  const context =
    result.answer === 'activity'
      ? {
          established: result.established,
          depth: result.depth,
          marketDepth: result.marketDepth,
          age: result.age,
          uniqueTraders24h: result.uniqueTraders24h,
          sample: result.sample,
        }
      : { depth: result.depth };
  const [row] = await db
    .insert(checks)
    .values({
      mint,
      answer,
      madeAt: at,
      source,
      mainPool: result.answer === 'activity' ? result.mainPool : result.exitPool,
      tokenName: token.name,
      tokenSymbol: token.symbol,
      label: result.label,
      lines: result.lines,
      confidence: result.confidence,
      signals: result.signals,
      evidence: result.evidence,
      coverage: result.coverage,
      gaps: result.gaps,
      context,
      methodologyVersion: METHODOLOGY_VERSION,
      state: stateOf(result.coverage),
    })
    .returning();
  return { kind: 'stored', row: row! };
}
