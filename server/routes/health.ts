// GET /api/health: whether the function runs and whether it can reach the database. It says nothing
// about the key or the URL, and returns no error text (it could name the host).
import { sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { json } from '../http.js';

export type DbStatus = { status: 'ok'; ms: number } | { status: 'unset' } | { status: 'error'; ms: number };

export async function pingDb(db: Db | undefined): Promise<DbStatus> {
  if (!db) return { status: 'unset' };
  const started = Date.now();
  try {
    await db.execute(sql`select 1`);
    return { status: 'ok', ms: Date.now() - started };
  } catch {
    return { status: 'error', ms: Date.now() - started };
  }
}

export async function health(db: Db | undefined): Promise<Response> {
  const database = await pingDb(db);
  return json({ ok: database.status !== 'error', time: new Date().toISOString(), database }, database.status === 'error' ? 503 : 200);
}
