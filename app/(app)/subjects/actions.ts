'use server';

import { and, eq } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';
import { awardXp, type AwardResult } from '@/services/gamification';

const lessonId = z.number().int().positive();

/** Opening a lesson: it becomes "Continue learning" and counts as in progress. */
export async function recordLessonVisit(id: number): Promise<void> {
  const user = await userOrThrow();
  const parsed = lessonId.parse(id);
  const [exists] = await db.select({ id: schema.lesson.id }).from(schema.lesson).where(eq(schema.lesson.id, parsed)).limit(1);
  if (!exists) return;
  await db.update(schema.profile).set({ lastLessonId: parsed }).where(eq(schema.profile.userId, user.id));
  await db.insert(schema.lessonProgress).values({ userId: user.id, lessonId: parsed, status: 'in_progress' }).onConflictDoNothing();
}

export type CompleteResult = AwardResult & { ok: true } | { ok: false; error: string };

/** Marks a lesson complete. XP is granted once per lesson, however many times this is called. */
export async function completeLesson(id: number): Promise<CompleteResult> {
  const user = await userOrThrow();
  const parsed = lessonId.safeParse(id);
  if (!parsed.success) return { ok: false, error: 'Invalid lesson.' };
  const [l] = await db.select({ id: schema.lesson.id, title: schema.lesson.title, xp: schema.lesson.xpReward }).from(schema.lesson).where(eq(schema.lesson.id, parsed.data)).limit(1);
  if (!l) return { ok: false, error: 'Lesson not found.' };
  const now = new Date();
  await db.insert(schema.lessonProgress).values({ userId: user.id, lessonId: l.id, status: 'completed', completedAt: now })
    .onConflictDoUpdate({
      target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId],
      set: { status: 'completed', completedAt: now, updatedAt: now },
      where: and(eq(schema.lessonProgress.userId, user.id), eq(schema.lessonProgress.lessonId, l.id)),
    });
  const award = await awardXp(user.id, l.xp, `Lesson: ${l.title}`, { type: 'lesson', id: l.id });
  refresh();
  return { ok: true, ...award };
}
