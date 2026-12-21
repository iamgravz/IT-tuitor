import 'server-only';
import { z } from 'zod';

// Every setting comes from the environment; nothing secret is written in the code.
// See .env.example for what each one is for.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // PostgreSQL. Without it, development and tests use PGlite (PostgreSQL in-process) in PGLITE_DIR.
  DATABASE_URL: z.string().url().optional(),
  PGLITE_DIR: z.string().default('.data/pglite'),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  // Comma-separated emails that get the ADMIN role when they sign up.
  ADMIN_EMAILS: z.string().default(''),
  // NEXA uses Claude when this is set; without it NEXA runs its offline tutor.
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_MODEL: z.string().default('claude-opus-5-5'),
});

const parsed = schema.safeParse(
  Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')),
);
if (!parsed.success) {
  throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
}

export const env = parsed.data;

export const features = {
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  claude: Boolean(env.ANTHROPIC_API_KEY),
  postgres: Boolean(env.DATABASE_URL),
};

export const adminEmails = new Set(
  env.ADMIN_EMAILS.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
);

/** The auth secret. Required in production; development uses a fixed, clearly-labelled local value. */
export function authSecret(): string {
  if (env.BETTER_AUTH_SECRET) return env.BETTER_AUTH_SECRET;
  if (env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
    throw new Error('BETTER_AUTH_SECRET is required in production. Generate one with: openssl rand -base64 32');
  }
  return 'development-only-secret-not-for-production-use-0000';
}
