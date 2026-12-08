// A real Postgres in memory (PGlite) with every migration in db/migrations/ applied, for tests.
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Db } from '../server/db/client';
import * as schema from '../server/db/schema';

export async function testDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: 'db/migrations' });
  // The routes take Neon's HTTP database; PGlite's has the same query surface for what they use.
  return { client, db: db as unknown as Db };
}

/** Empties every table, so one database can serve a whole test file (a fresh PGlite takes about a second). */
export async function emptyTables(client: PGlite) {
  await client.exec('truncate cg_cache, cg_usage, usage_counters, tape_entries, tape_days, checks');
}
