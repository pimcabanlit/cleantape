// Every /api route, by pathname. api/index.ts is the one Vercel Function and hands each request here
// (vercel.json rewrites /api/* to it), so the routes share one warm instance.
import { ANSWER_NAMES, type AnswerName } from '../shared/check.js';
import { createCoingecko, type CoingeckoModule } from './coingecko.js';
import { getDb, type Db } from './db/client.js';
import { problem } from './http.js';
import { checkRoute, MESSAGES } from './routes/check.js';
import { health } from './routes/health.js';
import { tapeCardRoute, tapeShareRoute, tokenCardRoute, tokenShareRoute } from './routes/share.js';
import { cronAuthorized, cronSecret, cronTapeRoute, TAPE_MESSAGES, tapeRoute } from './routes/tape.js';
import { WALLET_MESSAGES, walletRoute } from './routes/wallet.js';
import { SAMPLE_WALLET } from '../shared/wallet.js';
import { readSettings, type Settings } from './settings.js';

export interface Deps {
  db: () => Db | undefined;
  settings?: () => Settings;
  cg?: (db: Db, settings: Settings) => CoingeckoModule;
  /** The module for the tape job, with its own daily allowance (CAP_TAPE_CALLS_PER_DAY). */
  tapeCg?: (db: Db, settings: Settings) => CoingeckoModule;
  cronSecret?: () => string | undefined;
  /** The sample wallet's address (shared/wallet.ts); tests set their own. */
  sampleWallet?: string | null;
  /** Tests only: the wallet check's time to start new tokens. */
  walletBudgetMs?: number;
  now?: () => Date;
}

const live: Deps = {
  db: getDb,
  settings: () => readSettings(),
  cg: (db, settings) => createCoingecko({ db, settings }),
  tapeCg: (db, settings) => createCoingecko({ db, settings, allowance: { key: 'tape', cap: settings.capTapeCallsPerDay } }),
  cronSecret,
  now: () => new Date(),
};

const CHECK_PATH = /^\/api\/check\/([^/]+)\/([^/]+)$/;
const TAPE_PATH = /^\/api\/tape\/([^/]+)$/;
/** Share cards (`/api/card/...`) and share links (`/s/...`, rewritten here by vercel.json). */
const SHARE_PATH = /^\/(api\/card|s)\/(token|tape)\/([^/]+)$/;

export async function route(request: Request, deps: Deps = live): Promise<Response> {
  const { pathname } = new URL(request.url);
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/api/health') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return problem(405, 'method_not_allowed', 'Only GET is allowed here.');
    }
    return health(deps.db());
  }

  const check = CHECK_PATH.exec(path);
  if (check && ANSWER_NAMES.includes(check[2] as AnswerName)) {
    const db = deps.db();
    if (!db) return problem(503, 'unavailable', MESSAGES.unavailable);
    const settings = (deps.settings ?? live.settings!)();
    const makeCg = deps.cg ?? live.cg!;
    return checkRoute(request, check[1]!, check[2] as AnswerName, {
      db,
      settings,
      cg: () => makeCg(db, settings),
      now: deps.now ?? live.now!,
    });
  }

  if (path === '/api/cron/tape') {
    const secret = (deps.cronSecret ?? live.cronSecret!)();
    if (!cronAuthorized(request, secret)) return problem(401, 'unauthorized', 'This route is for the scheduled job only.');
    const db = deps.db();
    if (!db) return problem(503, 'unavailable', TAPE_MESSAGES.unavailable);
    const settings = (deps.settings ?? live.settings!)();
    const makeCg = deps.tapeCg ?? live.tapeCg!;
    return cronTapeRoute(request, { db, settings, cg: () => makeCg(db, settings), now: deps.now ?? live.now!, secret });
  }

  if (path === '/api/wallet') {
    const db = deps.db();
    if (!db) return problem(503, 'unavailable', WALLET_MESSAGES.unavailable);
    const settings = (deps.settings ?? live.settings!)();
    const makeCg = deps.cg ?? live.cg!;
    return walletRoute(request, {
      db,
      settings,
      cg: () => makeCg(db, settings),
      now: deps.now ?? live.now!,
      sampleWallet: deps.sampleWallet === undefined ? SAMPLE_WALLET : deps.sampleWallet,
      budgetMs: deps.walletBudgetMs,
    });
  }

  const tape = TAPE_PATH.exec(path);
  if (tape) {
    const db = deps.db();
    if (!db) return problem(503, 'unavailable', TAPE_MESSAGES.unavailable);
    return tapeRoute(request, tape[1]!, { db, now: deps.now ?? live.now! });
  }

  const share = SHARE_PATH.exec(path);
  if (share) {
    const db = deps.db();
    if (!db) return problem(503, 'unavailable', TAPE_MESSAGES.unavailable);
    const [, kind, what, id] = share as unknown as [string, 'api/card' | 's', 'token' | 'tape', string];
    const now = deps.now ?? live.now!;
    if (kind === 'api/card') return what === 'token' ? tokenCardRoute(request, id, { db }) : tapeCardRoute(request, id, { db, now });
    return what === 'token' ? tokenShareRoute(request, id, { db }) : tapeShareRoute(request, id, { db, now });
  }

  return problem(404, 'not_found', 'There is no such API route.');
}
