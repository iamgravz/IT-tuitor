import 'server-only';
import { eq } from 'drizzle-orm';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { db, schema } from '@/lib/db/client';
import { adminEmails, authSecret, env, features } from '@/lib/env';

export const auth = betterAuth({
  secret: authSecret(),
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    // No email service is configured yet. In development the link is printed to the server log;
    // in production nothing is sent (see docs/deployment.md for adding an email provider).
    sendResetPassword: async ({ user, url }) => {
      if (env.NODE_ENV !== 'production') {
        console.info(`[auth] Password reset link for ${user.email}: ${url}`);
      } else {
        console.warn('[auth] A password reset was requested, but no email provider is configured.');
      }
    },
  },
  socialProviders: features.google
    ? { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! } }
    : {},
  user: {
    additionalFields: {
      // Set by the server only; a sign-up form cannot choose it.
      role: { type: 'string', required: false, defaultValue: 'STUDENT', input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,       // 14 days
    updateAge: 60 * 60 * 24,            // refreshed once a day of use
  },
  rateLimit: { enabled: env.NODE_ENV === 'production', window: 60, max: 30 },
  databaseHooks: {
    user: {
      create: {
        // Emails listed in ADMIN_EMAILS become admins; everyone else is a student.
        before: async (newUser) => ({
          data: { ...newUser, role: adminEmails.has(newUser.email.toLowerCase()) ? 'ADMIN' : 'STUDENT' },
        }),
        // Every account starts with a profile and a streak row.
        after: async (created) => {
          // New students start in the humor mode an admin chose (Settings → Default humor mode).
          const [def] = await db.select().from(schema.appSetting).where(eq(schema.appSetting.key, 'nexa.defaultTone'));
          const tones = ['professional', 'chill', 'friendly', 'chaotic'] as const;
          const humorMode = tones.find((t) => t === def?.value) ?? 'friendly';
          await db.insert(schema.profile).values({ userId: created.id, humorMode }).onConflictDoNothing();
          await db.insert(schema.streak).values({ userId: created.id }).onConflictDoNothing();
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
