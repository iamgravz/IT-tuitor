import { defineConfig } from 'drizzle-kit';

// npm run db:generate writes SQL migrations to drizzle/ from lib/db/schema.ts.
// They are applied by npm run db:setup (scripts/db-setup.ts), on PostgreSQL or PGlite.
export default defineConfig({
  dialect: 'postgresql',
  schema: './lib/db/schema.ts',
  out: './drizzle',
  strict: true,
  verbose: true,
});
