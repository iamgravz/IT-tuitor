import 'server-only';
import { and, asc, count, desc, eq, gte, ilike, isNotNull, ne, or, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { localDate } from './gamification';
import { tutorMode } from './ai/tutor';

// Every function here assumes the caller already checked the admin role (actions use adminOrThrow,
// pages use requireAdmin). Every change is written to admin_action.

const { user, quizAttempt, examAttempt, exam, lessonProgress, question, subject, wittyResponse, adminAction, appSetting, quiz, codingChallenge, xpTransaction } = schema;

export async function logAction(adminId: string, action: string, entityType: string, entityId: string | number, details: Record<string, unknown> = {}) {
  await db.insert(adminAction).values({ adminId, action, entityType, entityId: String(entityId), details });
}

/* ---------- Overview ---------- */

export async function adminOverview(adminId: string) {
  const today = localDate();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const [[users], [students], [activeWeek], [lessonsDone], quizzes, exams, weakTopics, actions, mode] = await Promise.all([
    db.select({ n: count() }).from(user),
    db.select({ n: count() }).from(user).where(eq(user.role, 'STUDENT')),
    db.select({ n: sql<number>`count(distinct ${xpTransaction.userId})`.mapWith(Number) }).from(xpTransaction).where(gte(xpTransaction.createdAt, weekAgo)),
    db.select({ n: count() }).from(lessonProgress).where(eq(lessonProgress.status, 'completed')),
    db.select({ score: quizAttempt.score, total: quizAttempt.total }).from(quizAttempt).where(isNotNull(quizAttempt.completedAt)),
    db.select({ score: examAttempt.score, total: examAttempt.total, pass: exam.passingPercent }).from(examAttempt)
      .innerJoin(exam, eq(exam.id, examAttempt.examId)).where(isNotNull(examAttempt.score)),
    db.select({
      topic: question.topic,
      total: count(),
      wrong: sql<number>`count(*) filter (where not ${schema.quizAnswer.correct})`.mapWith(Number),
    }).from(schema.quizAnswer).innerJoin(question, eq(question.id, schema.quizAnswer.questionId))
      .groupBy(question.topic).having(sql`count(*) >= 2`).orderBy(desc(sql`count(*) filter (where not ${schema.quizAnswer.correct})::float / count(*)`)).limit(6),
    db.select({ id: adminAction.id, action: adminAction.action, entityType: adminAction.entityType, entityId: adminAction.entityId, at: adminAction.createdAt, by: user.name })
      .from(adminAction).leftJoin(user, eq(user.id, adminAction.adminId)).orderBy(desc(adminAction.createdAt)).limit(10),
    tutorMode(adminId),
  ]);
  const avg = (rows: Array<{ score: number | null; total: number }>) => {
    const t = rows.filter((r) => r.total > 0);
    return t.length ? Math.round(t.reduce((s, r) => s + (r.score ?? 0) / r.total, 0) / t.length * 100) : null;
  };
  return {
    today,
    users: users.n, students: students.n, activeWeek: activeWeek.n, lessonsDone: lessonsDone.n,
    quizAttempts: quizzes.length, quizAverage: avg(quizzes),
    examAttempts: exams.length,
    examPassRate: exams.length ? Math.round((exams.filter((e) => (e.score ?? 0) * 100 >= e.pass * e.total).length / exams.length) * 100) : null,
    weakTopics: weakTopics.map((w) => ({ topic: w.topic, total: w.total, wrong: w.wrong, percent: Math.round((w.wrong / w.total) * 100) })),
    actions,
    aiMode: mode === 'locked' ? 'claude' : mode,
  };
}

/* ---------- Users ---------- */

export async function listUsers(q: string) {
  const where = q ? or(ilike(user.name, `%${q}%`), ilike(user.email, `%${q}%`)) : undefined;
  const rows = await db.select({
    id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt,
    xp: sql<number>`coalesce(sum(${xpTransaction.amount}), 0)`.mapWith(Number),
  }).from(user).leftJoin(xpTransaction, eq(xpTransaction.userId, user.id)).where(where)
    .groupBy(user.id).orderBy(asc(user.createdAt)).limit(200);
  return rows;
}

export async function setRole(adminId: string, userId: string, role: 'STUDENT' | 'ADMIN'): Promise<{ ok: true } | { ok: false; error: string }> {
  if (userId === adminId && role !== 'ADMIN') return { ok: false, error: "You can't remove your own admin role. Ask another admin." };
  if (role === 'STUDENT') {
    const [{ n }] = await db.select({ n: count() }).from(user).where(and(eq(user.role, 'ADMIN'), ne(user.id, userId)));
    if (n === 0) return { ok: false, error: 'At least one admin must remain.' };
  }
  const rows = await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, userId)).returning({ id: user.id });
  if (!rows.length) return { ok: false, error: 'User not found.' };
  await logAction(adminId, 'set_role', 'user', userId, { role });
  return { ok: true };
}

/* ---------- Questions ---------- */

export async function listQuestions(q: string, subjectSlug: string) {
  return db.select({
    id: question.id, topic: question.topic, type: question.type, prompt: question.prompt, code: question.code, options: question.options,
    answer: question.answer, explanation: question.explanation, hint: question.hint, difficulty: question.difficulty, points: question.points,
    subjectId: question.subjectId, subject: subject.title,
    usedIn: sql<number>`(select count(*)::int from ${schema.quizQuestion} where ${schema.quizQuestion.questionId} = ${question.id}) + (select count(*)::int from ${schema.examQuestion} where ${schema.examQuestion.questionId} = ${question.id})`.mapWith(Number),
  }).from(question).innerJoin(subject, eq(subject.id, question.subjectId))
    .where(and(q ? or(ilike(question.prompt, `%${q}%`), ilike(question.topic, `%${q}%`)) : undefined, subjectSlug ? eq(subject.slug, subjectSlug) : undefined))
    .orderBy(asc(question.subjectId), asc(question.id)).limit(300);
}

export async function subjectsList() {
  return db.select({ id: subject.id, slug: subject.slug, title: subject.title }).from(subject).orderBy(asc(subject.id));
}

export type QuestionData = Omit<typeof question.$inferInsert, 'id' | 'createdAt' | 'updatedAt'>;

export async function saveQuestion(adminId: string, id: number | null, data: QuestionData) {
  if (id) {
    const rows = await db.update(question).set({ ...data, updatedAt: new Date() }).where(eq(question.id, id)).returning({ id: question.id });
    if (!rows.length) return null;
    await logAction(adminId, 'update', 'question', id, { topic: data.topic });
    return id;
  }
  const [row] = await db.insert(question).values(data).returning({ id: question.id });
  await logAction(adminId, 'create', 'question', row.id, { topic: data.topic });
  return row.id;
}

export async function deleteQuestion(adminId: string, id: number): Promise<{ ok: true } | { ok: false; error: string }> {
  // Graded history keeps its answers; a question that students have answered is kept.
  const [[qa], [ea]] = await Promise.all([
    db.select({ n: count() }).from(schema.quizAnswer).where(eq(schema.quizAnswer.questionId, id)),
    db.select({ n: count() }).from(schema.examAnswer).where(eq(schema.examAnswer.questionId, id)),
  ]);
  if (qa.n + ea.n > 0) return { ok: false, error: `Students have answered this question ${qa.n + ea.n} time(s). Edit it instead, so their history stays.` };
  const rows = await db.delete(question).where(eq(question.id, id)).returning({ id: question.id });
  if (!rows.length) return { ok: false, error: 'Question not found.' };
  await logAction(adminId, 'delete', 'question', id);
  return { ok: true };
}

/* ---------- Witty responses ---------- */

export async function listWitty(filter: { context?: string; language?: string; q?: string }) {
  return db.select().from(wittyResponse).where(and(
    filter.context ? eq(wittyResponse.context, filter.context as typeof wittyResponse.$inferSelect['context']) : undefined,
    filter.language ? eq(wittyResponse.language, filter.language as 'en' | 'fil') : undefined,
    filter.q ? ilike(wittyResponse.response, `%${filter.q}%`) : undefined,
  )).orderBy(asc(wittyResponse.context), asc(wittyResponse.id)).limit(400);
}

export async function addWitty(adminId: string, data: Omit<typeof wittyResponse.$inferInsert, 'id' | 'createdAt' | 'updatedAt'>) {
  const [row] = await db.insert(wittyResponse).values(data).returning();
  await logAction(adminId, 'create', 'witty_response', row.id, { context: data.context });
  return row;
}

export async function setWittyActive(adminId: string, id: number, active: boolean) {
  const rows = await db.update(wittyResponse).set({ active, updatedAt: new Date() }).where(eq(wittyResponse.id, id)).returning({ id: wittyResponse.id });
  if (rows.length) await logAction(adminId, active ? 'enable' : 'disable', 'witty_response', id);
  return rows.length > 0;
}

export async function deleteWitty(adminId: string, id: number) {
  const rows = await db.delete(wittyResponse).where(eq(wittyResponse.id, id)).returning({ id: wittyResponse.id });
  if (rows.length) await logAction(adminId, 'delete', 'witty_response', id);
  return rows.length > 0;
}

/* ---------- Settings & publishing ---------- */

export const SETTING_KEYS = ['nexa.aiEnabled', 'nexa.humorEnabled', 'nexa.defaultTone'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export async function getSettings(): Promise<Record<SettingKey, unknown>> {
  const rows = await db.select().from(appSetting);
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { 'nexa.aiEnabled': map['nexa.aiEnabled'] ?? true, 'nexa.humorEnabled': map['nexa.humorEnabled'] ?? true, 'nexa.defaultTone': map['nexa.defaultTone'] ?? 'friendly' };
}

export async function setSetting(adminId: string, key: SettingKey, value: unknown) {
  await db.insert(appSetting).values({ key, value }).onConflictDoUpdate({ target: appSetting.key, set: { value, updatedAt: new Date() } });
  await logAction(adminId, 'set_setting', 'app_setting', key, { value });
}

export async function publishables() {
  const [q, e, c] = await Promise.all([
    db.select({ id: quiz.id, title: quiz.title, published: quiz.published }).from(quiz).orderBy(asc(quiz.id)),
    db.select({ id: exam.id, title: exam.title, published: exam.published }).from(exam).orderBy(asc(exam.id)),
    db.select({ id: codingChallenge.id, title: codingChallenge.title, published: codingChallenge.published }).from(codingChallenge).orderBy(asc(codingChallenge.id)),
  ]);
  return { quiz: q, exam: e, challenge: c };
}

export async function setPublished(adminId: string, kind: 'quiz' | 'exam' | 'challenge', id: number, published: boolean) {
  const table = kind === 'quiz' ? quiz : kind === 'exam' ? exam : codingChallenge;
  const rows = await db.update(table).set({ published, updatedAt: new Date() }).where(eq(table.id, id)).returning({ id: table.id });
  if (rows.length) await logAction(adminId, published ? 'publish' : 'unpublish', kind, id);
  return rows.length > 0;
}
