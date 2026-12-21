# Security

## Secrets

Nothing secret is written in the code. Every key, password and URL comes from the environment and is checked by `lib/env.ts` at startup. `.env` is ignored by Git; `.env.example` lists every variable with no values. The Anthropic key is only read on the server; the browser talks to `/api/nexa`, never to Anthropic.

## Sign-in and roles

- Better Auth stores sessions in the database and keeps them in an `httpOnly` cookie. Passwords are hashed.
- `proxy.ts` sends visitors with no session cookie to `/login`. It is only a shortcut. Every page, action and API route checks the session itself:
  - Pages call `requireUser()` or `requireAdmin()`. A student who opens an admin page is sent to the dashboard.
  - Actions and API routes call `userOrThrow()` or `adminOrThrow()`, which return 401 or 403.
- Every admin action checks the role on the server, validates its input with Zod and is written to the admin action log.
- An admin cannot demote themselves, and the last admin cannot be demoted.
- Students can only read and change their own data. Services take the user id from the session, never from the request.

## Exams

- The deadline is set and checked on the server. Saves after the deadline (plus 5 seconds of grace) are refused.
- While an exam is open, the browser receives the questions only. Accepted answers, explanations and hints are not sent. After submitting, the exam's feedback mode decides what is shown.
- NEXA refuses to chat while the student has an exam in progress.
- An end-to-end test checks the exam page's HTML for an explanation and checks that NEXA reports `locked`.

## Student code

JavaScript from the IDE and challenges runs in a Web Worker (`public/runner.worker.js`):

- The worker has its own Content Security Policy: `default-src 'none'; connect-src 'none'`.
- It removes network and storage APIs before the code runs.
- `require()` only reaches the student's own files.
- Every run is stopped after 5 seconds.
- The code never runs on the server.

That also means **challenge results are self-reported**. The server checks that the result has the right number of tests and that the code contains the expected function, then awards XP once. A student who edits the page's JavaScript could claim a pass. That is acceptable for practice XP; graded work should use quizzes and exams, which are graded on the server.

## Headers

`next.config.ts` sends these on every response:

| Header | Value | Why |
|---|---|---|
| Content-Security-Policy | scripts and styles from the site itself; images from the site, data URLs and Google profile photos; frames only from YouTube (no-cookie) and Vimeo; `object-src 'none'`; `frame-ancestors 'none'` | limits what injected content could load or do |
| Strict-Transport-Security | two years, subdomains included | HTTPS only |
| X-Content-Type-Options | `nosniff` | files are used only as their declared type |
| X-Frame-Options | `DENY` | the site cannot be framed |
| Referrer-Policy | `strict-origin-when-cross-origin` | full URLs are not sent to other sites |
| Permissions-Policy | camera, microphone, geolocation and payment off | the site needs none of them |

The policy allows `'unsafe-inline'` for scripts. Pages are prerendered, and per-request nonces would make every page dynamic. Lesson and NEXA text is rendered as Markdown, with raw HTML switched off, so neither can add a script tag.

## Rate limits

- NEXA: 20 messages a minute per student.
- IDE saves: 120 a minute per student.

The limits are kept in memory, so on several server instances each one counts separately (see [deployment.md](deployment.md)).

## The humiliation guard

`lib/ai/nexa/guard.ts` keeps NEXA from saying humiliating things. It is a rule for students, not a security boundary. It checks:

- the built-in lines, in tests
- lines admins add, which are refused if they fail
- Claude's replies, where each failing sentence is dropped before the student sees it

## Known dependency advisories

`npm audit --omit=dev` reports two advisories that do not affect this app. CI fails on anything critical.

| Package | Advisory | Why it does not apply |
|---|---|---|
| `dompurify` 3.4.17, inside Monaco's prebuilt bundle | `SAFE_FOR_TEMPLATES` bypass | The bypass needs the `SAFE_FOR_TEMPLATES` option, which Monaco never turns on. The version is fixed inside Monaco's own bundle, so an override would not change what the browser loads. It is fixed when Monaco ships a newer build |
| `esbuild` ≤ 0.24.2, under `drizzle-kit` (a dependency of `better-auth`) | its dev server answers other sites | That dev server is never started; `drizzle-kit` is only used for `db:generate` and `db:studio` on a developer's computer |
