import { expect, test } from '@playwright/test';
import { ADMIN_STATE, STUDENT_STATE, watchErrors } from './helpers';

test.describe('student flows', () => {
  test.use({ storageState: STUDENT_STATE, viewport: { width: 1440, height: 900 } });

  test('quiz: a miss gives a hint, the retry is graded, results show topics', async ({ page }) => {
    const { check } = watchErrors(page);
    await page.goto('/quizzes/git-basics-quiz');
    await page.getByRole('button', { name: /start quiz/i }).click();
    await expect(page.getByText('Which command puts changes into the staging area?')).toBeVisible();
    await page.getByRole('radio', { name: /git push/ }).click();
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.getByText('Not quite. One more try.')).toBeVisible();
    await expect(page.getByText(/Edit → \? → Commit → Push/)).toBeVisible();
    await page.getByRole('radio', { name: /git add/ }).click();
    await page.getByRole('button', { name: /try again/i }).click();
    await expect(page.getByRole('status').getByText('Correct', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Finish now' }).click();
    await expect(page.getByText('score', { exact: true })).toBeVisible();
    await expect(page.getByText('by topic')).toBeVisible();
    check();
  });

  test('exam: server timer, no answers in the page, NEXA locked until submitted', async ({ page }) => {
    const { check } = watchErrors(page);
    await page.goto('/exams/git-fundamentals-exam');
    // Opening a modal mid-hydration makes React warn about aria-hidden; let the page settle.
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Start exam' }).click();
    await page.getByRole('button', { name: 'Start the timer' }).click();
    await expect(page.getByRole('timer')).toBeVisible();
    // Explanations and accepted answers never reach the browser during an exam.
    expect(await page.content()).not.toContain('moves changes from the working directory into the staging area');
    expect((await (await page.request.get('/api/nexa')).json()).mode).toBe('locked');
    await page.getByRole('radio', { name: /git add/ }).click();
    await expect(page.getByText('saved')).toBeVisible();
    await page.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(page.getByText(/unanswered/)).toBeVisible();
    await page.getByRole('button', { name: 'Submit exam' }).click();
    await page.waitForURL(/\/attempts\/\d+$/);
    await expect(page.getByText('score', { exact: true })).toBeVisible();
    expect((await (await page.request.get('/api/nexa')).json()).mode).not.toBe('locked');
    check();
  });

  test('challenge: failing then passing tests, XP once', async ({ page }) => {
    const { check } = watchErrors(page);
    await page.goto('/practice/fix-the-average');
    await expect(page.locator('.monaco-editor').first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText('2/3 passed')).toBeVisible();
    await page.evaluate(() => {
      const w = window as unknown as { monaco: { editor: { getModels: () => Array<{ uri: { path: string }; setValue: (v: string) => void }> } } };
      w.monaco.editor.getModels().find((m) => m.uri.path.includes('fix-the-average'))!
        .setValue('function average(nums) {\n  if (nums.length === 0) return 0;\n  let sum = 0;\n  for (const n of nums) sum += n;\n  return sum / nums.length;\n}\n');
    });
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText('3/3 passed')).toBeVisible();
    await expect(page.getByText('+50 XP')).toBeVisible();
    check();
  });

  test('git: resolve a merge conflict', async ({ page }) => {
    const { check } = watchErrors(page);
    await page.goto('/git');
    const lab = page.getByRole('region', { name: 'Resolve a merge conflict' });
    await lab.getByRole('button', { name: 'git add src/greet.js' }).click();
    await expect(lab.getByText(/still has conflict markers/)).toBeVisible();
    await lab.getByRole('button', { name: 'incoming' }).click();
    await lab.getByRole('button', { name: 'git add src/greet.js' }).click();
    await lab.getByRole('button', { name: 'git commit' }).click();
    await expect(lab.getByText('merged', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('region', { name: 'Resolve a merge conflict' }).getByText('XP +25 ✓')).toBeVisible();
    check();
  });

  test('library: highlight with a note survives a reload', async ({ page }) => {
    const { check } = watchErrors(page);
    await page.goto('/books/git-pocket-guide/1');
    // Retry until hydration has attached the selection listener.
    await expect(async () => {
      await page.evaluate(() => {
        const p = [...document.querySelectorAll('article .prose-nexa p')].find((x) => x.textContent?.includes('snapshots'))!;
        const r = document.createRange();
        r.selectNodeContents(p);
        getSelection()!.removeAllRanges();
        getSelection()!.addRange(r);
        document.dispatchEvent(new Event('selectionchange'));
      });
      await expect(page.getByRole('button', { name: 'Highlight' })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Highlight' }).click();
    await page.locator('[data-note-box]:visible').fill('Commits are snapshots.');
    await page.getByRole('button', { name: 'Save highlight' }).click();
    await page.reload();
    await expect(page.getByText('Commits are snapshots.').filter({ visible: true }).first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => (CSS as unknown as { highlights: Map<string, Set<Range>> }).highlights.get('nexa-note')?.size)).toBe(1);
    check();
  });

  test('NEXA answers offline from the lessons', async ({ page }) => {
    const { check } = watchErrors(page);
    await page.goto('/tutor');
    const box = page.getByPlaceholder('Ask NEXA…');
    await box.fill('What does git add do?');
    await box.press('Enter');
    await expect(page.getByText(/staging area/i).last()).toBeVisible({ timeout: 20_000 });
    check();
  });

  test('command palette finds a lesson', async ({ page }) => {
    await page.goto('/dashboard');
    const input = page.getByPlaceholder(/search or run a command/i);
    // Retry until hydration has attached the shortcut listener.
    await expect(async () => {
      await page.keyboard.press('Control+k');
      await expect(input).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await input.fill('staging');
    await page.getByRole('option', { name: /staging area/i }).first().click();
    await expect(page).toHaveURL(/\/subjects\/git-github\//);
  });

  test('students cannot open admin pages', async ({ page }) => {
    await page.goto('/admin/users');
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

test.describe('signed out', () => {
  test('app pages redirect to login and APIs refuse', async ({ page, request }) => {
    await page.goto('/progress');
    await expect(page).toHaveURL(/\/login/);
    expect((await request.get('/api/ide/files')).status()).toBe(401);
    expect((await request.get('/api/search')).status()).toBe(401);
  });
});

test.describe('admin', () => {
  test.use({ storageState: ADMIN_STATE, viewport: { width: 1440, height: 900 } });

  test('a line that mocks students is refused', async ({ page }) => {
    await page.goto('/admin/nexa');
    await page.getByLabel('New line').fill('Ang bobo mo naman');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(/mocking the student/)).toBeVisible();
  });

  test('can add and delete a question', async ({ page }) => {
    await page.goto('/admin/questions');
    await page.getByRole('button', { name: 'New question' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Topic').fill('Ports');
    await dlg.getByLabel(/^Prompt/).fill('Which port does SSH use by default?');
    for (const [i, v] of ['21', '22', '80', '443'].entries()) await dlg.getByLabel(`Option ${i + 1}`, { exact: true }).fill(v);
    await dlg.getByLabel('Option 2 is correct').check();
    await dlg.getByLabel('Explanation').fill('SSH listens on port 22.');
    await dlg.getByRole('button', { name: 'Save question' }).click();
    const row = page.locator('li', { hasText: 'Which port does SSH use by default?' });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Delete question' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(row).toHaveCount(0);
  });
});
