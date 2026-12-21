// End-to-end tests: a real Chrome, with JavaScript and CSS, clicking and typing through the demo the way a person does.
// It builds the site (npm run build), serves dist/ with the same headers as Vercel (scripts/serve.js) on a spare
// port, and drives headless Chrome over the DevTools protocol. No npm packages: Node 22 or newer and Chrome are enough.
//
// Usage: node tests/e2e/run.mjs            all tests
//        node tests/e2e/run.mjs keyboard   only tests whose name contains "keyboard"
// Chrome is found in the usual places; set CHROME_PATH to use another one.

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const only = process.argv[2]?.toLowerCase() ?? '';
/** @param {number} ms */
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const EMOJI = /\p{Extended_Pictographic}/u;
let base = '';

/* ---------- Setup: build, server, Chrome ---------- */

/** @returns {Promise<number>} */
function freePort() {
    return new Promise((done, fail) => {
        const server = createServer();
        server.once('error', fail);
        server.listen(0, '127.0.0.1', () => {
            const address = server.address();
            const port = address && typeof address === 'object' ? address.port : 0;
            server.close(() => done(port));
        });
    });
}

function findChrome() {
    const places = [
        process.env.CHROME_PATH,
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
    ];
    const found = places.find((place) => place && existsSync(place));

    if (!found) {
        throw new Error('Chrome was not found. Set CHROME_PATH to the Chrome or Chromium program.');
    }

    return found;
}

/**
 * @template T
 * @param {() => Promise<T> | T} check
 * @param {string} what
 * @param {number} [ms]
 * @returns {Promise<T>}
 */
async function waitFor(check, what, ms = 10000) {
    const until = Date.now() + ms;
    /** @type {unknown} */
    let last;

    while (Date.now() < until) {
        try {
            const value = await check();

            if (value) {
                return value;
            }
        } catch (error) {
            last = error; // Not ready yet.
        }
        await sleep(100);
    }

    throw new Error(`Timed out waiting for ${what}.${last instanceof Error ? ` Last error: ${last.message}` : ''}`);
}

/* ---------- A small DevTools protocol client ---------- */

class Browser {
    /** @param {WebSocket} socket */
    constructor(socket) {
        this.socket = socket;
        this.nextId = 0;
        /** @type {Map<number, { done: (value: any) => void, fail: (error: Error) => void }>} */
        this.waiting = new Map();
        /** @type {Set<(message: any) => void>} */
        this.listeners = new Set();
        /** @type {Page | null} */
        this.lastPage = null;
        socket.addEventListener('message', (event) => {
            const message = JSON.parse(String(event.data));
            const waiter = message.id ? this.waiting.get(message.id) : undefined;

            if (waiter) {
                this.waiting.delete(message.id);
                message.error ? waiter.fail(new Error(message.error.message)) : waiter.done(message.result);
            } else if (message.method) {
                this.listeners.forEach((listener) => listener(message));
            }
        });
    }

    /** @param {string} url */
    static async connect(url) {
        const socket = new WebSocket(url);
        await new Promise((done, fail) => {
            socket.addEventListener('open', done, { once: true });
            socket.addEventListener('error', fail, { once: true });
        });

        return new Browser(socket);
    }

    /**
     * @param {string} method
     * @param {object} [params]
     * @param {string} [sessionId]
     * @returns {Promise<any>}
     */
    send(method, params = {}, sessionId) {
        const id = ++this.nextId;
        this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));

        return new Promise((done, fail) => this.waiting.set(id, { done, fail }));
    }

    /** A new, empty browser profile, as if a different person opened the site. */
    async newPage({ width = 1366, height = 900 } = {}) {
        const { browserContextId } = await this.send('Target.createBrowserContext');
        const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', browserContextId });
        const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
        const page = new Page(this, sessionId, async () => {
            await this.send('Target.closeTarget', { targetId });
            await this.send('Target.disposeBrowserContext', { browserContextId });
        });
        await page.start(width, height);
        this.lastPage = page;

        return page;
    }
}

class Page {
    /**
     * @param {Browser} browser
     * @param {string} sessionId
     * @param {() => Promise<void>} close
     */
    constructor(browser, sessionId, close) {
        this.browser = browser;
        this.sessionId = sessionId;
        this.close = close;
        /** Script errors, failed loads and Content Security Policy violations. @type {string[]} */
        this.problems = [];
        this.status = 0;
        /** @type {Record<string, string>} */
        this.headers = {};
        this.loads = 0;
        browser.listeners.add((message) => message.sessionId === sessionId && this.handle(message));
    }

    /**
     * @param {string} method
     * @param {object} [params]
     */
    send(method, params) {
        return this.browser.send(method, params, this.sessionId);
    }

    /** @param {{ method: string, params: any }} message */
    handle({ method, params }) {
        if (method === 'Page.loadEventFired') {
            this.loads++;
        } else if (method === 'Network.responseReceived' && params.type === 'Document') {
            this.status = params.response.status;
            this.headers = Object.fromEntries(Object.entries(params.response.headers).map(([name, value]) => [name.toLowerCase(), String(value)]));
        } else if (method === 'Runtime.exceptionThrown') {
            this.problems.push(`Script error: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
        } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
            this.problems.push(`${params.entry.source}: ${params.entry.text}${params.entry.url ? ` (${params.entry.url})` : ''}`);
        } else if (method === 'Page.javascriptDialogOpening') {
            this.problems.push(`Unexpected dialog: ${params.message}`);
            this.send('Page.handleJavaScriptDialog', { accept: false });
        }
    }

    /**
     * @param {number} width
     * @param {number} height
     */
    async start(width, height) {
        await Promise.all([this.send('Page.enable'), this.send('Runtime.enable'), this.send('Log.enable'), this.send('Network.enable')]);
        await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    }

    /** @param {string} path */
    async goto(path) {
        const before = this.loads;
        await this.send('Page.navigate', { url: base + path });
        await waitFor(() => this.loads > before, `${path} to load`);
        // The module script runs after load events in some cases; wait until it has drawn the quiz.
        await waitFor(() => this.eval('document.querySelectorAll("#options button").length > 0'), 'the quiz to appear');
    }

    /**
     * @param {string} expression
     * @returns {Promise<any>}
     */
    async eval(expression) {
        const { result, exceptionDetails } = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });

        if (exceptionDetails) {
            throw new Error(`In the page: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
        }

        return result.value;
    }

    /** @param {string} [selector] @returns {Promise<string>} */
    text(selector = 'body') {
        return this.eval(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
    }

    /** A real mouse click in the middle of the element, as a person would. @param {string} selector */
    async click(selector) {
        const box = await this.eval(`(() => {
            const element = document.querySelector(${JSON.stringify(selector)});
            if (!element) return null;
            element.scrollIntoView({ block: 'center', behavior: 'instant' });
            const r = element.getBoundingClientRect();
            const x = r.x + r.width / 2, y = r.y + r.height / 2;
            const onTop = document.elementFromPoint(x, y);
            const covered = onTop && !element.contains(onTop) && !onTop.contains(element) ? (onTop.className || onTop.tagName) : '';
            return { x, y, w: r.width, h: r.height, covered, disabled: !!element.disabled };
        })()`);

        if (!box) {
            throw new Error(`Nothing matches ${selector}.`);
        }
        if (box.w === 0 || box.h === 0) {
            throw new Error(`${selector} is on the page but not visible.`);
        }
        if (box.covered) {
            throw new Error(`${selector} is covered by "${box.covered}", so a click would miss it.`);
        }
        if (box.disabled) {
            throw new Error(`${selector} is disabled.`);
        }

        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
            await this.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
        }
        await sleep(50);
    }

    /** @param {'Tab' | 'Enter' | ' '} key */
    async press(key) {
        const codes = { Tab: [9, 'Tab', ''], Enter: [13, 'Enter', '\r'], ' ': [32, 'Space', ' '] };
        const [keyCode, code, text] = codes[key];
        await this.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, text, windowsVirtualKeyCode: keyCode });
        await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
        await sleep(50);
    }

    /**
     * Types into a field like a keyboard does, one character at a time.
     * @param {string} selector
     * @param {string} value
     */
    async type(selector, value) {
        await this.eval(`document.querySelector(${JSON.stringify(selector)}).focus()`);
        await this.send('Input.insertText', { text: value });
    }

    /**
     * @param {string} selector
     * @param {string} value
     */
    async select(selector, value) {
        await this.eval(`(() => { const s = document.querySelector(${JSON.stringify(selector)}); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    }

    /** @param {string} file */
    async screenshot(file) {
        const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(file, Buffer.from(data, 'base64'));
    }
}

/* ---------- Checks ---------- */

/**
 * @param {unknown} condition
 * @param {string} message
 */
function check(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

/** @param {Page} page @param {string} where */
function noProblems(page, where) {
    check(page.problems.length === 0, `${where}: ${page.problems.join(' | ')}`);
}

/** The answer option that is right (index) for the question on screen, read from the quiz data the page loaded. */
const QUIZ = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { QUESTIONS } from ${JSON.stringify(new URL('../../demo/questions.js', import.meta.url).href)};
     process.stdout.write(JSON.stringify(QUESTIONS.map((q) => ({ q: q.q, answer: q.answer, options: q.options.length }))));`,
], { encoding: 'utf8' }));

/** @param {Page} page @param {boolean} correct */
async function answer(page, correct) {
    const q = await page.text('#question');
    const item = QUIZ.find((/** @type {{ q: string }} */ x) => x.q === q);
    check(item, `Unknown question on screen: "${q}"`);
    const pick = correct ? item.answer : (item.answer + 1) % item.options;
    await page.click(`#options button[data-option="${pick}"]`);
    await waitFor(() => page.eval('!!document.querySelector("#feedback .bubble")'), 'the tutor to reply');
}

/** @param {Page} page */
async function next(page) {
    await page.click('#next');
    await sleep(50);
}

/** Landmarks, headings, labels and names: the structure a screen reader relies on. @param {Page} page */
async function pageStructure(page) {
    return page.eval(`(() => {
        const visible = (el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';
        const fields = [...document.querySelectorAll('input, select, textarea')]
            .filter((f) => !['hidden', 'submit', 'button'].includes(f.type) && visible(f));
        return {
            lang: document.documentElement.lang,
            title: document.title,
            h1: document.querySelectorAll('h1').length,
            main: document.querySelectorAll('main').length,
            unlabelled: fields.filter((f) => !(f.labels?.length || f.getAttribute('aria-label') || f.getAttribute('aria-labelledby'))).map((f) => f.name || f.id),
            buttonsWithoutName: [...document.querySelectorAll('button, a[href]')].filter(visible)
                .filter((b) => !(b.textContent.trim() || b.getAttribute('aria-label') || b.getAttribute('title')))
                .map((b) => b.outerHTML.slice(0, 80)),
        };
    })()`);
}

/* ---------- The tests ---------- */

/** @type {Record<string, (browser: Browser) => Promise<void>>} */
const tests = {
    async 'the home page opens the demo with no script errors'(browser) {
        const page = await browser.newPage();
        await page.goto('/');
        check((await page.eval('location.pathname')) === '/demo/', 'The home page should redirect to /demo/.');
        check(page.status === 200, `The demo answered ${page.status}.`);
        check((await page.text('#question')).length > 0, 'No question is shown.');
        noProblems(page, 'Opening the demo');
        await page.close();
    },

    async 'security headers match vercel.json, and the page runs under its CSP'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        const csp = page.headers['content-security-policy'] || '';
        check(/script-src 'self'(;|$)/.test(csp), `script-src must be 'self' only, got: ${csp || '(none)'}`);
        check(csp.includes("frame-ancestors 'none'"), 'The page can be framed: frame-ancestors is missing.');
        check(page.headers['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options: nosniff is missing.');
        // An inline script must be refused: proof that the policy is enforced, not only sent.
        await page.eval(`(() => { const s = document.createElement('script'); s.textContent = 'window.__inlineRan = true'; document.body.appendChild(s); })()`);
        await sleep(100);
        check(!(await page.eval('!!window.__inlineRan')), 'An inline script ran despite the Content Security Policy.');
        page.problems = page.problems.filter((p) => !/Content Security Policy/.test(p));
        noProblems(page, 'Checking headers');
        await page.close();
    },

    async 'screen reader structure: language, title, landmarks, labels, button names'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        const s = await pageStructure(page);
        check(s.lang === 'en', `<html lang> is "${s.lang}".`);
        check(s.title.length > 0, 'The page has no title.');
        check(s.h1 === 1 && s.main === 1, `Expected one <h1> and one <main>, found ${s.h1} and ${s.main}.`);
        check(s.unlabelled.length === 0, `Fields without a label: ${s.unlabelled.join(', ')}`);
        check(s.buttonsWithoutName.length === 0, `Buttons without a name: ${s.buttonsWithoutName.join(' | ')}`);
        check(await page.eval('document.querySelector("#feedback").getAttribute("aria-live") === "polite"'), 'The tutor reply is not announced (aria-live).');
        await page.close();
    },

    async 'a wrong answer shows the right option and the explanation'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await answer(page, false);
        const reply = await page.text('#feedback .bubble');
        check(reply.includes('staging area'), `The explanation is missing from the reply: "${reply}"`);
        check(await page.eval('!!document.querySelector("#options button.right") && !!document.querySelector("#options button.wrong")'), 'The right and wrong options are not marked.');
        check(await page.eval('[...document.querySelectorAll("#options button")].every((b) => b.disabled)'), 'Options can still be clicked after answering.');
        noProblems(page, 'Answering');
        await page.close();
    },

    async 'the same concept missed twice is explained a different way'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await answer(page, false);          // Q1: staging
        await next(page);
        await answer(page, true);
        await next(page);
        await answer(page, true);
        await next(page);
        await answer(page, false);          // Q4: staging again
        const meta = await page.text('#feedback .meta');
        const reply = await page.text('#feedback .bubble');
        check(meta.includes('repeatMistake') && meta.includes('explaining it differently'), `Expected a repeat-mistake reply, got: ${meta}`);
        check(reply.includes('ready to submit'), 'The second explanation was not used.');
        await page.close();
    },

    async 'three wrong in a row offers a review, an easier quiz and the AI tutor'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        for (let i = 0; i < 3; i++) {
            await answer(page, false);
            if (i < 2) await next(page);
        }
        const actions = await page.eval('[...document.querySelectorAll("#feedback .actions button")].map((b) => b.textContent)');
        check(actions.includes('Try Easier Quiz') && actions.includes('Ask AI Tutor') && actions.some((/** @type {string} */ a) => a.startsWith('Review')),
            `Expected Review / Try Easier Quiz / Ask AI Tutor, got: ${actions.join(', ')}`);
        await page.click('#feedback .actions button[data-action="Ask AI Tutor"]');
        check((await page.text('#actionNote')).includes('Ask AI Tutor'), 'Clicking a next-step button did nothing.');
        await page.close();
    },

    async 'a perfect run shows the results, and the quiz can be retaken'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        for (let i = 0; i < QUIZ.length; i++) {
            await answer(page, true);
            await next(page);
        }
        const results = await page.text('#feedback .bubble');
        check(results.includes('100% (5/5)'), `Expected 100% (5/5) in the results: "${results}"`);
        check((await page.eval('document.querySelector("#feedback .bubble").dataset.event')) === 'perfect', 'The perfect-score reaction was not used.');
        check((await page.text('#next')) === 'Retake quiz', 'No way to retake the quiz.');
        await next(page);
        check((await page.text('#progress')).startsWith('Question 1 of'), 'Retake did not start the quiz again.');
        noProblems(page, 'Finishing the quiz');
        await page.close();
    },

    async 'professional mode answers without jokes or emoji'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await page.click('#toneSeg button[data-tone="professional"]');
        check((await page.eval('document.querySelector("#toneSeg button[data-tone=professional]").getAttribute("aria-pressed")')) === 'true', 'Professional is not shown as selected.');
        for (let i = 0; i < 3; i++) {
            await answer(page, i !== 1);
            const reply = await page.text('#feedback .bubble');
            check(!EMOJI.test(reply), `Professional reply has emoji: "${reply}"`);
            check((await page.text('#feedback .meta')).includes('tone: professional'), 'The reply did not use the professional tone.');
            await next(page);
        }
        await page.close();
    },

    async 'admin: humor off disables Friendly and Chaotic IT'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await page.click('#toneSeg button[data-tone="chaotic"]');
        await page.click('#humorOn');
        const state = await page.eval('Object.fromEntries([...document.querySelectorAll("#toneSeg button")].map((b) => [b.dataset.tone, { disabled: b.disabled, pressed: b.getAttribute("aria-pressed") }]))');
        check(state.friendly.disabled && state.chaotic.disabled, 'Friendly or Chaotic IT can still be picked with humor off.');
        check(state.chill.pressed === 'true', 'A Chaotic IT student should fall back to Chill when humor is off.');
        await answer(page, false);
        check(!(await page.text('#feedback .meta')).includes('chaotic'), 'A chaotic reply was given with humor off.');
        await page.close();
    },

    async 'admin: a humiliating custom line is blocked'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await page.type('#custom', 'Basic lang yan.');
        await waitFor(() => page.text('#customNote').then((t) => t.includes('Blocked')), 'the custom line to be blocked');
        await page.eval('document.querySelector("#custom").value = ""');
        await page.type('#custom', 'Pasado sa code review! ✅');
        await waitFor(() => page.text('#customNote').then((t) => t.includes('1 custom line')), 'the custom line to be accepted');
        await page.close();
    },

    async 'Auto language follows how the student writes'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await page.select('#lang', 'auto');
        await page.type('#chatInput', "I don't understand the staging area at all");
        await page.press('Enter');
        await waitFor(() => page.text('#chatMeta').then((t) => t.includes('Detected language: English')), 'English to be detected');
        // Enough Taglish to outweigh the English message before it.
        for (const text of ['Hindi ko pa rin gets yung staging area, paano ba yun?', 'Ano ba talaga ang ginagawa ng git add sa mga file ko?']) {
            await page.type('#chatInput', text);
            await page.press('Enter');
        }
        await waitFor(() => page.text('#chatMeta').then((t) => t.includes('Tagalog/Taglish')), 'Taglish to be detected');
        await page.select('#lang', 'en');
        await answer(page, false);
        check((await page.text('#feedback .meta')).includes('language: en'), 'Language set to English, but the reply was not in English.');
        await page.close();
    },

    async 'keyboard only: answer and move on without a mouse'(browser) {
        const page = await browser.newPage();
        await page.goto('/demo/');
        await page.press('Tab');
        check(await page.eval('document.activeElement?.dataset.option === "0"'), 'Tab does not reach the first answer.');
        await page.press('Enter');
        await waitFor(() => page.eval('!!document.querySelector("#feedback .bubble")'), 'Enter to answer');
        check(await page.eval('document.activeElement?.id === "next"'), 'Focus does not move to Next after answering.');
        await page.press('Enter');
        check((await page.text('#progress')).startsWith('Question 2'), 'Enter on Next did not show question 2.');
        check(await page.eval('document.activeElement?.dataset.option === "0"'), 'Focus is not on the new question.');
        const ring = await page.eval('getComputedStyle(document.activeElement).outlineStyle');
        check(ring !== 'none', 'The focused answer has no visible focus ring.');
        await page.close();
    },

    async 'phone width: nothing runs off the side of the screen'(browser) {
        const page = await browser.newPage({ width: 375, height: 740 });
        await page.goto('/demo/');
        await answer(page, false);
        const overflow = await page.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');
        check(overflow <= 0, `The page scrolls sideways by ${overflow}px at 375px wide.`);
        noProblems(page, 'Phone width');
        await page.close();
    },
};

/* ---------- Run ---------- */

async function main() {
    process.stdout.write('Building the site... ');
    execFileSync(process.execPath, [join(root, 'scripts/build.js')], { cwd: root, stdio: 'ignore' });
    console.log('done.');

    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    const server = spawn(process.execPath, [join(root, 'scripts/serve.js'), 'dist'], {
        cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore',
    });
    const profile = mkdtempSync(join(tmpdir(), 'tuitor-e2e-chrome-'));
    const chrome = spawn(findChrome(), [
        // CI machines block the sandbox Chrome normally runs in; on a person's own computer it stays on.
        // /dev/shm is small on CI machines, and Chrome crashes when it fills up.
        ...(process.env.CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
        '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
        // Port 0: Chrome picks a free port and prints its address, so there is no race for a port.
        '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    // Chrome prints "DevTools listening on ws://..." on stderr; the rest of stderr explains a failed start.
    let chromeOutput = '';
    chrome.stderr?.on('data', (chunk) => { chromeOutput += String(chunk); });
    /** @type {number | null} */
    let chromeExit = null;
    chrome.on('exit', (code) => { chromeExit = code ?? -1; });

    /** @type {{ name: string, ok: boolean }[]} */
    const results = [];
    /** @type {Browser | undefined} */
    let browser;

    try {
        await waitFor(() => fetch(`${base}/demo/`).then((r) => r.ok), 'the site server');
        /** @type {string} */
        let webSocketUrl;
        try {
            webSocketUrl = String(await waitFor(() => {
                if (chromeExit !== null) throw new Error(`Chrome exited with code ${chromeExit}.`);
                return chromeOutput.match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
            }, 'Chrome to start', 30000));
        } catch (error) {
            const said = chromeOutput.trim().split('\n').slice(-8).join('\n        ');
            throw new Error(`${error instanceof Error ? error.message : error}\n        Chrome said: ${said || '(nothing)'}`);
        }
        browser = await Browser.connect(webSocketUrl);
        const chosen = Object.entries(tests).filter(([name]) => name.toLowerCase().includes(only));
        console.log(`Running ${chosen.length} end-to-end tests in headless Chrome against ${base}\n`);

        for (const [name, test] of chosen) {
            const started = Date.now();

            try {
                await test(browser);
                results.push({ name, ok: true });
                console.log(`  PASS  ${name}  (${((Date.now() - started) / 1000).toFixed(1)} s)`);
            } catch (error) {
                results.push({ name, ok: false });
                console.log(`  FAIL  ${name}\n        ${error instanceof Error ? error.message : String(error)}`);

                if (browser.lastPage?.problems.length) {
                    console.log(`        Browser said: ${browser.lastPage.problems.slice(-3).join(' | ')}`);
                }

                // What the page looked like when the test failed, kept after the run.
                try {
                    const file = join(tmpdir(), `tuitor-e2e-fail-${results.length}.png`);
                    await browser.lastPage?.screenshot(file);
                    console.log(`        Screenshot: ${file}`);
                } catch {
                    // The page had already closed.
                }
            }
        }
    } finally {
        chrome.kill();
        server.kill();
        await sleep(300);
        rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    }

    const failed = results.filter((result) => !result.ok).length;
    console.log(`\n${results.length - failed} passed, ${failed} failed.`);
    process.exitCode = failed === 0 && results.length > 0 ? 0 : 1;
}

main().catch((error) => {
    console.error(`\n${error.stack || error.message}`);
    process.exitCode = 1;
});
