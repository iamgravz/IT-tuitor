import 'server-only';
import { and, count, countDistinct, eq, sql, sum } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import type { BadgeRule } from '@/lib/db/schema';

const TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Manila';

/** Today's date (YYYY-MM-DD) where the students are, not where the server is. */
export function localDate(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export async function xpTotal(userId: string): Promise<number> {
  const [row] = await db.select({ total: sum(schema.xpTransaction.amount) }).from(schema.xpTransaction).where(eq(schema.xpTransaction.userId, userId));
  return Number(row?.total ?? 0);
}

export type AwardResult = { awarded: number; newBadges: Array<{ name: string; description: string; icon: string }> };

/**
 * Gives XP once per source (the unique key on user + sourceType + sourceId), keeps the streak,
 * and unlocks any badges the student has now earned.
 */
export async function awardXp(
  userId: string,
  amount: number,
  reason: string,
  source: { type: string; id: string | number },
): Promise<AwardResult> {
  const inserted = amount > 0
    ? await db.insert(schema.xpTransaction)
      .values({ userId, amount, reason, sourceType: source.type, sourceId: String(source.id) })
      .onConflictDoNothing()
      .returning({ id: schema.xpTransaction.id })
    : [];
  await touchStreak(userId);
  const newBadges = await checkBadges(userId);
  return { awarded: inserted.length ? amount : 0, newBadges };
}

/** Counts today as active. Yesterday active → streak + 1; a gap → back to 1. */
export async function touchStreak(userId: string): Promise<void> {
  const today = localDate();
  const yesterday = localDate(new Date(Date.now() - 86_400_000));
  const [row] = await db.select().from(schema.streak).where(eq(schema.streak.userId, userId));
  if (!row) {
    await db.insert(schema.streak).values({ userId, current: 1, longest: 1, lastActiveDate: today }).onConflictDoNothing();
    return;
  }
  if (row.lastActiveDate === today) return;
  const current = row.lastActiveDate === yesterday ? row.current + 1 : 1;
  await db.update(schema.streak)
    .set({ current, longest: Math.max(row.longest, current), lastActiveDate: today })
    .where(eq(schema.streak.userId, userId));
}

/** The streak as the student sees it: a streak not continued yesterday or today has ended. */
export async function currentStreak(userId: string): Promise<{ current: number; longest: number; activeToday: boolean }> {
  const [row] = await db.select().from(schema.streak).where(eq(schema.streak.userId, userId));
  if (!row) return { current: 0, longest: 0, activeToday: false };
  const today = localDate();
  const yesterday = localDate(new Date(Date.now() - 86_400_000));
  const alive = row.lastActiveDate === today || row.lastActiveDate === yesterday;
  return { current: alive ? row.current : 0, longest: row.longest, activeToday: row.lastActiveDate === today };
}

async function ruleMet(userId: string, rule: BadgeRule): Promise<boolean> {
  switch (rule.kind) {
    case 'xp_total':
      return (await xpTotal(userId)) >= rule.min;
    case 'streak': {
      const s = await currentStreak(userId);
      return Math.max(s.current, s.longest) >= rule.days;
    }
    case 'quiz_perfect': {
      const [r] = await db.select({ n: count() }).from(schema.quizAttempt).where(and(
        eq(schema.quizAttempt.userId, userId),
        sql`${schema.quizAttempt.completedAt} is not null and ${schema.quizAttempt.score} = ${schema.quizAttempt.total}`,
      ));
      return r.n > 0;
    }
    case 'quizzes_completed': {
      const [r] = await db.select({ n: count() }).from(schema.quizAttempt).where(and(
        eq(schema.quizAttempt.userId, userId), sql`${schema.quizAttempt.completedAt} is not null`,
      ));
      return r.n >= rule.min;
    }
    case 'challenge_passed': {
      const [r] = await db.select({ n: countDistinct(schema.submission.challengeId) }).from(schema.submission).where(and(
        eq(schema.submission.userId, userId), sql`${schema.submission.passed} = ${schema.submission.total}`,
      ));
      return r.n >= rule.min;
    }
    case 'subject_lessons': {
      const q = db.select({ n: count() }).from(schema.lessonProgress)
        .innerJoin(schema.lesson, eq(schema.lesson.id, schema.lessonProgress.lessonId))
        .innerJoin(schema.courseModule, eq(schema.courseModule.id, schema.lesson.moduleId))
        .innerJoin(schema.subject, eq(schema.subject.id, schema.courseModule.subjectId));
      const [r] = await q.where(and(
        eq(schema.lessonProgress.userId, userId),
        eq(schema.lessonProgress.status, 'completed'),
        rule.subject === '*' ? sql`true` : eq(schema.subject.slug, rule.subject),
      ));
      return r.n >= rule.min;
    }
    case 'wrong_then_right': {
      const [r] = await db.select({ n: count() }).from(schema.quizAnswer)
        .innerJoin(schema.quizAttempt, eq(schema.quizAttempt.id, schema.quizAnswer.attemptId))
        .where(and(eq(schema.quizAttempt.userId, userId), eq(schema.quizAnswer.correct, true), sql`${schema.quizAnswer.tries} > 1`));
      return r.n > 0;
    }
    case 'exam_passed': {
      const [r] = await db.select({ n: count() }).from(schema.examAttempt)
        .innerJoin(schema.exam, eq(schema.exam.id, schema.examAttempt.examId))
        .where(and(
          eq(schema.examAttempt.userId, userId),
          sql`${schema.examAttempt.score} is not null and ${schema.examAttempt.score} * 100 >= ${schema.exam.passingPercent} * ${schema.examAttempt.total}`,
        ));
      return r.n > 0;
    }
    case 'git_lab': {
      const [r] = await db.select({ n: count() }).from(schema.xpTransaction).where(and(
        eq(schema.xpTransaction.userId, userId), eq(schema.xpTransaction.sourceType, 'git_lab'),
      ));
      return r.n > 0;
    }
  }
}

/** Unlocks every badge whose rule is now met; returns the new ones for the unlock animation. */
export async function checkBadges(userId: string): Promise<AwardResult['newBadges']> {
  const owned = await db.select({ id: schema.userBadge.badgeId }).from(schema.userBadge).where(eq(schema.userBadge.userId, userId));
  const ownedIds = new Set(owned.map((o) => o.id));
  const all = await db.select().from(schema.badge);
  const unlocked: AwardResult['newBadges'] = [];
  for (const b of all) {
    if (ownedIds.has(b.id)) continue;
    if (await ruleMet(userId, b.rule)) {
      const rows = await db.insert(schema.userBadge).values({ userId, badgeId: b.id }).onConflictDoNothing().returning();
      if (rows.length) unlocked.push({ name: b.name, description: b.description, icon: b.icon });
    }
  }
  return unlocked;
}
