import { asc, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';

export type SearchIndex = {
  continueHref: string | null;
  subjects: { title: string; href: string }[];
  lessons: { title: string; subject: string; href: string }[];
  quizzes: { title: string; href: string }[];
  exams: { title: string; href: string }[];
  challenges: { title: string; href: string }[];
  books: { title: string; href: string }[];
};

/** Everything the command palette can open. Titles only: no lesson bodies, no answers. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 });

  const [subjects, lessons, quizzes, exams, challenges, books, last] = await Promise.all([
    db.select({ slug: schema.subject.slug, title: schema.subject.title }).from(schema.subject).orderBy(asc(schema.subject.id)),
    db.select({ slug: schema.lesson.slug, title: schema.lesson.title, subject: schema.subject.title, subjectSlug: schema.subject.slug })
      .from(schema.lesson)
      .innerJoin(schema.courseModule, eq(schema.courseModule.id, schema.lesson.moduleId))
      .innerJoin(schema.subject, eq(schema.subject.id, schema.courseModule.subjectId))
      .orderBy(asc(schema.subject.id), asc(schema.courseModule.position), asc(schema.lesson.position)),
    db.select({ slug: schema.quiz.slug, title: schema.quiz.title }).from(schema.quiz).where(eq(schema.quiz.published, true)),
    db.select({ slug: schema.exam.slug, title: schema.exam.title }).from(schema.exam).where(eq(schema.exam.published, true)),
    db.select({ slug: schema.codingChallenge.slug, title: schema.codingChallenge.title }).from(schema.codingChallenge),
    db.select({ slug: schema.book.slug, title: schema.book.title }).from(schema.book),
    db.select({ slug: schema.lesson.slug, subjectSlug: schema.subject.slug })
      .from(schema.profile)
      .innerJoin(schema.lesson, eq(schema.lesson.id, schema.profile.lastLessonId))
      .innerJoin(schema.courseModule, eq(schema.courseModule.id, schema.lesson.moduleId))
      .innerJoin(schema.subject, eq(schema.subject.id, schema.courseModule.subjectId))
      .where(eq(schema.profile.userId, user.id)).limit(1),
  ]);

  const body: SearchIndex = {
    continueHref: last[0] ? `/subjects/${last[0].subjectSlug}/${last[0].slug}` : null,
    subjects: subjects.map((s) => ({ title: s.title, href: `/subjects/${s.slug}` })),
    lessons: lessons.map((l) => ({ title: l.title, subject: l.subject, href: `/subjects/${l.subjectSlug}/${l.slug}` })),
    quizzes: quizzes.map((q) => ({ title: q.title, href: `/quizzes/${q.slug}` })),
    exams: exams.map((e) => ({ title: e.title, href: `/exams/${e.slug}` })),
    challenges: challenges.map((c) => ({ title: c.title, href: `/practice/${c.slug}` })),
    books: books.map((b) => ({ title: b.title, href: `/books/${b.slug}` })),
  };
  return Response.json(body, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
