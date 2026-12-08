// The one database client: Neon's HTTP driver through Drizzle. Made on first use, so a route that
// never touches the database (or a test) needs no DATABASE_URL.
import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema.js';

export type Db = NeonHttpDatabase<typeof schema>;

let db: Db | undefined;

/** The database, or `undefined` when DATABASE_URL is not set. */
export function getDb(): Db | undefined {
  const url = process.env.DATABASE_URL;
  if (!url) return undefined;
  db ??= drizzle(neon(url), { schema });
  return db;
}
