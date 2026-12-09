// Every /api route, by pathname. api/index.ts is the one Vercel Function and hands each request here
// (vercel.json rewrites /api/* to it), so the routes share one warm instance.
import { ANSWER_NAMES, type AnswerName } from '../shared/check.js';
import { createCoingecko, type CoingeckoModule } from './coingecko.js';
import { getDb, type Db } from './db/client.js';
import { problem } from './http.js';
import { checkRoute, MESSAGES } from './routes/check.js';
import { health } from './routes/health.js';
import { readSettings, type Settings } from './settings.js';

export interface Deps {
  db: () => Db | undefined;
  settings?: () => Settings;
  cg?: (db: Db, settings: Settings) => CoingeckoModule;
  now?: () => Date;
}

const live: Deps = {
  db: getDb,
  settings: () => readSettings(),
  cg: (db, settings) => createCoingecko({ db, settings }),
  now: () => new Date(),
};

const CHECK_PATH = /^\/api\/check\/([^/]+)\/([^/]+)$/;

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

  return problem(404, 'not_found', 'There is no such API route.');
}
