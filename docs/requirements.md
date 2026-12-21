# Requirements

The source is the **AI Tutor Personality & Humor System** specification. Its core principle:

> The tutor should always leave the student with: *"Okay, mali ako — pero alam ko na ngayon kung bakit, at kaya ko pang subukan ulit."*

Each requirement below names where it is built and which test proves it. Unit tests are in `tests/unit/personality.test.js`, end-to-end tests in `tests/e2e/run.mjs`.

## Personality and language

| ID | Requirement | Built in | Proved by |
|---|---|---|---|
| P-01 | Warm, funny, Filipino-friendly tutor: a funny IT senior / helpful classmate / chill professor | `src/personality/lines.js`, `prompt.js` | unit: *every event has lines for every tone and both variants* |
| P-02 | English, Tagalog, Taglish or Auto; Auto matches the student's language | `language.js`, `config.js` | unit: *language detection*; e2e: *Auto language follows how the student writes* |
| P-03 | Technical terms stay in English ("staging area", never "lugar ng pagtatanghal") | every line in `lines.js`; rule in `prompt.js` | unit: *system prompt reflects tone, language and context* |
| P-04 | About 70% explanation, 20% encouragement, 10% humor; not every reply is a joke | `tutor.js`: humor only in the opener and an occasional aside (`ASIDE_RATE`, `PLAIN_OPENER_RATE`) | unit: *correct and wrong answers pick from the right pool* |
| P-05 | Humor is context-aware: tied to the topic, the answer and progress | `tutor.js` (`TOPIC_ASIDES`, question `aside`) | unit: *a question-specific aside is preferred over generic topic jokes* |

## Never humiliate

| ID | Requirement | Built in | Proved by |
|---|---|---|---|
| H-01 | Never "Ang dali lang niyan", "Bakit hindi mo alam?", "Basic lang yan", "Mali ka na naman", "Hindi ka talaga marunong", "Common sense yan", "Paano ka magiging IT?" | `guard.js` | unit: *guard catches the banned phrases from the spec* |
| H-02 | No built-in line jokes about the student | `lines.js` | unit: *no built-in line humiliates the student* |
| H-03 | Admin-written lines and LLM replies are filtered too | `tutor.js` (custom lines), `guard.sanitize` | unit: *admin custom lines are used, and unsafe ones are ignored*, *sanitize drops only the bad sentence*; e2e: *a humiliating custom line is blocked* |

## Situations

| ID | Situation | Event | Proved by |
|---|---|---|---|
| S-01 | Correct answer: varied celebration, no line twice in a row | `correct` | unit: *lines do not repeat back to back* |
| S-02 | Wrong answer: lower anxiety first, then explain | `wrong` | e2e: *a wrong answer shows the right option and the explanation* |
| S-03 | Same mistake again: never annoyed, explain it differently | `repeatMistake` (`explainDifferently: true`) | unit + e2e: *the same concept missed twice is explained a different way* |
| S-04 | Many wrong: not discouraging; offer Review Topic, Try Easier Quiz, Ask AI Tutor | `struggling` | unit + e2e: *three wrong in a row…* |
| S-05 | Sudden improvement ("From 50% to 80%? Character development!") | `improved` | unit: *exam summary: perfect score and improvement* |
| S-06 | 100% | `perfect` | e2e: *a perfect run shows the results* |
| S-07 | Low score: no jokes about intelligence; weak topics, recommended lessons, easier practice, retry | `lowScore` | unit: *exam summary: low score lists weak topics and next steps* |
| S-08 | Exam complete: one light line, then results shown professionally | `examComplete` | unit: *exam summary…* |

## Settings

| ID | Requirement | Built in | Proved by |
|---|---|---|---|
| T-01 | Tones Professional, Chill, Friendly (default), Chaotic IT; student switches in Settings | `config.js` | unit: *settings: defaults, limits and humor switch* |
| T-02 | Professional mode: concise, no humor | `lines.js` (professional pools), `prompt.js` | unit + e2e: *professional mode…* |
| A-01 | Admin: humor on/off | `config.js` | e2e: *admin: humor off disables Friendly and Chaotic IT* |
| A-02 | Admin: language preference (default Auto) | `config.js` | unit: *settings…* |
| A-03 | Admin: humor intensity (allowed tones, default tone) | `config.js` | unit: *settings…* |
| A-04 | Admin: response categories (which events get humor) | `config.js`, `tutor.js` | unit: *admin can turn humor off for one event* |
| A-05 | Admin: custom witty responses | `config.js`, `tutor.js` | unit: *admin custom lines…* |

## Quality

| ID | Requirement | Proved by |
|---|---|---|
| Q-01 | Usable by keyboard alone | e2e: *keyboard only* |
| Q-02 | Usable on a phone | e2e: *phone width* |
| Q-03 | Screen reader structure: language, landmarks, labels, live replies | e2e: *screen reader structure* |
| Q-04 | No inline scripts; strict Content Security Policy enforced | e2e: *security headers match vercel.json…* |
| Q-05 | Type-safe code | `npm run analyse` (TypeScript `checkJs`, strict) |
