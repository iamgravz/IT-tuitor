import { expect, test as setup } from '@playwright/test';
import { ADMIN, ADMIN_STATE, STUDENT, STUDENT_STATE } from './helpers';

for (const [who, creds, file] of [['student', STUDENT, STUDENT_STATE], ['admin', ADMIN, ADMIN_STATE]] as const) {
  setup(`sign in as ${who}`, async ({ page }) => {
    expect(creds.password, `set SEED_${who.toUpperCase()}_PASSWORD`).not.toBe('');
    await page.goto('/login');
    await page.getByLabel('Email').fill(creds.email);
    await page.getByLabel('Password', { exact: true }).fill(creds.password);
    await page.getByRole('button', { name: /log in/i }).click();
    await page.waitForURL('**/dashboard');
    await page.context().storageState({ path: file });
  });
}
