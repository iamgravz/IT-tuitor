import 'server-only';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import postgres from 'postgres';
import { PGlite } from '@electric-sql/pglite';
import { env } from '@/lib/env';
import * as schema from './schema';

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

// One client per server process. In development, Next reloads modules, so the client is kept on globalThis.
const globalForDb = globalThis as unknown as { nexaDb?: Database };

function connect(): Database {
  if (env.DATABASE_URL) {
    // prepare: false keeps it compatible with transaction-mode poolers (Neon, Supabase, PgBouncer).
    const client = postgres(env.DATABASE_URL, { max: 5, prepare: false });
    return drizzlePostgres(client, { schema }) as unknown as Database;
  }
  if (env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
    throw new Error('DATABASE_URL is required in production. PGlite is for development and tests only.');
  }
  return drizzlePglite(new PGlite(env.PGLITE_DIR), { schema }) as unknown as Database;
}

function instance(): Database {
  return globalForDb.nexaDb ?? (globalForDb.nexaDb = connect());
}

/**
 * Connects on first use, not on import. Next's dev server imports route modules in
 * helper processes that never query; with PGlite each import would open the same
 * data folder from another process, which PGlite does not support.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const real = instance();
    const value = Reflect.get(real, prop, real);
    return typeof value === 'function' ? value.bind(real) : value;
  },
});
export { schema };
