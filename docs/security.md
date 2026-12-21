# Security

## Headers

`vercel.json` sends these on every response. `scripts/serve.js` sends the same ones locally and in the end-to-end tests.

| Header | Value | Why |
|---|---|---|
| Content-Security-Policy | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; …; object-src 'none'; base-uri 'none'; frame-ancestors 'none'` | only the site's own scripts and styles run; injected inline script is refused |
| X-Content-Type-Options | `nosniff` | files are used only as their declared type |
| X-Frame-Options | `DENY` | the page cannot be framed (clickjacking); `frame-ancestors` does the same for newer browsers |
| Referrer-Policy | `strict-origin-when-cross-origin` | full URLs are not sent to other sites |
| Permissions-Policy | camera, microphone, geolocation and payment off | the page needs none of them |
| Cross-Origin-Opener-Policy | `same-origin` | other windows cannot reach this one |

Vercel adds HTTPS and `Strict-Transport-Security` itself.

To keep the policy strict, the page has **no inline script or style**: `demo/app.js` and `demo/styles.css` are separate files. An end-to-end test injects an inline script and fails if it runs.

## Text on the page

Every piece of text the tutor shows is escaped before it goes into the page (`esc()` in `demo/app.js`); only backtick spans become `<code>`. Admin-written lines and anything a student types are treated as text, never as HTML.

## The humiliation guard

`src/personality/guard.js` is a safety rule for students, not a security boundary: it keeps the tutor from saying humiliating things. It filters admin-written lines and should filter LLM replies (`sanitize()`). Every built-in line is tested against it.

## What is served

Only `dist/`: the demo and the personality module. No secrets, no `.env`, no tests or configuration. The project uses no tokens: Vercel deploys through its GitHub connection.
