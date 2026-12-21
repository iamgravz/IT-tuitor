# Deployment

The site is live at **https://it-tuitor.vercel.app** (Vercel project `it-tuitor`).

## How it goes live

`.github/workflows/ci.yml` runs on every push and pull request:

1. **Tests and checks**: dependency audit, static analysis, unit tests, end-to-end tests in headless Chrome.
2. **Deploy**: only for a push to `main` (or a manual run) and only if step 1 passed. It checks the secrets, builds with the Vercel CLI, deploys the prebuilt `dist/` to production, then checks the live site: the redirect, the pages and scripts, and the Content Security Policy.

Vercel's own Git deployments are turned off in `vercel.json` (`git.deploymentEnabled: false`). Without that, Vercel would deploy every push straight away, tests or not.

## Secrets

Repository secrets, in GitHub under Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `VERCEL_TOKEN` | a token made at https://vercel.com/account/tokens, scoped to the team that owns the project |
| `VERCEL_ORG_ID` | `orgId` in `.vercel/project.json` |
| `VERCEL_PROJECT_ID` | `projectId` in `.vercel/project.json` |

`.vercel/project.json` is made by `vercel link` and is not committed. A missing or malformed secret stops the deploy with an error that names it.

With the GitHub CLI: `gh secret set VERCEL_TOKEN` (it asks for the value, so the token never appears in your shell history).

## Rolling back

In the Vercel dashboard, open the project → Deployments, pick the last good one → **Promote to Production**. Or `npx vercel rollback`. Then fix the problem on `main`: the next passing push deploys again.

## Deploying by hand

Only when CI cannot run:

```
npm run check
npx vercel deploy --prod
```

## What is deployed

Only `dist/`, which `npm run build` makes from `demo/` and `src/` (without `types.js`). Tests, scripts, docs and `package.json` are not served.
