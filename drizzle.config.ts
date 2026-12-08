// drizzle-kit only generates SQL files here (`npm run db:generate`). It never pushes or migrates:
// `npm run db:migrate` (scripts/db-migrate.ts) applies them, in the build, against the deploy's branch.
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './db/migrations',
});
