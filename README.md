# IT Tuitor

A learning platform for IT students, built around **NEXA**: an AI tutor that explains like a helpful IT senior. It speaks English, Tagalog or Taglish, uses humor sparingly (about 70% explanation, 20% encouragement, 10% humor) and never makes a student feel stupid.

The interface is a developer workspace, not a classic LMS: a dark, layered layout with a collapsible sidebar, a command palette (Ctrl+K), a Monaco code editor and a terminal-style panel.

## What is in it

Every feature is marked with what it really does today:

- **Real**: works end to end, with data saved in the database.
- **Offline fallback**: works without outside services, in a simpler form.
- **Self-reported**: works, but the server trusts what the browser reports.
- **Planned**: not built yet.

| Area | What students get | Status |
|---|---|---|
| Accounts | Email and password sign-up, sign-in and change password; student and admin roles | Real |
| | Google sign-in | Real when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set; hidden otherwise |
| | Password reset by email | **Planned**: no email provider yet. In development the reset link is printed in the server log; in production nothing is sent |
| NEXA tutor | Chat with lesson context, humor modes, Taglish, the "never humiliate" guard | Real with `ANTHROPIC_API_KEY` (Claude) |
| | The same chat with no API key | Offline fallback: answers from the closest lesson passage, with its code example |
| Learning | Subjects, lessons as docs, roadmap, "ask NEXA about this" on selected text | Real |
| | Video lessons with checkpoints | Real for mp4 (pauses at each checkpoint) and YouTube (checkpoints below the video); seed lessons have no video yet, so their checkpoints run as a guided walkthrough |
| Library | Books, reading position, bookmarks, highlights with notes | Real |
| Quizzes | 9 question types, hint after a miss, one retry, explanations, NEXA reactions, XP once per quiz | Real |
| Exams | Server-side timer, autosave, auto-submit at time-up, no hints, NEXA locked until submitted, attempt limits, feedback mode set per exam | Real |
| IDE | Monaco editor, files saved per student, run JavaScript, output, problems and test panels | Real for JavaScript, which runs in a locked-down Web Worker in the browser |
| | Python and other languages | **Planned**: they can be edited, not run |
| Challenges | Problem, tests, hints, NEXA hint button, XP on passing | Self-reported: the tests run in the browser and the server checks the result's shape, not the code |
| Git lab | Staging, branching and merge-conflict simulations, XP per lab | Real (simulated Git; no real repository is created) |
| Simulations | Git flow, branches, SQL joins, code flow, HTTP request flow | Real (in the browser) |
| Progress | XP, levels, streaks, badges, XP chart, topic accuracy, recommendations | Real |
| Admin | Users and roles, questions, NEXA lines, NEXA settings, publish switches, action log | Real |
| | Editing lessons, quizzes and exams in the browser | **Planned**: content comes from the seed files; admins can edit questions and publish or hide content |

## Requirements

- Node.js 22 or newer
- Nothing else for development: without `DATABASE_URL`, the app uses PGlite, a PostgreSQL that runs inside Node and keeps its data in `.data/pglite`.

## Set up and run

```
npm ci
cp .env.example .env          # then fill in BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run db:setup              # creates the tables and the demo content and accounts
npm run dev                   # http://localhost:3000
```

`npm run db:setup` makes two demo accounts, `admin@nexa.local` and `student@nexa.local`. Their passwords come from `SEED_ADMIN_PASSWORD` and `SEED_STUDENT_PASSWORD` in `.env`. If those are empty, random passwords are printed once. `npm run db:setup -- --fresh` deletes everything in the database it points at and starts over (refused when `NODE_ENV=production`).

Every setting is explained in [.env.example](.env.example). Only `BETTER_AUTH_SECRET` is needed to start. Add `ANTHROPIC_API_KEY` to have NEXA answer with Claude.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server (needs `DATABASE_URL`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Route types, then TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright): every page at 9 screen widths, accessibility, and the main flows |
| `npm run db:setup` | Migrations and seed data |
| `npm run db:generate` | A new migration after changing `lib/db/schema.ts` |

## Documentation

| Document | What it covers |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Folders, data flow, NEXA, grading, XP, the code runner |
| [docs/requirements.md](docs/requirements.md) | NEXA's personality rules and where each one is built and tested |
| [docs/testing.md](docs/testing.md) | Lint, type check, unit and end-to-end tests |
| [docs/deployment.md](docs/deployment.md) | Vercel, the production database and environment, rolling back |
| [docs/security.md](docs/security.md) | Headers, sign-in and roles, exam protection, the code sandbox, rate limits, known advisories |
