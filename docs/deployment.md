# Deployment

The site is live at **https://it-tuitor.vercel.app** (Vercel project `it-tuitor`).

## How it goes live

Vercel's GitHub connection deploys every push to `main`. No token or repository secret is needed.

Its build command is `npm run vercel-build` (set in `vercel.json`):

1. `npm run analyse`: static analysis
2. `npm test`: unit tests
3. `npm run build`: makes `dist/`

If step 1 or 2 fails, the build fails and the live site stays on the last good version. Pushes to other branches get a preview deployment with the same checks.

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request: the dependency audit, static analysis, unit tests and the **end-to-end tests** in headless Chrome. Vercel's build cannot run Chrome, so the end-to-end tests run only there. Check that the workflow is green before relying on a deployment.

## Rolling back

In the Vercel dashboard, open the project → Deployments, pick the last good one → **Promote to Production**. Or `npx vercel rollback`. Then fix the problem on `main`: the next good push deploys again.

## Deploying by hand

Only when the GitHub connection cannot be used:

```
npm run check
npx vercel deploy --prod
```

This uses the Vercel login on your own computer (`npx vercel login`), not a stored token.

## What is deployed

Only `dist/`, which `npm run build` makes from `demo/` and `src/` (without `types.js`). Tests, scripts, docs and `package.json` are not served.
