# Architecture

Plain JavaScript ES modules with no runtime dependencies. The same code runs in the browser (the demo) and in Node (tests, or a server that calls an LLM).

```
src/personality/
  types.js      shared JSDoc types; no runtime code
  config.js     admin + student settings -> effective settings
  language.js   which variant to use: 'en' or 'fil' (Tagalog/Taglish)
  lines.js      the line bank: event x tone x variant, plus topic jokes
  guard.js      finds and removes humiliating phrasing
  tutor.js      the engine: reacts to answers and summarises exams
  prompt.js     the system prompt for an LLM-backed tutor
  index.js      the public API
demo/           the demo page (Git quiz) that uses the module
scripts/        build (dist/) and a local server with Vercel's headers
```

## How a reply is made

```
answer ──► tutor.onAnswer()
            │
            ├─ settings  (config.resolveSettings: admin limits + student choice)
            ├─ variant   (language.variantFor: en / fil, Auto reads the student's messages)
            ├─ event     correct · improved · wrong · repeatMistake · struggling
            ├─ opener    line bank [event][tone][variant] + admin lines that pass the guard
            ├─ explanation   from the question, always shown when wrong
            └─ aside     sometimes: the question's own joke, else a topic joke
```

The humor is kept outside the explanation on purpose: the opener and the aside carry the jokes, and the explanation stays a plain lesson. That is how the 70 / 20 / 10 mix of the specification holds whatever the line bank contains.

## Settings

Two layers. The **admin** decides what is allowed: humor on or off, the default and allowed tones, the default language, which events may get jokes, and custom lines. The **student** picks a tone and a language within those limits. `resolveSettings()` merges them. Professional is always allowed, and with humor off a Friendly or Chaotic IT student gets Chill.

## State the engine keeps

One tutor per study session (`createTutor()`):

- the student's last 10 messages, for Auto language
- the wrong-answer streak: 3 in a row is `struggling`, and a correct answer after 2 or more misses is `improved`
- missed concepts by `conceptId`: a second miss is `repeatMistake`, even on a different question
- the last 4 lines used per event, so the tutor does not repeat itself

Nothing is stored between sessions. An app that wants it across sessions saves `previousPercent` and passes it to `onExamComplete()`.

## With an LLM

`buildSystemPrompt()` turns the same settings into instructions for a model: tone, language, the never-humiliate list, how to answer a wrong answer, and facts about the moment (topic, answer, repeat mistake, streak, weak topics). Run the model's reply through `sanitize()` before showing it.

## Thresholds

All in `tutor.js`:

| Constant | Value | Meaning |
|---|---|---|
| `STRUGGLE_STREAK` | 3 | wrong in a row before offering a review |
| `IMPROVE_AFTER_MISSES` | 2 | misses before a correct answer counts as improvement |
| `IMPROVE_POINTS` | 15 | exam score jump that counts as improvement |
| `HIGH_SCORE` / `LOW_SCORE` | 85 / 60 | exam reactions |
| `STRONG_TOPIC` / `WEAK_TOPIC` | 80 / 70 | topic lists in the exam summary |
