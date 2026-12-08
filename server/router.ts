// Every /api route, by pathname. api/index.ts is the one Vercel Function and hands each request here
// (vercel.json rewrites /api/* to it), so the routes share one warm instance.
import { getDb, type Db } from './db/client.js';
import { problem } from './http.js';
import { health } from './routes/health.js';

export interface Deps {
  db: () => Db | undefined;
}

const live: Deps = { db: getDb };

export async function route(request: Request, deps: Deps = live): Promise<Response> {
  const { pathname } = new URL(request.url);
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/api/health') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return problem(405, 'method_not_allowed', 'Only GET is allowed here.');
    }
    return health(deps.db());
  }

  return problem(404, 'not_found', 'There is no such API route.');
}
