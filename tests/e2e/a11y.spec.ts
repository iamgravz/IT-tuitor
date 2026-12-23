import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ADMIN_STATE, STUDENT_STATE } from './helpers';

// Serious and critical WCAG 2.x A/AA issues fail the test; minor ones are reported in the message only.
async function scan(page: import('@playwright/test').Page) {
  await page.waitForLoadState('networkidle');
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Monaco draws its own text layers; its accessibility is Monaco's (it offers a screen-reader mode).
    .exclude('.monaco-editor')
    // The Next.js dev overlay is not part of the app.
    .exclude('nextjs-portal')
    .analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`)).toEqual([]);
}

test('public pages', async ({ page }) => {
  for (const path of ['/', '/login', '/register', '/privacy']) {
    await page.goto(path);
    await scan(page);
  }
});

test.describe('student pages', () => {
  test.use({ storageState: STUDENT_STATE });
  for (const path of ['/dashboard', '/subjects', '/subjects/git-github/staging-area', '/learn', '/tutor', '/ide', '/practice/fix-the-average', '/git', '/quizzes/git-basics-quiz', '/exams', '/books/git-pocket-guide/1', '/progress', '/profile']) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await scan(page);
    });
  }
});

test.describe('admin pages', () => {
  test.use({ storageState: ADMIN_STATE });
  for (const path of ['/admin', '/admin/users', '/admin/questions', '/admin/nexa', '/admin/settings']) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await scan(page);
    });
  }
});
