import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Locally, the seed passwords live in .env; CI sets them in the workflow.
if (existsSync('.env')) process.loadEnvFile('.env');

// End-to-end tests run against their own dev server (port 3100) and their own freshly seeded
// PGlite database (.data/pglite-e2e), so they never touch your development data.
// Seed passwords come from the environment (SEED_STUDENT_PASSWORD, SEED_ADMIN_PASSWORD), as in .env.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    // Locally, use the installed Chrome; CI installs Playwright's Chromium.
    ...(process.env.CI ? {} : { channel: 'chrome' }),
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }) }, dependencies: ['setup'] },
  ],
  webServer: {
    command: `npm run db:setup -- --fresh && npx next dev --port ${PORT}`,
    url: `${baseURL}/login`,
    timeout: 240_000,
    // Always a fresh server and database: flows use up exam attempts and award XP once.
    // PW_REUSE=1 runs against a server that is already up (debugging only).
    reuseExistingServer: Boolean(process.env.PW_REUSE),
    env: {
      PGLITE_DIR: '.data/pglite-e2e',
      NEXT_DIST_DIR: '.next-e2e',
      BETTER_AUTH_URL: baseURL,
    },
  },
});
