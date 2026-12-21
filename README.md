# IT Tuitor

An AI tutor for IT students with a warm, funny, Filipino-friendly personality: a helpful IT senior who knows the subject well and never makes students feel stupid.

> The goal: the student thinks *"HAHAHA okay, gets ko na."* instead of *"Grabe, hindi ko talaga kaya."*

Live demo: **https://it-tuitor.vercel.app**. The requirements, requirement by requirement, are in [docs/requirements.md](docs/requirements.md). The rest of the documentation is listed in [docs/README.md](docs/README.md).

## What it does

- **Reactions that fit the moment:** correct, wrong, the same mistake again (explained a different way), several wrong in a row (with Review Topic / Try Easier Quiz / Ask AI Tutor), sudden improvement, and exam results: perfect, high and low scores.
- **Humor in its place:** about 70% explanation, 20% encouragement, 10% humor. Jokes live in a short opener and an occasional one-liner tied to the question or topic (Git, database, networking, security, programming), never in the explanation.
- **Never humiliating:** jokes are about the bug, never the student. A guard rejects lines like "Basic lang yan" or "Bakit hindi mo alam?" in admin-written lines and LLM replies.
- **English, Tagalog, Taglish or Auto:** Auto matches how the student writes. Technical terms stay in English.
- **Four tones:** Professional, Chill, Friendly (default) and Chaotic IT, chosen by the student within what the admin allows.
- **Admin controls:** humor on or off, default language, allowed tones, which situations get jokes, and custom lines.
- **LLM-ready:** the same settings build a system prompt for a model.

## Requirements

- Node.js 22 or newer
- Chrome or Chromium, only for the end-to-end tests

## Install

```
npm ci
```

There are no runtime dependencies. `npm ci` installs only TypeScript and Node's type definitions, used for static analysis.

## Run

```
npm run demo
```

Then open http://localhost:5173/. This builds `dist/` and serves it with the same redirects and security headers as the live site.

## Use it in an app

```js
import { createTutor, buildSystemPrompt, sanitize } from './src/personality/index.js';

const tutor = createTutor({
  admin: { humorEnabled: true, allowedTones: ['professional', 'chill', 'friendly', 'chaotic'] },
  student: { tone: 'friendly', language: 'auto' },
});

const reply = tutor.onAnswer({
  correct: false,
  topic: 'Git',
  conceptId: 'git-staging',  // recognises the same mistake again, even on another question
  explanation: '`git add` puts changes in the staging area…',
  aside: { fil: 'Nag-push ka agad. Parang nag-submit ka agad kahit hindi pa ready ang assignment. 😂' },
  studentText: 'git push',
});
reply.text      // opener + explanation (+ sometimes the aside)
reply.actions   // next-step buttons, when the student is struggling

const results = tutor.onExamComplete({
  score: 7, total: 12, previousPercent: 50,
  topics: [{ topic: 'Rebase', correct: 1, total: 4 }],
});

// With an LLM: the same settings, then filter its reply
const system = buildSystemPrompt({ student: { tone: 'friendly', language: 'auto' }, context: { topic: 'Git', isCorrect: false } });
const safe = sanitize(modelReply, 'Tara, tingnan natin ulit.');
```

See [docs/architecture.md](docs/architecture.md) for how it works.

## Tests

```
npm run check
```

This runs everything, in order:

| Command | What it does |
|---|---|
| `npm run analyse` | Static analysis: TypeScript over the JavaScript (`checkJs`, strict) |
| `npm test` | Unit tests (`node:test`) |
| `npm run e2e` | End-to-end tests: headless Chrome clicks through the built site |

Details are in [docs/testing.md](docs/testing.md).

## Going live

Vercel deploys every push to `main` through its GitHub connection; no token is needed. Its build runs the type check and unit tests first, so a push that fails them does not go live. GitHub Actions runs every check, end-to-end tests included, on each push. See [docs/deployment.md](docs/deployment.md) for rolling back and deploying by hand.
