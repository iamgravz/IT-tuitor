import 'server-only';
import { and, asc, count, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { localDate } from './gamification';

const { lesson, courseModule, subject, lessonProgress, quizAttempt, quiz, submission, codingChallenge, quizAnswer, question } = schema;

export type ContinueItem = {
  subject: string; subjectSlug: string; module: string; lesson: string; lessonId: number; summary: string;
  href: string; percent: number; completedInSubject: number; totalInSubject: number;
};

/** Where "Continue" goes: the last lesson opened, or the first unfinished lesson of the roadmap. */
export async function continueLearning(userId: string): Promise<ContinueItem | null> {
  const [last] = await db.select({ lessonId: schema.profile.lastLessonId }).from(schema.profile).where(eq(schema.profile.userId, userId));
  let lessonId = last?.lessonId ?? null;

  if (!lessonId) {
    const done = db.select({ id: lessonProgress.lessonId }).from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.status, 'completed')));
    const [first] = await db.select({ id: lesson.id }).from(lesson)
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .where(sql`${lesson.id} not in ${done}`)
      .orderBy(asc(courseModule.subjectId), asc(courseModule.position), asc(lesson.position)).limit(1);
    lessonId = first?.id ?? null;
  }
  if (!lessonId) return null;

  const [row] = await db.select({
    lessonId: lesson.id, lesson: lesson.title, slug: lesson.slug, module: courseModule.title, summary: courseModule.summary,
    subjectId: subject.id, subject: subject.title, subjectSlug: subject.slug,
  }).from(lesson)
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .innerJoin(subject, eq(subject.id, courseModule.subjectId))
    .where(eq(lesson.id, lessonId));
  if (!row) return null;

  const [totals] = await db.select({
    total: count(lesson.id),
    completed: sql<number>`count(${lessonProgress.lessonId}) filter (where ${lessonProgress.status} = 'completed')`.mapWith(Number),
  }).from(lesson)
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .leftJoin(lessonProgress, and(eq(lessonProgress.lessonId, lesson.id), eq(lessonProgress.userId, userId)))
    .where(eq(courseModule.subjectId, row.subjectId));

  const total = totals?.total ?? 0;
  const completed = totals?.completed ?? 0;
  return {
    subject: row.subject, subjectSlug: row.subjectSlug, module: row.module, lesson: row.lesson, lessonId: row.lessonId, summary: row.summary,
    href: `/subjects/${row.subjectSlug}/${row.slug}`,
    percent: total ? Math.round((completed / total) * 100) : 0, completedInSubject: completed, totalInSubject: total,
  };
}

export type Activity = { kind: 'lesson' | 'quiz' | 'challenge'; title: string; meta: string; href: string; at: Date };

export async function recentActivity(userId: string, limit = 6): Promise<Activity[]> {
  const [lessons, quizzes, subs] = await Promise.all([
    db.select({ title: lesson.title, slug: lesson.slug, subject: subject.title, subjectSlug: subject.slug, status: lessonProgress.status, at: lessonProgress.updatedAt })
      .from(lessonProgress)
      .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .innerJoin(subject, eq(subject.id, courseModule.subjectId))
      .where(eq(lessonProgress.userId, userId)).orderBy(desc(lessonProgress.updatedAt)).limit(limit),
    db.select({ title: quiz.title, slug: quiz.slug, score: quizAttempt.score, total: quizAttempt.total, at: quizAttempt.startedAt, done: quizAttempt.completedAt })
      .from(quizAttempt).innerJoin(quiz, eq(quiz.id, quizAttempt.quizId))
      .where(eq(quizAttempt.userId, userId)).orderBy(desc(quizAttempt.startedAt)).limit(limit),
    db.select({ title: codingChallenge.title, slug: codingChallenge.slug, passed: submission.passed, total: submission.total, at: submission.createdAt })
      .from(submission).innerJoin(codingChallenge, eq(codingChallenge.id, submission.challengeId))
      .where(eq(submission.userId, userId)).orderBy(desc(submission.createdAt)).limit(limit),
  ]);
  const items: Activity[] = [
    ...lessons.map((l) => ({ kind: 'lesson' as const, title: l.title, meta: `${l.subject} · ${l.status === 'completed' ? 'completed' : 'in progress'}`, href: `/subjects/${l.subjectSlug}/${l.slug}`, at: l.at })),
    ...quizzes.map((q) => ({ kind: 'quiz' as const, title: q.title, meta: q.done ? `Quiz · ${q.score}/${q.total}` : 'Quiz · unfinished', href: `/quizzes/${q.slug}`, at: q.done ?? q.at })),
    ...subs.map((s) => ({ kind: 'challenge' as const, title: s.title, meta: `Challenge · ${s.passed}/${s.total} tests`, href: `/practice/${s.slug}`, at: s.at })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}

export type Recommendation = { title: string; reason: string; href: string; kind: 'quiz' | 'challenge' | 'lesson' | 'git'; minutes: number };

/**
 * Up to three next steps. Weak quiz topics come first (practice what was missed),
 * then an unsolved challenge, then the Git lab.
 */
export async function recommendations(userId: string): Promise<Recommendation[]> {
  const out: Recommendation[] = [];

  const misses = await db.select({ subjectId: question.subjectId, topic: question.topic, n: count() })
    .from(quizAnswer)
    .innerJoin(quizAttempt, eq(quizAttempt.id, quizAnswer.attemptId))
    .innerJoin(question, eq(question.id, quizAnswer.questionId))
    .where(and(eq(quizAttempt.userId, userId), eq(quizAnswer.correct, false)))
    .groupBy(question.subjectId, question.topic).orderBy(desc(count())).limit(2);

  if (misses.length) {
    const quizzes = await db.select({ slug: quiz.slug, title: quiz.title, subjectId: quiz.subjectId }).from(quiz)
      .where(and(eq(quiz.published, true), inArray(quiz.subjectId, misses.map((m) => m.subjectId))));
    for (const m of misses) {
      const q = quizzes.find((x) => x.subjectId === m.subjectId);
      if (q) out.push({ title: `Practice ${m.topic}`, reason: `You missed ${m.n} question${m.n > 1 ? 's' : ''} on this recently.`, href: `/quizzes/${q.slug}`, kind: 'quiz', minutes: 10 });
    }
  }

  const solved = db.select({ id: submission.challengeId }).from(submission)
    .where(and(eq(submission.userId, userId), sql`${submission.passed} = ${submission.total}`));
  const [challenge] = await db.select({ slug: codingChallenge.slug, title: codingChallenge.title, difficulty: codingChallenge.difficulty })
    .from(codingChallenge).where(and(eq(codingChallenge.published, true), sql`${codingChallenge.id} not in ${solved}`))
    .orderBy(asc(codingChallenge.id)).limit(1);
  if (challenge) out.push({ title: challenge.title, reason: `A ${challenge.difficulty} coding challenge you haven't solved yet.`, href: `/practice/${challenge.slug}`, kind: 'challenge', minutes: 15 });

  out.push({ title: 'Resolve a Git merge conflict', reason: 'Stage, commit, branch and merge in the interactive repo.', href: '/git', kind: 'git', minutes: 10 });
  return out.slice(0, 3);
}

/** Today's challenge: the same for everyone on a given day, rotating through published challenges. */
export async function dailyChallenge(userId: string) {
  const all = await db.select({ id: codingChallenge.id, slug: codingChallenge.slug, title: codingChallenge.title, xp: codingChallenge.xpReward })
    .from(codingChallenge).where(eq(codingChallenge.published, true)).orderBy(asc(codingChallenge.id));
  if (!all.length) return null;
  const today = localDate();
  const dayNumber = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  const pick = all[dayNumber % all.length];
  const start = new Date(`${today}T00:00:00+08:00`);
  const [doneToday] = await db.select({ id: submission.id }).from(submission)
    .where(and(eq(submission.userId, userId), eq(submission.challengeId, pick.id), gte(submission.createdAt, start), sql`${submission.passed} = ${submission.total}`))
    .limit(1);
  return { ...pick, href: `/practice/${pick.slug}`, done: Boolean(doneToday) };
}

export type SubjectProgress = { slug: string; title: string; completed: number; total: number; percent: number };

export async function subjectProgress(userId: string): Promise<SubjectProgress[]> {
  const rows = await db.select({
    slug: subject.slug, title: subject.title,
    total: count(lesson.id),
    completed: sql<number>`count(${lessonProgress.lessonId}) filter (where ${lessonProgress.status} = 'completed')`.mapWith(Number),
  }).from(subject)
    .innerJoin(courseModule, eq(courseModule.subjectId, subject.id))
    .innerJoin(lesson, eq(lesson.moduleId, courseModule.id))
    .leftJoin(lessonProgress, and(eq(lessonProgress.lessonId, lesson.id), eq(lessonProgress.userId, userId)))
    .groupBy(subject.id, subject.slug, subject.title)
    .orderBy(asc(subject.id));
  return rows.map((r) => ({ ...r, percent: r.total ? Math.round((r.completed / r.total) * 100) : 0 }));
}
