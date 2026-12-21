import 'server-only';
import { and, asc, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { levelFromXp, levelTitle } from '@/lib/gamification';
import { currentStreak, localDate, xpTotal } from './gamification';

const { quizAnswer, quizAttempt, examAnswer, examAttempt, question, xpTransaction, badge, userBadge } = schema;

export type TopicAccuracy = { topic: string; correct: number; total: number; percent: number };

/** Accuracy per topic across every quiz and exam answer (exam answers count once graded). */
export async function topicAccuracy(userId: string): Promise<TopicAccuracy[]> {
  const quiz = await db.select({ topic: question.topic, correct: quizAnswer.correct }).from(quizAnswer)
    .innerJoin(quizAttempt, eq(quizAttempt.id, quizAnswer.attemptId)).innerJoin(question, eq(question.id, quizAnswer.questionId))
    .where(eq(quizAttempt.userId, userId));
  const exam = await db.select({ topic: question.topic, correct: examAnswer.correct }).from(examAnswer)
    .innerJoin(examAttempt, eq(examAttempt.id, examAnswer.attemptId)).innerJoin(question, eq(question.id, examAnswer.questionId))
    .where(and(eq(examAttempt.userId, userId), isNotNull(examAnswer.correct)));
  const map = new Map<string, { correct: number; total: number }>();
  for (const r of [...quiz, ...exam]) {
    const t = map.get(r.topic) ?? { correct: 0, total: 0 };
    t.total += 1;
    if (r.correct) t.correct += 1;
    map.set(r.topic, t);
  }
  return [...map.entries()].map(([topic, t]) => ({ topic, ...t, percent: Math.round((t.correct / t.total) * 100) }))
    .sort((a, b) => b.percent - a.percent || b.total - a.total);
}

export type XpDay = { date: string; xp: number };

/** XP earned per day for the last `days` days, in the students' timezone, oldest first. */
export async function xpByDay(userId: string, days = 14): Promise<XpDay[]> {
  const since = new Date(Date.now() - (days + 1) * 86_400_000);
  const rows = await db.select({ amount: xpTransaction.amount, at: xpTransaction.createdAt }).from(xpTransaction)
    .where(and(eq(xpTransaction.userId, userId), gte(xpTransaction.createdAt, since)));
  const out: XpDay[] = [];
  for (let i = days - 1; i >= 0; i--) out.push({ date: localDate(new Date(Date.now() - i * 86_400_000)), xp: 0 });
  const byDate = new Map(out.map((d) => [d.date, d]));
  for (const r of rows) {
    const d = byDate.get(localDate(r.at));
    if (d) d.xp += r.amount;
  }
  return out;
}

export async function overview(userId: string) {
  const [xp, streak] = await Promise.all([xpTotal(userId), currentStreak(userId)]);
  const lvl = levelFromXp(xp);
  return { xp, ...lvl, title: levelTitle(lvl.level), streak };
}

export async function badges(userId: string) {
  const all = await db.select().from(badge).orderBy(asc(badge.id));
  const mine = await db.select({ id: userBadge.badgeId, at: userBadge.earnedAt }).from(userBadge).where(eq(userBadge.userId, userId));
  const earned = new Map(mine.map((m) => [m.id, m.at]));
  return all.map((b) => ({ slug: b.slug, name: b.name, description: b.description, icon: b.icon, earnedAt: earned.get(b.id)?.toISOString() ?? null }));
}

export async function xpHistory(userId: string, limit = 12) {
  return db.select({ id: xpTransaction.id, amount: xpTransaction.amount, reason: xpTransaction.reason, at: xpTransaction.createdAt })
    .from(xpTransaction).where(eq(xpTransaction.userId, userId)).orderBy(desc(xpTransaction.createdAt), desc(sql`${xpTransaction.id}`)).limit(limit);
}
