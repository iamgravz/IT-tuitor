import { asc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';
import { WorkspaceSwitcherClient } from './workspace-switcher-client';

/** The student's current subject is their "workspace": where Continue takes them. */
export async function WorkspaceSwitcher() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [subjects, [current]] = await Promise.all([
    db.select({ slug: schema.subject.slug, title: schema.subject.title }).from(schema.subject).orderBy(asc(schema.subject.id)),
    db
      .select({ slug: schema.subject.slug })
      .from(schema.profile)
      .innerJoin(schema.lesson, eq(schema.lesson.id, schema.profile.lastLessonId))
      .innerJoin(schema.courseModule, eq(schema.courseModule.id, schema.lesson.moduleId))
      .innerJoin(schema.subject, eq(schema.subject.id, schema.courseModule.subjectId))
      .where(eq(schema.profile.userId, user.id))
      .limit(1),
  ]);
  return <WorkspaceSwitcherClient subjects={subjects} current={current?.slug ?? null} />;
}
