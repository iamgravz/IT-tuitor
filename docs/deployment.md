# Deployment

The site deploys to Vercel (project `it-tuitor`, https://it-tuitor.vercel.app) through Vercel's GitHub connection. Every push to `main` goes to production; other branches get preview deployments. No token or repository secret is needed.

Vercel runs `next build`. GitHub Actions runs lint, the type check, unit tests, the build and the end-to-end tests on every push. Check that the workflow is green before relying on a deployment.

## Before the first deployment of the platform

The app refuses to start in production without a real PostgreSQL database. Set these in Vercel → Project → Settings → Environment Variables:

| Variable | Needed | Value |
|---|---|---|
| `DATABASE_URL` | Yes | A hosted PostgreSQL URL, for example from Neon (Vercel → Storage). Use the pooled connection string |
| `BETTER_AUTH_SECRET` | Yes | 32 random bytes: `openssl rand -base64 32`. Changing it signs everyone out |
| `BETTER_AUTH_URL` | Yes | The site's address, e.g. `https://it-tuitor.vercel.app` |
| `ADMIN_EMAILS` | Recommended | Emails that become admins when they sign up |
| `ANTHROPIC_API_KEY` | No | Without it, NEXA uses its offline tutor |
| `ANTHROPIC_MODEL` | No | Defaults to `claude-opus-5-5` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Turns on Google sign-in. Redirect URI: `<BETTER_AUTH_URL>/api/auth/callback/google` |

Then create the tables and content once, from your own computer, against the production database:

```
DATABASE_URL="<production url>" SEED_ADMIN_PASSWORD="<strong password>" SEED_STUDENT_PASSWORD="<strong password>" npm run db:setup
```

Running it again later applies new migrations and leaves existing content alone. `--fresh` is refused when `NODE_ENV=production`, but it is not refused just because the URL points at production. Never pass `--fresh` with the production `DATABASE_URL`.

## Not ready yet

- **Password reset emails.** No email provider is connected. In production a reset request is logged and nothing is sent. To add one, implement `sendResetPassword` in `lib/auth/server.ts` with a provider such as Resend or Postmark.
- **Rate limits and the NEXA line cache** are kept in memory on each server instance. On Vercel, each instance counts separately, so the real limit can be higher than the configured one. A shared store such as Redis would make it exact.

## Rolling back

In the Vercel dashboard, open the project → Deployments, pick the last good one → **Promote to Production**. Or run `npx vercel rollback`. Database migrations are not rolled back. Write migrations that the previous version can still run against.

## Deploying by hand

Only when the GitHub connection cannot be used: `npx vercel deploy --prod`, signed in with `npx vercel login` on your own computer. No stored token.
