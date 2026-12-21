import 'server-only';
import { and, asc, count, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema } from '@/lib/db/client';

export const MAX_FILES = 40;
export const MAX_FILE_BYTES = 100_000;

export const filePath = z.string().trim().min(1).max(120)
  .regex(/^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)*$/, 'Use letters, numbers, dots, dashes and / for folders.')
  .refine((p) => !p.split('/').some((seg) => seg === '.' || seg === '..'), 'No . or .. in paths.');

export const saveFileSchema = z.object({ name: filePath, content: z.string().max(MAX_FILE_BYTES, 'File too large (100 KB max).') });
export const renameSchema = z.object({ from: filePath, to: filePath });

/** The starter project every student gets: small, runnable, with one test file. */
export const STARTER: { name: string; content: string }[] = [
  { name: 'src/main.js', content: `// Run this file with the ▶ Run button (or Ctrl+Enter).
const { average, formatScore } = require('./utils');
const students = require('./data/students');

const scores = students.map((s) => s.score);
console.log('Students:', students.length);
console.log('Average:', formatScore(average(scores)));

const top = students.filter((s) => s.score >= 90).map((s) => s.name);
console.log('Top performers:', top);
` },
  { name: 'src/utils.js', content: `function average(numbers) {
  if (numbers.length === 0) return 0;
  const total = numbers.reduce((sum, n) => sum + n, 0);
  return total / numbers.length;
}

function formatScore(score) {
  return score.toFixed(1) + '%';
}

module.exports = { average, formatScore };
` },
  { name: 'src/utils.test.js', content: `// Open the Tests tab and press Run tests.
const { average, formatScore } = require('./utils');

test('average of a list', () => {
  expect(average([80, 90, 100])).toBe(90);
});

test('average of an empty list is 0', () => {
  expect(average([])).toBe(0);
});

test('formatScore adds one decimal and %', () => {
  expect(formatScore(87.25)).toBe('87.3%');
});
` },
  { name: 'src/data/students.js', content: `module.exports = [
  { name: 'Ana', score: 92 },
  { name: 'Ben', score: 78 },
  { name: 'Carlo', score: 85 },
  { name: 'Dana', score: 96 },
];
` },
  { name: 'README.md', content: `# student-project

A small JavaScript project for practice.

- \`src/main.js\`: entry point (Run)
- \`src/utils.js\`: helper functions
- \`src/utils.test.js\`: tests (Tests tab)

Code runs in a sandbox in your browser: no network, 5 second limit.
` },
  { name: 'package.json', content: `{
  "name": "student-project",
  "version": "1.0.0",
  "main": "src/main.js"
}
` },
];

export async function listFiles(userId: string) {
  let rows = await db.select({ name: schema.codeFile.name, content: schema.codeFile.content, updatedAt: schema.codeFile.updatedAt })
    .from(schema.codeFile).where(eq(schema.codeFile.userId, userId)).orderBy(asc(schema.codeFile.name));
  if (rows.length === 0) {
    await db.insert(schema.codeFile).values(STARTER.map((f) => ({ userId, ...f }))).onConflictDoNothing();
    rows = await db.select({ name: schema.codeFile.name, content: schema.codeFile.content, updatedAt: schema.codeFile.updatedAt })
      .from(schema.codeFile).where(eq(schema.codeFile.userId, userId)).orderBy(asc(schema.codeFile.name));
  }
  return rows;
}

export async function saveFile(userId: string, name: string, content: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const [existing] = await db.select({ id: schema.codeFile.id }).from(schema.codeFile)
    .where(and(eq(schema.codeFile.userId, userId), eq(schema.codeFile.name, name))).limit(1);
  if (!existing) {
    const [{ n }] = await db.select({ n: count() }).from(schema.codeFile).where(eq(schema.codeFile.userId, userId));
    if (n >= MAX_FILES) return { ok: false, error: `Projects can have up to ${MAX_FILES} files.` };
  }
  await db.insert(schema.codeFile).values({ userId, name, content })
    .onConflictDoUpdate({ target: [schema.codeFile.userId, schema.codeFile.name], set: { content, updatedAt: new Date() } });
  return { ok: true };
}

export async function deleteFile(userId: string, name: string) {
  await db.delete(schema.codeFile).where(and(eq(schema.codeFile.userId, userId), eq(schema.codeFile.name, name)));
}

export async function renameFile(userId: string, from: string, to: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const [clash] = await db.select({ id: schema.codeFile.id }).from(schema.codeFile)
    .where(and(eq(schema.codeFile.userId, userId), eq(schema.codeFile.name, to))).limit(1);
  if (clash) return { ok: false, error: `${to} already exists.` };
  await db.update(schema.codeFile).set({ name: to, updatedAt: new Date() })
    .where(and(eq(schema.codeFile.userId, userId), eq(schema.codeFile.name, from)));
  return { ok: true };
}

export async function resetProject(userId: string) {
  await db.delete(schema.codeFile).where(eq(schema.codeFile.userId, userId));
}
