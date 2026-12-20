# IT Tuitor

An AI tutor for IT students with a warm, funny, Filipino-friendly personality: a helpful IT senior who knows the subject well and never makes students feel stupid.

> The goal: the student thinks *"HAHAHA okay, gets ko na."* instead of *"Grabe, hindi ko talaga kaya."*

## What's in here

| Path | What it does |
|---|---|
| `src/personality/lines.js` | Response bank by event, tone and language, plus topic jokes (Git, database, networking, security, programming) |
| `src/personality/tutor.js` | Engine: chooses the reaction for each answer and summarises exams |
| `src/personality/prompt.js` | Builds the system prompt for an LLM-backed tutor from the same settings |
| `src/personality/config.js` | Admin and student settings, merged into the effective settings |
| `src/personality/language.js` | English / Tagalog / Taglish detection for **Auto** language |
| `src/personality/guard.js` | Blocks humiliating phrasing in LLM replies and admin-written lines |
| `demo/` | A Git quiz showing the tutor, with student settings and admin controls |
| `tests/` | `node:test` suite |

No dependencies. Needs Node 18+.

```bash
npm test        # run the tests
npm run demo    # open http://localhost:5173/demo/
```

## Personality rules

- **Language:** English, Tagalog, Taglish or Auto (matches the student). Technical terms always stay in English: "staging area", never "lugar ng pagtatanghal".
- **Mix:** about 70% explanation, 20% encouragement, 10% humor. Humor lives in a short opener and an occasional one-line aside, never inside the explanation.
- **Never humiliate.** Jokes are about the bug, the code or the situation, never the student. `guard.js` rejects lines like "Basic lang yan" or "Bakit hindi mo alam?", and a test checks every built-in line.
- **Context-aware:** the reaction depends on what happened:

| Situation | Event | What the tutor does |
|---|---|---|
| Correct answer | `correct` | Varied celebration |
| Wrong answer | `wrong` | Lowers anxiety first, then explains |
| Same concept missed again | `repeatMistake` | Never annoyed; sets `explainDifferently: true` |
| 3+ wrong in a row | `struggling` | Reassures; offers Review Topic / Try Easier Quiz / Ask AI Tutor |
| Correct after a run of misses, or a 15+ point exam jump | `improved` | "Nag-update na ang brain firmware." |
| Exam: 100% / ≥85% / <60% | `perfect` / `highScore` / `lowScore` | One light line, then plain results with weak topics and next steps |

## Tones

| Tone | Feel |
|---|---|
| Professional | Concise, academic, no jokes |
| Chill | Minimal humor |
| **Friendly** (default) | Normal mode, jokes some of the time |
| Chaotic IT | More playful, but the explanation is still complete |

Students switch tones in Settings. Professional is always available.

## Admin controls

```js
const admin = {
  humorEnabled: true,              // false: Friendly/Chaotic fall back to Chill
  defaultTone: 'friendly',
  allowedTones: ['professional', 'chill', 'friendly', 'chaotic'],
  language: 'auto',                // 'auto' | 'en' | 'tl' | 'taglish'
  humorEvents: ['correct', 'wrong', /* ... */],  // events allowed to get jokes
  customLines: { correct: { en: ['...'], fil: ['...'] } },
  customLinesReplace: false,       // true: custom lines replace the built-in ones
};
```

Custom lines that fail the guard are ignored.

## Usage

```js
import { createTutor, buildSystemPrompt, sanitize } from './src/personality/index.js';

const tutor = createTutor({ admin, student: { tone: 'friendly', language: 'auto' } });

const r = tutor.onAnswer({
  correct: false,
  topic: 'Git',
  conceptId: 'git-staging',           // detects repeated mistakes across questions
  explanation: '`git add` puts changes in the staging area...',
  aside: { fil: 'Nag-push ka agad. Parang nag-submit ka agad kahit hindi pa ready ang assignment. 😂' },
  studentText: 'git push',
});
r.text      // opener + explanation (+ maybe the aside)
r.actions   // buttons to show, e.g. ['Review Git', 'Try Easier Quiz', 'Ask AI Tutor']

const exam = tutor.onExamComplete({
  score: 7, total: 12, previousPercent: 50,
  topics: [{ topic: 'Rebase', correct: 1, total: 4 }],
});

// With an LLM: same settings, then filter the reply
const system = buildSystemPrompt({ admin, student, studentHistory: ['Hindi ko gets yung rebase'],
  context: { topic: 'Git', isCorrect: false, repeatMistake: true } });
const safeReply = sanitize(llmReply, 'Tara, tingnan natin ulit.');
```
