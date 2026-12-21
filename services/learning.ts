import 'server-only';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { slugify } from '@/lib/format';

const { subject, courseModule, lesson, lessonProgress, learningPath, learningPathSubject, quiz, video } = schema;

export type LessonStatus = 'not_started' | 'in_progress' | 'completed';
export type OutlineLesson = { id: number; slug: string; title: string; kind: string; status: LessonStatus };
export type OutlineModule = { id: number; slug: string; title: string; summary: string; difficulty: string; minutes: number; lessons: OutlineLesson[] };

async function statuses(userId: string, lessonIds: number[]): Promise<Map<number, LessonStatus>> {
  if (!lessonIds.length) return new Map();
  const rows = await db.select({ id: lessonProgress.lessonId, status: lessonProgress.status }).from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), inArray(lessonProgress.lessonId, lessonIds)));
  return new Map(rows.map((r) => [r.id, r.status]));
}

/** A subject with its modules and lessons, each lesson with the student's status. */
export async function subjectOutline(slug: string, userId: string) {
  const [s] = await db.select().from(subject).where(eq(subject.slug, slug)).limit(1);
  if (!s) return null;
  const mods = await db.select().from(courseModule).where(eq(courseModule.subjectId, s.id)).orderBy(asc(courseModule.position));
  const less = mods.length
    ? await db.select({ id: lesson.id, slug: lesson.slug, title: lesson.title, kind: lesson.kind, moduleId: lesson.moduleId, position: lesson.position })
      .from(lesson).where(inArray(lesson.moduleId, mods.map((m) => m.id))).orderBy(asc(lesson.position))
    : [];
  const st = await statuses(userId, less.map((l) => l.id));
  const modules: OutlineModule[] = mods.map((m) => ({
    id: m.id, slug: m.slug, title: m.title, summary: m.summary, difficulty: m.difficulty, minutes: m.estimatedMinutes,
    lessons: less.filter((l) => l.moduleId === m.id).map((l) => ({ id: l.id, slug: l.slug, title: l.title, kind: l.kind, status: st.get(l.id) ?? 'not_started' })),
  }));
  const all = modules.flatMap((m) => m.lessons);
  const completed = all.filter((l) => l.status === 'completed').length;
  return { subject: s, modules, total: all.length, completed, percent: all.length ? Math.round((completed / all.length) * 100) : 0 };
}

export type RoadmapState = 'completed' | 'in_progress' | 'unlocked' | 'locked';
export type RoadmapItem = { slug: string; title: string; description: string; icon: string; total: number; completed: number; percent: number; state: RoadmapState; position: number };

/** The learning path in order. A subject unlocks when the one before it is at least half done (or has no lessons yet). */
export async function roadmap(userId: string): Promise<{ title: string; description: string; items: RoadmapItem[] }> {
  const [path] = await db.select().from(learningPath).orderBy(asc(learningPath.id)).limit(1);
  const order = path
    ? await db.select({ subjectId: learningPathSubject.subjectId, position: learningPathSubject.position }).from(learningPathSubject)
      .where(eq(learningPathSubject.pathId, path.id)).orderBy(asc(learningPathSubject.position))
    : [];
  const subjects = await db.select().from(subject).orderBy(asc(subject.id));
  const ordered = order.length
    ? order.map((o) => subjects.find((s) => s.id === o.subjectId)).filter((s): s is (typeof subjects)[number] => Boolean(s))
    : subjects;

  const lessonRows = await db.select({ id: lesson.id, subjectId: courseModule.subjectId }).from(lesson).innerJoin(courseModule, eq(courseModule.id, lesson.moduleId));
  const st = await statuses(userId, lessonRows.map((l) => l.id));

  let previousOpen = true;
  const items = ordered.map((s, i): RoadmapItem => {
    const ids = lessonRows.filter((l) => l.subjectId === s.id).map((l) => l.id);
    const completed = ids.filter((id) => st.get(id) === 'completed').length;
    const started = ids.some((id) => st.has(id));
    const percent = ids.length ? Math.round((completed / ids.length) * 100) : 0;
    let state: RoadmapState = !previousOpen ? 'locked' : ids.length && completed === ids.length ? 'completed' : started ? 'in_progress' : 'unlocked';
    if (started && state === 'locked') state = 'in_progress';
    previousOpen = state !== 'locked' && (ids.length === 0 || percent >= 50);
    return { slug: s.slug, title: s.title, description: s.description, icon: s.icon, total: ids.length, completed, percent, state, position: i + 1 };
  });
  return { title: path?.title ?? 'Roadmap', description: path?.description ?? '', items };
}

/** One lesson with everything its page needs. */
export async function lessonPage(subjectSlug: string, lessonSlug: string, userId: string) {
  const outline = await subjectOutline(subjectSlug, userId);
  if (!outline) return null;
  const [row] = await db.select().from(lesson).where(eq(lesson.slug, lessonSlug)).limit(1);
  if (!row) return null;
  const mod = outline.modules.find((m) => m.id === row.moduleId);
  if (!mod) return null; // the lesson belongs to another subject

  const flat = outline.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m.title })));
  const i = flat.findIndex((l) => l.id === row.id);
  const [vid] = row.videoId ? await db.select().from(video).where(eq(video.id, row.videoId)).limit(1) : [];
  const [relatedQuiz] = await db.select({ slug: quiz.slug, title: quiz.title }).from(quiz)
    .where(and(eq(quiz.subjectId, outline.subject.id), eq(quiz.published, true))).orderBy(asc(quiz.id)).limit(1);

  return {
    outline,
    module: mod,
    lesson: row,
    status: flat[i]?.status ?? 'not_started',
    position: { index: i + 1, total: flat.length },
    prev: i > 0 ? flat[i - 1] : null,
    next: i < flat.length - 1 ? flat[i + 1] : null,
    video: vid ?? null,
    quiz: relatedQuiz ?? null,
  };
}

/** Headings for the "On this page" list. */
export function headings(markdown: string): { level: number; text: string; id: string }[] {
  const out: { level: number; text: string; id: string }[] = [];
  let fence = false;
  for (const line of markdown.split('\n')) {
    if (line.trim().startsWith('```')) fence = !fence;
    const m = !fence && /^(##|###)\s+(.+)$/.exec(line);
    if (m) out.push({ level: m[1].length, text: m[2].replace(/[`*_]/g, ''), id: slugify(m[2]) });
  }
  return out;
}
