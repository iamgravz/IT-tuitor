# Testing

```
npm run check      everything below, in order
npm run analyse    static analysis
npm test           unit tests
npm run e2e        end-to-end tests in headless Chrome
```

All of them run on every push in GitHub Actions. The type check and unit tests also run inside Vercel's build, so a push that fails them is not deployed.

## Static analysis

`npm run analyse` runs TypeScript over the JavaScript (`checkJs`, `strict`, no output). The types are JSDoc comments, shared ones in `src/personality/types.js`, so the code stays plain JavaScript. It checks argument and return types, unknown properties, null handling, unused code and code paths with no return. Every file is checked: `src/`, `demo/`, `scripts/` and the tests.

## Unit tests

`tests/unit/personality.test.js`, with Node's built-in `node:test`. The engine takes a `random` function, so the tests choose which line comes out instead of hoping.

They cover the line bank (complete for every event, tone and variant; no line humiliates), the guard, language detection, settings, every reaction (correct, wrong, repeat mistake, struggling, improved), lines not repeating, admin custom lines, exam summaries and the system prompt.

## End-to-end tests

The unit tests never run the browser side: the page's JavaScript and CSS, the keyboard, screen widths and what the browser enforces, such as the Content Security Policy. The end-to-end tests do. A real Chrome, in headless mode, clicks and types through the demo the way a person does.

You need Node 22 or newer and Chrome or Chromium. Chrome is looked for in the usual places on Windows, macOS and Linux; set `CHROME_PATH` to use another. No npm packages: the runner speaks Chrome's DevTools protocol directly. To run only some tests, add part of their name: `node tests/e2e/run.mjs keyboard`.

### What happens in a run

1. `npm run build` makes `dist/`, the same folder Vercel serves.
2. `scripts/serve.js` serves it on a spare port with the redirects and headers from `vercel.json`, so the policy tested is the policy deployed.
3. Each test opens a new, empty browser profile.
4. When a test fails, a screenshot is saved and its path printed. Chrome and its profile are removed afterwards.

A run takes about 10 seconds.

### The tests

| Test | What it proves |
|---|---|
| the home page opens the demo with no script errors | `/` redirects to `/demo/`, the page loads, no console errors or failed requests |
| security headers match vercel.json, and the page runs under its CSP | the CSP and other headers are sent, and an injected inline script is refused |
| screen reader structure | `lang`, title, one `h1` and `main`, every field labelled, every button named, replies announced |
| a wrong answer shows the right option and the explanation | the explanation appears, right and wrong options are marked, options lock |
| the same concept missed twice is explained a different way | `repeatMistake` and the second explanation |
| three wrong in a row offers a review, an easier quiz and the AI tutor | the `struggling` buttons appear and respond |
| a perfect run shows the results, and the quiz can be retaken | 100% (5/5), the `perfect` reaction, retake works |
| professional mode answers without jokes or emoji | no emoji in three replies |
| admin: humor off disables Friendly and Chaotic IT | those tones lock and a Chaotic IT student falls back to Chill |
| admin: a humiliating custom line is blocked | "Basic lang yan." is refused, a kind line is accepted |
| Auto language follows how the student writes | English, then Taglish, then a fixed English setting |
| keyboard only | Tab reaches the answers, Enter answers and moves on, focus ring visible |
| phone width | nothing scrolls sideways at 375 px |
