// Database setup: applies the migrations in drizzle/, then seeds content and demo accounts if the database is empty.
//
//   npm run db:setup              upgrade: apply new migrations, seed only an empty database
//   npm run db:setup -- --fresh   delete everything and rebuild (refused when NODE_ENV=production)
//
// Uses DATABASE_URL (PostgreSQL) when set, otherwise PGlite in PGLITE_DIR (default .data/pglite).
// Demo passwords come from SEED_ADMIN_PASSWORD and SEED_STUDENT_PASSWORD; without them, random ones are printed once.

import { mkdirSync, rmSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { hashPassword } from 'better-auth/crypto';
import * as schema from '../lib/db/schema';
import { LINES } from '../lib/ai/nexa/lines';
import { EVENT_TO_CONTEXT, TONES, type TutorEvent } from '../lib/ai/nexa/types';
import { ROADMAP, SUBJECTS, VIDEOS } from '../lib/db/seed/curriculum';
import { EXAMS, QUESTIONS, QUIZZES } from '../lib/db/seed/assessment';
import { BADGES, CHALLENGES } from '../lib/db/seed/practice';
import { BOOKS } from '../lib/db/seed/library';

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const fresh = process.argv.includes('--fresh');
const quiet = process.argv.includes('--quiet');
const log = (...a: unknown[]) => { if (!quiet) console.log(...a); };

async function connect(): Promise<{ db: Db; close: () => Promise<void>; where: string }> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import('postgres');
    const { drizzle } = await import('drizzle-orm/postgres-js');
    const { migrate } = await import('drizzle-orm/postgres-js/migrator');
    const client = postgres(url, { max: 1, onnotice: () => {} });
    const db = drizzle(client, { schema });
    if (fresh) await resetSchema(db as unknown as Db);
    await migrate(db, { migrationsFolder: 'drizzle' });
    return { db: db as unknown as Db, close: () => client.end(), where: new URL(url).host + new URL(url).pathname };
  }
  const dir = process.env.PGLITE_DIR || '.data/pglite';
  if (fresh) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: 'drizzle' });
  return { db: db as unknown as Db, close: () => client.close(), where: `PGlite (${dir})` };
}

async function resetSchema(db: Db) {
  if (process.env.NODE_ENV === 'production') throw new Error('--fresh is refused when NODE_ENV=production.');
  await db.execute(sql`drop schema if exists public cascade`);
  await db.execute(sql`drop schema if exists drizzle cascade`);
  await db.execute(sql`create schema public`);
}

/* ---------- Content ---------- */

async function seedContent(db: Db) {
  const subjectIds = new Map<string, number>();
  for (const s of SUBJECTS) {
    const [row] = await db.insert(schema.subject).values({
      slug: s.slug, title: s.title, description: s.description, icon: s.icon, accent: s.accent,
    }).returning({ id: schema.subject.id });
    subjectIds.set(s.slug, row.id);
  }

  const [path] = await db.insert(schema.learningPath).values({
    slug: ROADMAP.slug, title: ROADMAP.title, description: ROADMAP.description,
  }).returning({ id: schema.learningPath.id });
  await db.insert(schema.learningPathSubject).values(
    ROADMAP.subjects.map((slug, i) => ({ pathId: path.id, subjectId: subjectIds.get(slug)!, position: i + 1 })),
  );

  const videoIds = new Map<string, number>();
  for (const [key, v] of Object.entries(VIDEOS)) {
    const [row] = await db.insert(schema.video).values({
      title: v.title, url: v.url, durationSeconds: v.durationSeconds,
      checkpoints: v.checkpoints.map((c) => ({ ...c, options: [...c.options] })),
    }).returning({ id: schema.video.id });
    videoIds.set(key, row.id);
  }

  const moduleIds = new Map<string, number>();
  const lessonIds = new Map<string, number>();
  for (const s of SUBJECTS) {
    for (const [mi, m] of s.modules.entries()) {
      const [mod] = await db.insert(schema.courseModule).values({
        subjectId: subjectIds.get(s.slug)!, slug: m.slug, title: m.title, summary: m.summary,
        position: mi + 1, difficulty: m.difficulty, estimatedMinutes: m.minutes,
      }).returning({ id: schema.courseModule.id });
      moduleIds.set(m.slug, mod.id);
      for (const [li, l] of m.lessons.entries()) {
        const [les] = await db.insert(schema.lesson).values({
          moduleId: mod.id, slug: l.slug, title: l.title, position: li + 1,
          kind: l.kind ?? (l.simulation ? 'interactive' : 'reading'),
          content: l.content.trim(), simulation: l.simulation ?? null,
          videoId: l.video ? videoIds.get(l.video)! : null, xpReward: l.xp ?? 20,
        }).returning({ id: schema.lesson.id });
        lessonIds.set(l.slug, les.id);
      }
    }
  }

  for (const b of BOOKS) {
    const [row] = await db.insert(schema.book).values({
      slug: b.slug, title: b.title, author: b.author, description: b.description,
      subjectId: subjectIds.get(b.subject)!, difficulty: b.difficulty, estimatedMinutes: b.minutes,
    }).returning({ id: schema.book.id });
    await db.insert(schema.bookSection).values(
      b.sections.map((s, i) => ({ bookId: row.id, position: i + 1, title: s.title, content: s.content.trim() })),
    );
  }

  const questionIds = new Map<string, number>();
  for (const q of QUESTIONS) {
    const [row] = await db.insert(schema.question).values({
      subjectId: subjectIds.get(q.subject)!, topic: q.topic, type: q.type, prompt: q.prompt, code: q.code ?? null,
      options: q.options ?? null, answer: q.answer, explanation: q.explanation, hint: q.hint ?? null,
      difficulty: q.difficulty ?? 'beginner',
    }).returning({ id: schema.question.id });
    questionIds.set(q.key, row.id);
  }

  const quizIds = new Map<string, number>();
  for (const z of QUIZZES) {
    const [row] = await db.insert(schema.quiz).values({
      slug: z.slug, title: z.title, description: z.description, subjectId: subjectIds.get(z.subject)!,
      moduleId: moduleIds.get(z.module) ?? null, timeLimitSeconds: z.timeLimitSeconds ?? null,
    }).returning({ id: schema.quiz.id });
    quizIds.set(z.slug, row.id);
    await db.insert(schema.quizQuestion).values(
      z.questions.map((key, i) => ({ quizId: row.id, questionId: questionIds.get(key)!, position: i + 1 })),
    );
  }

  for (const e of EXAMS) {
    const [row] = await db.insert(schema.exam).values({
      slug: e.slug, title: e.title, description: e.description, subjectId: subjectIds.get(e.subject)!,
      durationMinutes: e.durationMinutes, passingPercent: e.passingPercent, maxAttempts: e.maxAttempts,
      allowHints: e.allowHints, feedbackMode: e.feedbackMode,
    }).returning({ id: schema.exam.id });
    await db.insert(schema.examQuestion).values(
      e.questions.map((key, i) => ({ examId: row.id, questionId: questionIds.get(key)!, position: i + 1 })),
    );
  }

  const challengeIds = new Map<string, number>();
  for (const c of CHALLENGES) {
    const [row] = await db.insert(schema.codingChallenge).values({
      slug: c.slug, title: c.title, subjectId: subjectIds.get(c.subject)!, difficulty: c.difficulty,
      prompt: c.prompt, functionName: c.functionName, starterCode: c.starterCode, tests: c.tests, hints: c.hints, xpReward: c.xp,
    }).returning({ id: schema.codingChallenge.id });
    challengeIds.set(c.slug, row.id);
  }

  await db.insert(schema.badge).values(BADGES);
  await seedWitty(db);
  await db.insert(schema.appSetting).values([
    { key: 'nexa.defaultTone', value: 'friendly' },
    { key: 'nexa.humorEnabled', value: true },
    { key: 'nexa.aiEnabled', value: true },
  ]);

  return { subjectIds, lessonIds, quizIds, questionIds, challengeIds };
}

/** NEXA's built-in lines become the admin-editable witty response library, plus category lines from the spec. */
async function seedWitty(db: Db) {
  const rows: Array<typeof schema.wittyResponse.$inferInsert> = [];
  for (const [event, byTone] of Object.entries(LINES) as Array<[TutorEvent, (typeof LINES)[TutorEvent]]>) {
    for (const tone of TONES) {
      for (const language of ['en', 'fil'] as const) {
        for (const response of byTone[tone][language]) {
          rows.push({ category: 'general', context: EVENT_TO_CONTEXT[event], response, language, humorLevel: tone });
        }
      }
    }
  }
  const extra: Array<[string, typeof schema.wittyContextEnum.enumValues[number], 'en' | 'fil', string]> = [
    ['git', 'wrong_answer', 'fil', 'Oops 😅 Nag-checkout tayo sa maling branch.'],
    ['git', 'wrong_answer', 'en', 'Oops 😅 We checked out the wrong branch.'],
    ['git', 'correct_answer', 'fil', 'AYAN! Na-merge na ang brain cells. 🧠🔥'],
    ['git', 'correct_answer', 'en', 'Merged successfully. No conflicts in that brain. 🧠🔥'],
    ['sql', 'correct_answer', 'en', 'INNER JOIN secured. Database approved. 🗄️✅'],
    ['sql', 'correct_answer', 'fil', 'INNER JOIN secured. Database approved. 🗄️✅'],
    ['sql', 'wrong_answer', 'fil', 'Query returned 0 rows. 😂 Let\'s populate the table.'],
    ['networking', 'correct_answer', 'en', 'Ping successful! At least we\'re communicating. 😂'],
    ['networking', 'wrong_answer', 'fil', 'Request timed out. Retry natin ang handshake.'],
    ['security', 'correct_answer', 'fil', 'Authentication successful. Welcome back, hacker—este, student. 😂'],
    ['security', 'wrong_answer', 'en', 'Access denied. The firewall isn\'t letting this one through yet. 😂'],
    ['general', 'wrong_answer', 'fil', '404: Correct answer not found. Pero kaya natin \'yan hanapin. 😂'],
  ];
  for (const [category, context, language, response] of extra) {
    rows.push({ category, context, response, language, humorLevel: 'friendly' });
  }
  await db.insert(schema.wittyResponse).values(rows);
}

/* ---------- Accounts and demo progress ---------- */

async function createAccount(db: Db, email: string, name: string, role: 'STUDENT' | 'ADMIN', password: string) {
  const id = randomUUID();
  await db.insert(schema.user).values({ id, email, name, role, emailVerified: true });
  await db.insert(schema.account).values({
    id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password: await hashPassword(password),
  });
  await db.insert(schema.profile).values({ userId: id, displayName: name.split(' ')[0] });
  await db.insert(schema.streak).values({ userId: id });
  return id;
}

async function seedDemo(db: Db, ids: Awaited<ReturnType<typeof seedContent>>) {
  const generated: string[] = [];
  const pw = (envName: string) => {
    const v = process.env[envName];
    if (v) return v;
    const made = randomBytes(9).toString('base64url');
    generated.push(`${envName}=${made}`);
    return made;
  };
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@nexa.local').toLowerCase();
  const studentEmail = (process.env.SEED_STUDENT_EMAIL || 'student@nexa.local').toLowerCase();
  await createAccount(db, adminEmail, 'NEXA Admin', 'ADMIN', pw('SEED_ADMIN_PASSWORD'));
  const studentId = await createAccount(db, studentEmail, 'Demo Student', 'STUDENT', pw('SEED_STUDENT_PASSWORD'));

  // A student partway through Git Branching, with a 7-day streak: the dashboard has something to show.
  const days = (n: number) => new Date(Date.now() - n * 86_400_000);
  const done = ['what-is-git', 'repositories', 'staging-area', 'commits', 'branches', 'variables-and-conditions', 'select-where'];
  for (const [i, slug] of done.entries()) {
    await db.insert(schema.lessonProgress).values({ userId: studentId, lessonId: ids.lessonIds.get(slug)!, status: 'completed', completedAt: days(7 - i) });
    await db.insert(schema.xpTransaction).values({ userId: studentId, amount: 20, reason: `Finished a lesson`, sourceType: 'lesson', sourceId: String(ids.lessonIds.get(slug)), createdAt: days(7 - i) });
  }
  await db.insert(schema.lessonProgress).values({ userId: studentId, lessonId: ids.lessonIds.get('switching-branches')!, status: 'in_progress' });
  await db.update(schema.profile).set({ lastLessonId: ids.lessonIds.get('switching-branches')! }).where(sql`${schema.profile.userId} = ${studentId}`);
  await db.insert(schema.xpTransaction).values([
    { userId: studentId, amount: 60, reason: 'Git Basics Quiz: 6 correct', sourceType: 'quiz_attempt', sourceId: 'seed-1', createdAt: days(3) },
    { userId: studentId, amount: 50, reason: 'Passed "Find the maximum"', sourceType: 'challenge', sourceId: String(ids.challengeIds.get('find-the-max')), createdAt: days(2) },
  ]);
  const [attempt] = await db.insert(schema.quizAttempt).values({
    userId: studentId, quizId: ids.quizIds.get('git-basics-quiz')!, startedAt: days(3), completedAt: days(3), score: 6, total: 8,
  }).returning({ id: schema.quizAttempt.id });
  const gitBasics = QUIZZES.find((q) => q.slug === 'git-basics-quiz')!.questions;
  await db.insert(schema.quizAnswer).values(gitBasics.map((key, i) => ({
    attemptId: attempt.id, questionId: ids.questionIds.get(key)!, response: 0, correct: i !== 0 && i !== 5, answeredAt: days(3),
  })));
  await db.insert(schema.submission).values({
    userId: studentId, challengeId: ids.challengeIds.get('find-the-max')!, code: CHALLENGES[1].starterCode.replace('let max = 0', 'let max = nums[0]'), passed: 3, total: 3, createdAt: days(2),
  });
  const today = new Date().toISOString().slice(0, 10);
  await db.update(schema.streak).set({ current: 7, longest: 9, lastActiveDate: today }).where(sql`${schema.streak.userId} = ${studentId}`);
  const [firstCommit] = await db.select({ id: schema.badge.id }).from(schema.badge).where(sql`${schema.badge.slug} = 'first-commit'`);
  const [onFire] = await db.select({ id: schema.badge.id }).from(schema.badge).where(sql`${schema.badge.slug} = 'on-fire'`);
  await db.insert(schema.userBadge).values([{ userId: studentId, badgeId: firstCommit.id, earnedAt: days(7) }, { userId: studentId, badgeId: onFire.id, earnedAt: days(0) }]);

  return { adminEmail, studentEmail, generated };
}

async function main() {
  const { db, close, where } = await connect();
  try {
    log(`Database: ${where}. Migrations applied.`);
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.subject);
    if (count > 0) {
      log('Content is already there; nothing seeded. Use --fresh to rebuild.');
      return;
    }
    const ids = await seedContent(db);
    const demo = await seedDemo(db, ids);
    log(`Seeded ${SUBJECTS.length} subjects, ${QUESTIONS.length} questions, ${QUIZZES.length} quizzes, ${EXAMS.length} exams, ${CHALLENGES.length} challenges, ${BOOKS.length} books.`);
    log(`Accounts: ${demo.adminEmail} (admin), ${demo.studentEmail} (student).`);
    if (demo.generated.length) {
      log('Generated passwords (shown once; set these in .env to choose your own):');
      for (const g of demo.generated) log(`  ${g}`);
    }
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
