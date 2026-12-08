// Applies the SQL files in db/migrations/ to the database in DATABASE_URL (`npm run db:migrate`).
// Runs in the Vercel build (`vercel-build`), so each deploy migrates the Neon branch it uses. With no
// DATABASE_URL (a local build, CI) it says so and does nothing. It never prints the URL.
// Node 24 runs this file directly (type stripping), so it imports nothing from server/.
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';

const url = process.env.DATABASE_URL;
if (!url) {
  console.log('db:migrate: DATABASE_URL is not set, so no migration was applied.');
} else {
  const started = Date.now();
  try {
    await migrate(drizzle(neon(url)), { migrationsFolder: 'db/migrations' });
    console.log(`db:migrate: migrations applied in ${Date.now() - started} ms.`);
  } catch (error) {
    // The driver's message can quote the host; print only the error's class and code.
    const code = (error as { code?: string }).code ?? 'no code';
    console.error(`db:migrate: failed (${(error as Error).name}, ${code}).`);
    process.exit(1);
  }
}
