import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';

export const GIT_STEPS = ['flow', 'branch', 'conflict'] as const;
export type GitStep = (typeof GIT_STEPS)[number];
export const GIT_STEP_LABELS: Record<GitStep, string> = { flow: 'add, commit, push', branch: 'branch and merge', conflict: 'merge conflict' };

/** Steps this student has finished (each pays XP once, as sourceType 'git_lab'). */
export async function gitStepsDone(userId: string): Promise<GitStep[]> {
  const rows = await db.select({ id: schema.xpTransaction.sourceId }).from(schema.xpTransaction)
    .where(and(eq(schema.xpTransaction.userId, userId), eq(schema.xpTransaction.sourceType, 'git_lab')));
  return rows.map((r) => r.id).filter((id): id is GitStep => (GIT_STEPS as readonly string[]).includes(id));
}
