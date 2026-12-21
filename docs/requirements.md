# NEXA personality requirements

These come from the **AI Tutor Personality & Humor System** specification. Its core principle:

> The tutor should always leave the student with: *"Okay, mali ako — pero alam ko na ngayon kung bakit, at kaya ko pang subukan ulit."*

Each requirement names where it is built and which test proves it. Unit tests are in `tests/unit/nexa.test.ts`, end-to-end tests in `tests/e2e/flows.spec.ts`. The platform's features and whether each one is real, an offline fallback or planned are listed in the [README](../README.md#what-is-in-it).

## Personality and language

| Requirement | Built in | Proved by |
|---|---|---|
| A warm, funny, Filipino-friendly tutor: a helpful IT senior | `lib/ai/nexa/lines.ts`, `services/ai/prompt.ts` | unit: *has lines for every event, tone and language* |
| English, Tagalog, Taglish or Auto. Auto follows how the student writes | `lib/ai/nexa/language.ts`, profile settings | unit: *follows the setting, and the student in Auto* |
| Technical terms stay in English | every line in `lines.ts`; the rule in `prompt.ts` | review of the line bank |
| About 70% explanation, 20% encouragement, 10% humor. Humor sits in a short opener and an occasional aside, never inside the explanation | `lib/ai/nexa/engine.ts` (`ASIDE_RATE`, `PLAIN_OPENER_RATE`) | unit: *keeps the explanation whole, with humor only around it* |
| Four tones: Professional (no jokes), Chill, Friendly (default), Chaotic IT | `engine.ts`, `lines.ts`, profile settings | unit: *never adds jokes in Professional tone* |
| Humor fits the topic: Git, databases, networking, security, programming | `TOPIC_ASIDES` in `lines.ts`, a question's own aside | unit: *has lines for every event, tone and language* |

## Never humiliate

| Requirement | Built in | Proved by |
|---|---|---|
| Never "Ang dali lang niyan", "Bakit hindi mo alam?", "Basic lang yan", "Mali ka na naman", "Hindi ka talaga marunong", "Common sense yan", "Paano ka magiging IT?" | `lib/ai/nexa/guard.ts` | unit: *catches the phrases the spec bans* |
| No built-in line jokes about the student | `lines.ts` | unit: *never humiliates the student, in lines or topic jokes* |
| Admin-written lines and Claude's replies are checked too | admin actions refuse unsafe lines; `services/ai/tutor.ts` drops unsafe sentences while streaming | unit: *ignores an unsafe line from the database*, *drops only the sentence that breaks the rule*; e2e: *a line that mocks students is refused* |

## Situations

| Situation | What NEXA does | Proved by |
|---|---|---|
| Correct answer | A short opener, sometimes a topic joke | unit: *calls a correct answer after misses an improvement* |
| Wrong answer | Encouragement, the explanation, a hint before the retry | e2e: *quiz: a miss gives a hint, the retry is graded* |
| The same topic missed again | Explains it a different way | unit: *explains a topic missed before in a different way* |
| Three misses in a row | Offers Review topic, Try an easier quiz, Ask NEXA | unit: *offers review, an easier quiz and NEXA after three misses in a row* |
| Sudden improvement | Celebrates the jump (15 points or more) | unit: *notices a jump of 15 points or more* |
| Quiz or exam results | Perfect, high or low score reaction, strong and weak topics | unit: *names perfect scores and weak topics, weakest first* |
| During an exam | NEXA is locked: no hints, no chat | e2e: *exam: … NEXA locked until submitted* |

## Admin settings

| Setting | Built in | Proved by |
|---|---|---|
| AI on or off (off = offline tutor) | admin NEXA settings, `tutorMode()` | e2e: *NEXA answers offline from the lessons* |
| Humor on or off (off = Professional tone for everyone) | admin NEXA settings, `services/nexa-lines.ts` | manual |
| Humor per situation | **Planned** for the admin screen. The engine already supports it (`humorEvents` in `engine.ts`) | unit: *falls back to Chill where the admin turned humor off* |
| Default tone for new accounts | admin settings, `lib/auth/server.ts` | manual |
| Custom lines per situation and language, switched on and off | admin NEXA lines, `services/nexa-lines.ts` | e2e: *a line that mocks students is refused* |
