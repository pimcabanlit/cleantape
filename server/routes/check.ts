// GET /api/check/:mint/:answer, one answer of a token check (architecture.md, How a token check flows).
// In order: the mint's shape; a stored answer made within CHECK_FRESH_MINUTES under the current
// methodology, served as is; the pauses; one claim from the visitor's and the site's daily caps; the
// inputs through the CoinGecko module within ROUTE_BUDGET_MS; the answer, stored and returned. A refusal
// returns the latest stored answer, if there is one, with the refusal's plain message.
//
// A token check is two answers, which the page asks for at the same time, so each answer claims one of
// twice the daily caps (data dictionary, Caps and the cost guard).
import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { AnswerName, CheckView } from '../../shared/check.js';
import { isAddress } from '../../shared/validate.js';
import { claim, giveBack, REFUSAL_MESSAGE, type CapKey, type Refusal } from '../caps.js';
import type { CgResult, CoingeckoModule, TokenInfo, TokenPools } from '../coingecko.js';
import { activityAnswer, type ActivityAnswer } from '../checks/activity.js';
import { usable, type Coverage } from '../checks/common.js';
import { exitAnswer, type ExitAnswer } from '../checks/exit.js';
import { gatherActivity, gatherExit, withDeadline } from '../checks/gather.js';
import type { Db } from '../db/client.js';
import { checks } from '../db/schema.js';
import { json, problem } from '../http.js';
import { CHECK_FRESH_MINUTES, NAME_MAX_CHARS, ROUTE_BUDGET_MS, SYMBOL_MAX_CHARS } from '../limits.js';
import type { Settings } from '../settings.js';
import { METHODOLOGY_VERSION } from '../thresholds.js';

export interface CheckDeps {
  db: Db;
  settings: Settings;
  /** The CoinGecko module for this request. */
  cg: () => CoingeckoModule;
  now: () => Date;
  /** Tests only: a shorter time limit than ROUTE_BUDGET_MS. */
  budgetMs?: number;
}

type Row = typeof checks.$inferSelect;

const VISITOR_COOKIE = 'ct_visitor';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const MESSAGES = {
  bad_mint: "That isn't a Solana token address. It is 32 to 44 letters and digits, with no 0, O, I or l.",
  not_found: 'CoinGecko has no Solana token at this address.',
  unreachable: "CoinGecko couldn't be reached. Try again in a minute.",
  unavailable: "Checks aren't available right now. Try again later.",
} as const;

/** The visitor's ID from the `ct_visitor` cookie, or a new one when it is absent or not a UUID. */
export function visitorOf(request: Request): { id: string; isNew: boolean } {
  const cookie = request.headers.get('cookie') ?? '';
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === VISITOR_COOKIE) {
      const value = rest.join('=');
      if (UUID_RE.test(value)) return { id: value.toLowerCase(), isNew: false };
    }
  }
  return { id: randomUUID(), isNew: true };
}

/** The cookie, kept until the end of the UTC day (data dictionary, Validation rules). */
export function visitorCookie(id: string, now: Date): string {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return `${VISITOR_COOKIE}=${id}; Expires=${end.toUTCString()}; Path=/api; HttpOnly; Secure; SameSite=Lax`;
}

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

function view(row: Row, fresh: boolean, notice?: CheckView['notice']): CheckView {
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

async function latestRow(db: Db, mint: string, answer: AnswerName): Promise<Row | undefined> {
  const [row] = await db
    .select()
    .from(checks)
    .where(and(eq(checks.mint, mint), eq(checks.answer, answer)))
    .orderBy(desc(checks.madeAt))
    .limit(1);
  return row;
}

/** The words for a refusal; `key_ended` names the stored answer's date, or drops that sentence. */
function refusalMessage(code: Refusal, stored: Row | undefined): string {
  const message = REFUSAL_MESSAGE[code];
  if (code !== 'key_ended') return message;
  if (!stored) return message.replace(/ This is the last check.*$/, '');
  return message.replace('<date>', stored.madeAt.toISOString().slice(0, 10));
}

export async function checkRoute(request: Request, mint: string, answer: AnswerName, deps: CheckDeps): Promise<Response> {
  if (request.method !== 'GET') return problem(405, 'method_not_allowed', 'Only GET is allowed here.');
  if (!isAddress(mint)) return problem(400, 'bad_mint', MESSAGES.bad_mint);

  const { db, settings } = deps;
  const at = deps.now();
  const started = Date.now();
  const visitor = visitorOf(request);
  const headers: Record<string, string> = visitor.isNew ? { 'set-cookie': visitorCookie(visitor.id, at) } : {};
  const send = (body: unknown, status = 200) => json(body, status, headers);

  const stored = await latestRow(db, mint, answer);
  if (
    stored &&
    stored.state === 'complete' &&
    stored.methodologyVersion === METHODOLOGY_VERSION &&
    at.getTime() - stored.madeAt.getTime() < CHECK_FRESH_MINUTES * 60_000
  ) {
    return send(view(stored, true));
  }

  /** Refused or unable to check: the latest stored answer with the reason, or the reason alone. */
  const instead = (code: string, message: string, status: number) =>
    stored ? send(view(stored, false, { code, message })) : send({ error: code, message }, status);
  const refuse = (code: Refusal) => instead(code, refusalMessage(code, stored), code === 'per_minute' || code.endsWith('_checks') ? 429 : 503);

  if (settings.keyEnded) return refuse('key_ended');
  if (!settings.checksOn) return refuse('checks_off');

  const visitorKey: CapKey = `check:visitor:${visitor.id}`;
  if (!(await claim(db, visitorKey, settings.capChecksPerVisitorPerDay * 2, at))) return refuse('visitor_checks');
  if (!(await claim(db, 'check:all', settings.capChecksPerDay * 2, at))) {
    await giveBack(db, visitorKey, at);
    return refuse('site_checks');
  }
  const giveBoth = async () => {
    await giveBack(db, visitorKey, at);
    await giveBack(db, 'check:all', at);
  };

  const cg = withDeadline(deps.cg(), started + (deps.budgetMs ?? ROUTE_BUDGET_MS));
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

  // Without the token's pools there is nothing to answer from: say why, and give the claim back.
  if (tokenPools.status === 'not_found') {
    await giveBoth();
    return send({ error: 'not_found', message: MESSAGES.not_found }, 404);
  }
  if (!usable(tokenPools) && tokenPools.status !== 'missing') {
    await giveBoth();
    if (tokenPools.status === 'refused' && tokenPools.refusal) return refuse(tokenPools.refusal);
    return instead('unreachable', MESSAGES.unreachable, 503);
  }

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
      source: 'visitor',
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
  return send(view(row!, true));
}
