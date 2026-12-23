import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, STUDENT_STATE, VIEWPORTS, watchErrors } from './helpers';

const ROUTES = [
  '/dashboard', '/subjects', '/subjects/git-github', '/subjects/git-github/staging-area', '/learn', '/tutor', '/ide',
  '/practice', '/practice/fix-the-average', '/git', '/quizzes', '/quizzes/git-basics-quiz', '/exams', '/exams/git-fundamentals-exam',
  '/books', '/books/git-pocket-guide/1', '/progress', '/profile',
];

test.describe('public pages', () => {
  for (const width of [320, 768, 1440]) {
    test(`landing and login fit at ${width}px`, async ({ page }) => {
      const { check } = watchErrors(page);
      await page.setViewportSize({ width, height: 800 });
      for (const path of ['/', '/login', '/register', '/privacy']) {
        await page.goto(path);
        await expectNoHorizontalOverflow(page);
      }
      check();
    });
  }
});

test.describe('app pages', () => {
  test.use({ storageState: STUDENT_STATE });

  for (const width of VIEWPORTS) {
    test(`every page fits at ${width}px`, async ({ page }) => {
      test.setTimeout(240_000);
      const { check } = watchErrors(page);
      await page.setViewportSize({ width, height: width < 768 ? 800 : 900 });
      for (const path of ROUTES) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('#main')).toBeVisible();
        await expectNoHorizontalOverflow(page);
      }
      // Phones and tablets get the bottom bar; desktops get the sidebar.
      const quick = page.getByRole('navigation', { name: 'Quick navigation' });
      const main = page.getByRole('navigation', { name: 'Main navigation' });
      if (width < 1024) { await expect(quick).toBeVisible(); await expect(main).toBeHidden(); }
      else { await expect(main).toBeVisible(); await expect(quick).toBeHidden(); }
      check();
    });
  }
});
