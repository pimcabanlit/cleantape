// GET /api/check/:mint/:answer, one answer of a token check (architecture.md, How a token check flows).
// In order: the mint's shape; a stored answer made within CHECK_FRESH_MINUTES under the current
// methodology, served as is; the pauses; one claim from the visitor's and the site's daily caps; the
// inputs through the CoinGecko module within ROUTE_BUDGET_MS; the answer, stored and returned. A refusal
// returns the latest stored answer, if there is one, with the refusal's plain message.
//
// A token check is two answers, which the page asks for at the same time, so each answer claims one of
// twice the daily caps (data dictionary, Caps and the cost guard).
import { randomUUID } from 'node:crypto';
import type { AnswerName } from '../../shared/check.js';
import { isAddress } from '../../shared/validate.js';
import { claim, giveBack, REFUSAL_MESSAGE, type CapKey, type Refusal } from '../caps.js';
import type { CoingeckoModule } from '../coingecko.js';
import { withDeadline } from '../checks/gather.js';
import type { Db } from '../db/client.js';
import { json, problem } from '../http.js';
import { ROUTE_BUDGET_MS } from '../limits.js';
import type { Settings } from '../settings.js';
import { isFresh, latestRow, runAnswer, view, type Row } from '../store.js';

export interface CheckDeps {
  db: Db;
  settings: Settings;
  /** The CoinGecko module for this request. */
  cg: () => CoingeckoModule;
  now: () => Date;
  /** Tests only: a shorter time limit than ROUTE_BUDGET_MS. */
  budgetMs?: number;
}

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
  if (stored && isFresh(stored, at)) return send(view(stored, true));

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

  const result = await runAnswer(db, withDeadline(deps.cg(), started + (deps.budgetMs ?? ROUTE_BUDGET_MS)), mint, answer, at, 'visitor');
  // Without the token's pools there is nothing to answer from: say why, and give the claim back.
  if (result.kind === 'not_found') {
    await giveBoth();
    return send({ error: 'not_found', message: MESSAGES.not_found }, 404);
  }
  if (result.kind === 'unavailable') {
    await giveBoth();
    if (result.refusal) return refuse(result.refusal);
    return instead('unreachable', MESSAGES.unreachable, 503);
  }
  return send(view(result.row, true));
}

