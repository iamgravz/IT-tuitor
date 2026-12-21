# Testing

```
npm run lint        ESLint
npm run typecheck   route types, then TypeScript
npm test            unit tests (Vitest)
npm run build       production build
npm run test:e2e    end-to-end tests (Playwright)
```

GitHub Actions runs all of them, in that order, on every push and pull request (`.github/workflows/ci.yml`).

## Unit tests

`tests/unit/`, with Vitest. They cover the parts with rules that are easy to get wrong:

- `grading.test.ts`: answer normalization, every way an answer is graded, rejecting malformed answers.
- `offline.test.ts`: how the offline tutor picks keywords and the lesson passage it answers with.

## End-to-end tests

`tests/e2e/`, with Playwright and axe-core. Each run starts its own server on port 3100 with a freshly seeded database (`.data/pglite-e2e`, built into `.next-e2e`). Your own dev server and data are not touched. A fresh database matters because the flows use up exam attempts and earn XP only once.

| File | What it proves |
|---|---|
| `auth.setup.ts` | Signs in as the demo student and admin once; the other tests reuse those sessions |
| `responsive.spec.ts` | Every student page fits at 320, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 px with no sideways scrolling. Phones get the bottom navigation, desktops the sidebar |
| `a11y.spec.ts` | No serious or critical WCAG 2 A/AA problems from axe on public, student and admin pages |
| `flows.spec.ts` | Quiz hint and retry. Exam: server timer, no answers in the page, NEXA locked until submitted. Challenge: failing then passing tests, XP once. Git conflict lab. Library highlight surviving a reload. NEXA offline answer. Command palette. Students kept out of admin. Signed-out redirects and APIs refusing. The admin guard refusing a mocking line. Admin adding and deleting a question |

Every flow test also fails on console errors, uncaught exceptions and server errors (5xx).

The tests sign in with `SEED_STUDENT_PASSWORD` and `SEED_ADMIN_PASSWORD` from `.env` (CI makes random ones for each run). Locally they use your installed Chrome; CI uses Playwright's Chromium.

To debug against a server that is already running on port 3100, set `PW_REUSE=1`. The tests then use that server's database, so reseed it first with `PGLITE_DIR=.data/pglite-e2e npm run db:setup -- --fresh`.
