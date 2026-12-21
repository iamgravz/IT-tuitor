# Architecture

## Stack

| Part | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, Turbopack), React 19 |
| Styling | Tailwind CSS 4, shadcn/ui components (Radix), lucide icons |
| Database | PostgreSQL through Drizzle ORM. PGlite (PostgreSQL inside Node) when `DATABASE_URL` is empty |
| Sign-in | Better Auth: email and password, optional Google |
| AI | Claude through `@anthropic-ai/sdk`, only on the server |
| Editor | Monaco, served from this site (`public/monaco`, copied on `npm install`) |
| Tests | Vitest, Playwright, axe-core |

## Folders

| Folder | What is in it |
|---|---|
| `app/` | Pages and API routes. `(auth)` holds sign-in pages, `(app)` the signed-in workspace, `api/` the JSON and streaming endpoints. Each area keeps its server actions in its own `actions.ts` |
| `components/` | UI by area: `shell` (sidebar, top bar, command palette, NEXA dock), `assess`, `ide`, `library`, `sims`, `admin` and others. `ui/` holds the shadcn components |
| `services/` | Server-only data access and business rules, one file per area. Pages and actions call these; the browser never does |
| `lib/` | Shared code: `db` (schema, client, seed), `auth`, `ai/nexa` (personality engine), `grading.ts`, `gamification.ts`, `runner.ts`, `env.ts` |
| `drizzle/` | SQL migrations made by `npm run db:generate` |
| `scripts/` | `db-setup.ts` (migrate and seed), `copy-monaco.mjs` |
| `tests/` | `unit/` (Vitest), `e2e/` (Playwright) |
| `legacy/` | The first standalone JavaScript personality module, kept for reference. Not built or tested; `lib/ai/nexa` replaced it |

## Requests and data

- **Reading** happens in server components, which call `services/*` directly. Under Cache Components, anything that depends on the request (the signed-in user, `params`) sits inside `<Suspense>`, so each page sends its static shell first and streams the rest.
- **Writing** goes through server actions (`app/(app)/*/actions.ts`). Each one checks the session (`userOrThrow` or `adminOrThrow`), validates its input with Zod, calls a service, then calls `refresh()`.
- **Streaming and JSON** use route handlers in `app/api`: the NEXA chat stream, conversations, IDE files and search.
- `proxy.ts` only redirects visitors with no session cookie to `/login`. The real checks are in the pages, actions and routes.
- `lib/db/client.ts` connects on first use, not on import. Next's dev server imports route modules in helper processes, and PGlite can only be opened by one process.

## NEXA

**Personality engine** (`lib/ai/nexa`). This is plain TypeScript with no I/O, so it is easy to test.

- `lines.ts`: lines for every event, tone and language.
- `engine.ts`: picks a reaction to an answer and summarizes results.
- `language.ts`: detects English, Tagalog or Taglish.
- `guard.ts`: `isSafe()` rejects humiliating lines.

Admins add their own lines in the admin area. `services/nexa-lines.ts` merges them in and caches the merged set for 60 seconds per server instance.

**Chat.** `services/ai/tutor.ts` decides the mode for each request:

- `locked`: the student has an exam in progress. The chat is refused until it is submitted.
- `claude`: an API key is set and an admin has not turned AI off. Replies stream from Claude. The system prompt comes from `services/ai/prompt.ts`, with the current lesson, file or question as context. The stable part of the prompt is cached.
- `offline`: no key, or AI is turned off. `services/ai/offline.ts` answers with the closest passage from the lessons and its code example.

Every reply passes through the guard sentence by sentence before it reaches the student; code blocks pass through unchanged. Conversations are saved per student.

## Grading and assessments

- `lib/grading.ts` grades all 9 question types. Typed answers are compared after normalizing case, quotes, spacing and a trailing semicolon, against every accepted form.
- **Quizzes** (`services/assessment.ts`). A wrong first try gives the hint; the second try is final and shows the answer and explanation.
- **Exams.** The server sets the deadline and checks it on every save and submit, with 5 seconds of grace. An exam left open past its deadline is closed and graded the next time anything reads it. During an exam the browser receives questions only: no answers or explanations. What it sees afterwards depends on the exam's feedback mode: none, score only, or full.

## XP and progress

`awardXp()` in `services/gamification.ts` records each award with its source: lesson, quiz, exam, challenge, Git lab or book. A unique index on (student, source type, source id) makes every award happen once, even if a request is repeated. Levels, streaks and badges are worked out from those records.

## Running code

`lib/runner.ts` starts `public/runner.worker.js` in a Web Worker for every run:

- The worker has its own Content Security Policy that blocks all network access.
- It removes `fetch`, `XMLHttpRequest`, `WebSocket` and `importScripts` before the student's code runs.
- `require()` only reaches the student's own files.
- A run that takes longer than 5 seconds is stopped by ending the worker.

Challenge tests run the same way, which is why challenge results are self-reported (see [security.md](security.md)).
