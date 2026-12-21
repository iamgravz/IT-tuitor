import { expect, type Page } from '@playwright/test';

export const STUDENT = { email: process.env.SEED_STUDENT_EMAIL || 'student@nexa.local', password: process.env.SEED_STUDENT_PASSWORD ?? '' };
export const ADMIN = { email: process.env.SEED_ADMIN_EMAIL || 'admin@nexa.local', password: process.env.SEED_ADMIN_PASSWORD ?? '' };
export const STUDENT_STATE = 'test-results/.auth/student.json';
export const ADMIN_STATE = 'test-results/.auth/admin.json';

export const VIEWPORTS = [320, 375, 390, 414, 768, 1024, 1280, 1440, 1920] as const;

/** Collects console errors and failed requests; call `check()` at the end of a test. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // Dev-only noise that isn't an app error.
    if (/Download the React DevTools|\[Fast Refresh\]|\[HMR\]/.test(t)) return;
    errors.push(`console: ${t.slice(0, 8000)}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`);
  });
  return { errors, check: () => expect(errors, errors.join('\n')).toEqual([]) };
}

/** No sideways scrolling: the document and the main panel fit the viewport. */
export async function expectNoHorizontalOverflow(page: Page) {
  const over = await page.evaluate(() => {
    const doc = document.documentElement;
    const main = document.getElementById('main');
    return {
      doc: doc.scrollWidth - doc.clientWidth,
      main: main ? main.scrollWidth - main.clientWidth : 0,
    };
  });
  expect(over.doc, 'document scrolls sideways').toBeLessThanOrEqual(1);
  expect(over.main, 'main panel scrolls sideways').toBeLessThanOrEqual(1);
}
