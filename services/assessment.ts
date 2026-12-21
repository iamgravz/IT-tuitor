import 'server-only';
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, ne, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import type { AnswerResponse } from '@/lib/db/schema';
import { reactToAnswer, summarizeResult, type LineOptions, type ResultSummary, type TopicResult } from '@/lib/ai/nexa/engine';
import { variantFor } from '@/lib/ai/nexa/language';
import { answerText, isCorrect, responseText, validResponse } from '@/lib/grading';
import { awardXp, type AwardResult } from './gamification';
import { linePool } from './nexa-lines';

const { quiz, quizQuestion, quizAttempt, quizAnswer, question, subject, exam, examQuestion, examAttempt, examAnswer } = schema;

// Quizzes are practice: two tries per question, the hint after a miss, the answer after the second.
// Exams are graded once, after submission: no hints (unless the exam allows them), no feedback until then.
export const QUIZ_TRIES = 2;
/** Network slack after the deadline before an exam answer is refused. */
const GRACE_MS = 5_000;
const EXAM_PASS_XP = 100;

/** What the browser may see of a question while it is being answered. */
export type PublicQuestion = {
  id: number; type: string; topic: string; prompt: string; code: string | null; options: string[] | null; hint: string | null; points: number;
};

type QuestionRow = typeof question.$inferSelect;

function toPublic(q: QuestionRow, withHint: boolean): PublicQuestion {
  return { id: q.id, type: q.type, topic: q.topic, prompt: q.prompt, code: q.code, options: q.options ?? null, hint: withHint ? q.hint : null, points: q.points };
}

export type ReviewItem = {
  id: number; topic: string; prompt: string; code: string | null; correct: boolean; yours: string; answer: string; explanation: string;
};

function review(q: QuestionRow, response: AnswerResponse | null | undefined, correct: boolean): ReviewItem {
  return { id: q.id, topic: q.topic, prompt: q.prompt, code: q.code, correct, yours: responseText(q, response), answer: answerText(q), explanation: q.explanation };
}

function topicsOf(items: Array<{ topic: string; correct: boolean }>): TopicResult[] {
  const map = new Map<string, TopicResult>();
  for (const i of items) {
    const t = map.get(i.topic) ?? { topic: i.topic, correct: 0, total: 0 };
    t.total += 1;
    if (i.correct) t.correct += 1;
    map.set(i.topic, t);
  }
  return [...map.values()];
}

/** NEXA's voice for this student: their humor mode and language. */
export async function nexaVoice(userId: string): Promise<LineOptions> {
  const [[p], lines] = await Promise.all([
    db.select({ tone: schema.profile.humorMode, language: schema.profile.language }).from(schema.profile).where(eq(schema.profile.userId, userId)),
    linePool(),
  ]);
  // An admin can switch humor off for everyone: NEXA then speaks in Professional mode.
  return { tone: lines.humor ? p?.tone ?? 'friendly' : 'professional', variant: variantFor(p?.language ?? 'auto', [], 'fil'), pool: lines.pool };
}

/* ================================ Quizzes ================================ */

export type QuizListItem = {
  id: number; slug: string; title: string; description: string; subject: string; subjectSlug: string;
  questions: number; timeLimitSeconds: number | null; best: number | null; attempts: number; inProgress: boolean;
};

export async function listQuizzes(userId: string): Promise<QuizListItem[]> {
  const rows = await db.select({
    id: quiz.id, slug: quiz.slug, title: quiz.title, description: quiz.description, timeLimitSeconds: quiz.timeLimitSeconds,
    subject: subject.title, subjectSlug: subject.slug,
    questions: sql<number>`(select count(*)::int from ${quizQuestion} where ${quizQuestion.quizId} = ${quiz.id})`,
  }).from(quiz).innerJoin(subject, eq(subject.id, quiz.subjectId)).where(eq(quiz.published, true)).orderBy(asc(quiz.subjectId), asc(quiz.id));

  const attempts = await db.select({ quizId: quizAttempt.quizId, score: quizAttempt.score, total: quizAttempt.total, completedAt: quizAttempt.completedAt })
    .from(quizAttempt).where(eq(quizAttempt.userId, userId));
  return rows.map((r) => {
    const mine = attempts.filter((a) => a.quizId === r.id);
    const done = mine.filter((a) => a.completedAt);
    const best = done.length ? Math.max(...done.map((a) => (a.total ? Math.round((a.score / a.total) * 100) : 0))) : null;
    return { ...r, questions: Number(r.questions), best, attempts: done.length, inProgress: mine.some((a) => !a.completedAt) };
  });
}

async function quizBySlug(slug: string) {
  const [q] = await db.select({
    id: quiz.id, slug: quiz.slug, title: quiz.title, description: quiz.description, timeLimitSeconds: quiz.timeLimitSeconds,
    xpPerCorrect: quiz.xpPerCorrect, subject: subject.title, subjectSlug: subject.slug,
  }).from(quiz).innerJoin(subject, eq(subject.id, quiz.subjectId)).where(and(eq(quiz.slug, slug), eq(quiz.published, true))).limit(1);
  return q ?? null;
}

async function quizQuestions(quizId: number): Promise<QuestionRow[]> {
  const rows = await db.select({ q: question }).from(quizQuestion).innerJoin(question, eq(question.id, quizQuestion.questionId))
    .where(eq(quizQuestion.quizId, quizId)).orderBy(asc(quizQuestion.position));
  return rows.map((r) => r.q);
}

/** A question already answered in this attempt, as the runner shows it. */
export type QuizAnswered = {
  questionId: number; correct: boolean; final: boolean; tries: number; response: AnswerResponse;
  answer: string | null; explanation: string | null;
};

function answeredView(q: QuestionRow, row: { response: AnswerResponse; correct: boolean; tries: number }): QuizAnswered {
  const final = row.correct || row.tries >= QUIZ_TRIES;
  return {
    questionId: q.id, correct: row.correct, final, tries: row.tries, response: row.response,
    answer: final ? answerText(q) : null, explanation: final ? q.explanation : null,
  };
}

export type QuizState = { attemptId: number; startedAt: string; questions: PublicQuestion[]; answered: QuizAnswered[] };

async function quizState(attemptId: number, startedAt: Date, quizId: number): Promise<QuizState> {
  const qs = await quizQuestions(quizId);
  const rows = await db.select().from(quizAnswer).where(eq(quizAnswer.attemptId, attemptId));
  const byId = new Map(qs.map((q) => [q.id, q]));
  return {
    attemptId,
    startedAt: startedAt.toISOString(),
    questions: qs.map((q) => toPublic(q, true)),
    answered: rows.flatMap((r) => (byId.has(r.questionId) ? [answeredView(byId.get(r.questionId)!, r)] : [])),
  };
}

export type QuizIntro = NonNullable<Awaited<ReturnType<typeof quizBySlug>>> & {
  questionCount: number;
  history: Array<{ id: number; score: number; total: number; completedAt: string }>;
  resume: QuizState | null;
};

/** The quiz page before starting: no writes, so prefetching it is harmless. */
export async function quizIntro(userId: string, slug: string): Promise<QuizIntro | null> {
  const q = await quizBySlug(slug);
  if (!q) return null;
  const [{ n }] = await db.select({ n: count() }).from(quizQuestion).where(eq(quizQuestion.quizId, q.id));
  const attempts = await db.select().from(quizAttempt).where(and(eq(quizAttempt.userId, userId), eq(quizAttempt.quizId, q.id))).orderBy(desc(quizAttempt.startedAt));
  const open = attempts.find((a) => !a.completedAt);
  return {
    ...q,
    questionCount: n,
    history: attempts.filter((a) => a.completedAt).slice(0, 5).map((a) => ({ id: a.id, score: a.score, total: a.total, completedAt: a.completedAt!.toISOString() })),
    resume: open ? await quizState(open.id, open.startedAt, q.id) : null,
  };
}

/** Starts a quiz, or resumes the unfinished attempt. */
export async function startQuiz(userId: string, slug: string): Promise<QuizState | null> {
  const q = await quizBySlug(slug);
  if (!q) return null;
  const [open] = await db.select().from(quizAttempt)
    .where(and(eq(quizAttempt.userId, userId), eq(quizAttempt.quizId, q.id), isNull(quizAttempt.completedAt))).limit(1);
  if (open) return quizState(open.id, open.startedAt, q.id);
  const [{ n }] = await db.select({ n: count() }).from(quizQuestion).where(eq(quizQuestion.quizId, q.id));
  const [created] = await db.insert(quizAttempt).values({ userId, quizId: q.id, total: n }).returning();
  return quizState(created.id, created.startedAt, q.id);
}

async function ownedAttempt(userId: string, attemptId: number) {
  const [a] = await db.select().from(quizAttempt).where(and(eq(quizAttempt.id, attemptId), eq(quizAttempt.userId, userId))).limit(1);
  return a ?? null;
}

export type QuizFeedback = QuizAnswered & {
  hint: string | null;
  nexa: { opener: string; aside: string; explainDifferently: boolean; actions: Array<'review' | 'easier' | 'ask'> };
};

export async function answerQuizQuestion(
  userId: string, attemptId: number, questionId: number, response: unknown, wrongStreak: number,
): Promise<{ ok: true; feedback: QuizFeedback } | { ok: false; error: string }> {
  const attempt = await ownedAttempt(userId, attemptId);
  if (!attempt) return { ok: false, error: 'Quiz attempt not found.' };
  if (attempt.completedAt) return { ok: false, error: 'This attempt is already finished.' };
  const [row] = await db.select({ q: question }).from(quizQuestion).innerJoin(question, eq(question.id, quizQuestion.questionId))
    .where(and(eq(quizQuestion.quizId, attempt.quizId), eq(quizQuestion.questionId, questionId))).limit(1);
  if (!row) return { ok: false, error: 'That question is not in this quiz.' };
  const q = row.q;
  if (!validResponse(q, response)) return { ok: false, error: 'Pick or type an answer first.' };

  const [prev] = await db.select().from(quizAnswer).where(and(eq(quizAnswer.attemptId, attemptId), eq(quizAnswer.questionId, questionId))).limit(1);
  if (prev && (prev.correct || prev.tries >= QUIZ_TRIES)) return { ok: false, error: 'You already answered this one.' };

  const correct = isCorrect(q, response);
  const tries = (prev?.tries ?? 0) + 1;
  await db.insert(quizAnswer).values({ attemptId, questionId, response, correct, tries })
    .onConflictDoUpdate({ target: [quizAnswer.attemptId, quizAnswer.questionId], set: { response, correct, tries, answeredAt: new Date() } });

  // Misses on this topic in earlier attempts: NEXA explains it differently the second time around.
  const [{ misses }] = await db.select({ misses: count() }).from(quizAnswer)
    .innerJoin(quizAttempt, eq(quizAttempt.id, quizAnswer.attemptId))
    .innerJoin(question, eq(question.id, quizAnswer.questionId))
    .where(and(eq(quizAttempt.userId, userId), ne(quizAnswer.attemptId, attemptId), eq(question.topic, q.topic), eq(quizAnswer.correct, false)));

  const view = answeredView(q, { response, correct, tries });
  const voice = await nexaVoice(userId);
  const r = reactToAnswer({
    correct, topic: q.topic, wrongStreak: Math.max(0, Math.min(20, Math.trunc(wrongStreak) || 0)), previousMissesOnTopic: misses,
  }, voice);
  return {
    ok: true,
    feedback: {
      ...view,
      hint: !correct && !view.final ? q.hint : null,
      nexa: { opener: r.opener, aside: r.aside, explainDifferently: r.explainDifferently, actions: r.actions },
    },
  };
}

export type QuizResult = {
  score: number; total: number; percent: number; topics: TopicResult[]; review: ReviewItem[];
  nexa: ResultSummary; award: AwardResult; xpPerCorrect: number;
};

/** Finishes the attempt. Unanswered questions count as wrong. XP is paid once per quiz, on the first finish. */
export async function finishQuiz(userId: string, attemptId: number): Promise<QuizResult | null> {
  const attempt = await ownedAttempt(userId, attemptId);
  if (!attempt) return null;
  const [qz] = await db.select().from(quiz).where(eq(quiz.id, attempt.quizId)).limit(1);
  const qs = await quizQuestions(attempt.quizId);
  const rows = await db.select().from(quizAnswer).where(eq(quizAnswer.attemptId, attemptId));
  const byQ = new Map(rows.map((r) => [r.questionId, r]));
  const items = qs.map((q) => ({ q, row: byQ.get(q.id) }));
  const score = items.filter((i) => i.row?.correct).length;

  const [previous] = await db.select({ score: quizAttempt.score, total: quizAttempt.total }).from(quizAttempt)
    .where(and(eq(quizAttempt.userId, userId), eq(quizAttempt.quizId, attempt.quizId), isNotNull(quizAttempt.completedAt), ne(quizAttempt.id, attemptId)))
    .orderBy(desc(quizAttempt.completedAt)).limit(1);

  if (!attempt.completedAt) {
    await db.update(quizAttempt).set({ completedAt: new Date(), score, total: qs.length }).where(eq(quizAttempt.id, attemptId));
  }
  const award = await awardXp(userId, score * qz.xpPerCorrect, `Quiz: ${qz.title}`, { type: 'quiz', id: qz.id });
  const topics = topicsOf(items.map((i) => ({ topic: i.q.topic, correct: Boolean(i.row?.correct) })));
  const voice = await nexaVoice(userId);
  const nexa = summarizeResult({
    score, total: qs.length, topics, previousPercent: previous?.total ? Math.round((previous.score / previous.total) * 100) : null,
  }, voice);
  return {
    score, total: qs.length, percent: nexa.percent, topics,
    review: items.map((i) => review(i.q, i.row?.response, Boolean(i.row?.correct))),
    nexa, award, xpPerCorrect: qz.xpPerCorrect,
  };
}

/* ================================= Exams ================================= */

type ExamRow = typeof exam.$inferSelect;

/** Grades an attempt and closes it. Safe to call twice: only an open attempt is graded. */
async function gradeExam(attempt: typeof examAttempt.$inferSelect, auto: boolean): Promise<void> {
  const qs = await db.select({ q: question }).from(examQuestion).innerJoin(question, eq(question.id, examQuestion.questionId))
    .where(eq(examQuestion.examId, attempt.examId)).orderBy(asc(examQuestion.position));
  const answers = await db.select().from(examAnswer).where(eq(examAnswer.attemptId, attempt.id));
  const byQ = new Map(answers.map((a) => [a.questionId, a]));
  let score = 0;
  for (const { q } of qs) {
    const a = byQ.get(q.id);
    const correct = isCorrect(q, a?.response);
    if (correct) score += 1;
    await db.insert(examAnswer).values({ attemptId: attempt.id, questionId: q.id, response: a?.response ?? null, flagged: a?.flagged ?? false, correct })
      .onConflictDoUpdate({ target: [examAnswer.attemptId, examAnswer.questionId], set: { correct } });
  }
  const closed = await db.update(examAttempt)
    .set({ status: auto ? 'auto_submitted' : 'submitted', submittedAt: new Date(), score, total: qs.length })
    .where(and(eq(examAttempt.id, attempt.id), eq(examAttempt.status, 'in_progress')))
    .returning({ id: examAttempt.id });
  if (!closed.length) return;
  const [ex] = await db.select().from(exam).where(eq(exam.id, attempt.examId)).limit(1);
  if (ex && qs.length && score * 100 >= ex.passingPercent * qs.length) {
    await awardXp(attempt.userId, EXAM_PASS_XP, `Passed: ${ex.title}`, { type: 'exam', id: ex.id });
  }
}

/** Attempts whose time ran out while the student was away are submitted with what was saved. */
async function closeExpired(userId: string): Promise<void> {
  const expired = await db.select().from(examAttempt).where(and(
    eq(examAttempt.userId, userId), eq(examAttempt.status, 'in_progress'), lt(examAttempt.deadlineAt, new Date(Date.now() - GRACE_MS)),
  ));
  for (const a of expired) await gradeExam(a, true);
}

export type ExamListItem = {
  id: number; slug: string; title: string; description: string; subject: string; durationMinutes: number; passingPercent: number;
  maxAttempts: number; used: number; questions: number; best: number | null; inProgress: boolean; feedbackMode: ExamRow['feedbackMode'];
};

export async function listExams(userId: string): Promise<ExamListItem[]> {
  await closeExpired(userId);
  const rows = await db.select({
    id: exam.id, slug: exam.slug, title: exam.title, description: exam.description, durationMinutes: exam.durationMinutes,
    passingPercent: exam.passingPercent, maxAttempts: exam.maxAttempts, feedbackMode: exam.feedbackMode, subject: subject.title,
    questions: sql<number>`(select count(*)::int from ${examQuestion} where ${examQuestion.examId} = ${exam.id})`,
  }).from(exam).innerJoin(subject, eq(subject.id, exam.subjectId)).where(eq(exam.published, true)).orderBy(asc(exam.id));
  const attempts = await db.select().from(examAttempt).where(eq(examAttempt.userId, userId));
  return rows.map((r) => {
    const mine = attempts.filter((a) => a.examId === r.id);
    const graded = mine.filter((a) => a.score != null && a.total);
    return {
      ...r, questions: Number(r.questions), used: mine.length,
      best: r.feedbackMode === 'none' || !graded.length ? null : Math.max(...graded.map((a) => Math.round(((a.score ?? 0) / a.total) * 100))),
      inProgress: mine.some((a) => a.status === 'in_progress'),
    };
  });
}

export type ExamAttemptSummary = { id: number; status: string; startedAt: string; submittedAt: string | null; score: number | null; total: number; passed: boolean | null };

export type ExamIntro = {
  exam: Pick<ExamRow, 'id' | 'slug' | 'title' | 'description' | 'durationMinutes' | 'passingPercent' | 'maxAttempts' | 'allowHints' | 'feedbackMode'> & { subject: string };
  questions: number; attempts: ExamAttemptSummary[]; inProgressId: number | null;
};

function attemptSummary(a: typeof examAttempt.$inferSelect, ex: Pick<ExamRow, 'passingPercent' | 'feedbackMode'>): ExamAttemptSummary {
  const showScore = ex.feedbackMode !== 'none' && a.score != null;
  return {
    id: a.id, status: a.status, startedAt: a.startedAt.toISOString(), submittedAt: a.submittedAt?.toISOString() ?? null,
    score: showScore ? a.score : null, total: a.total,
    passed: showScore && a.total ? (a.score ?? 0) * 100 >= ex.passingPercent * a.total : null,
  };
}

async function examBySlug(slug: string) {
  const [row] = await db.select({ e: exam, subject: subject.title }).from(exam).innerJoin(subject, eq(subject.id, exam.subjectId))
    .where(and(eq(exam.slug, slug), eq(exam.published, true))).limit(1);
  return row ?? null;
}

export async function examIntro(userId: string, slug: string): Promise<ExamIntro | null> {
  await closeExpired(userId);
  const row = await examBySlug(slug);
  if (!row) return null;
  const { e } = row;
  const [{ n }] = await db.select({ n: count() }).from(examQuestion).where(eq(examQuestion.examId, e.id));
  const attempts = await db.select().from(examAttempt).where(and(eq(examAttempt.userId, userId), eq(examAttempt.examId, e.id))).orderBy(desc(examAttempt.startedAt));
  return {
    exam: {
      id: e.id, slug: e.slug, title: e.title, description: e.description, durationMinutes: e.durationMinutes, passingPercent: e.passingPercent,
      maxAttempts: e.maxAttempts, allowHints: e.allowHints, feedbackMode: e.feedbackMode, subject: row.subject,
    },
    questions: n,
    attempts: attempts.map((a) => attemptSummary(a, e)),
    inProgressId: attempts.find((a) => a.status === 'in_progress')?.id ?? null,
  };
}

export type ExamState = {
  attemptId: number; title: string; deadline: string; serverNow: string;
  questions: PublicQuestion[]; saved: Array<{ questionId: number; response: AnswerResponse | null; flagged: boolean }>;
};

async function examState(a: typeof examAttempt.$inferSelect): Promise<ExamState> {
  const [ex] = await db.select().from(exam).where(eq(exam.id, a.examId)).limit(1);
  const qs = await db.select({ q: question }).from(examQuestion).innerJoin(question, eq(question.id, examQuestion.questionId))
    .where(eq(examQuestion.examId, a.examId)).orderBy(asc(examQuestion.position));
  const saved = await db.select({ questionId: examAnswer.questionId, response: examAnswer.response, flagged: examAnswer.flagged })
    .from(examAnswer).where(eq(examAnswer.attemptId, a.id));
  return {
    attemptId: a.id, title: ex.title, deadline: a.deadlineAt.toISOString(), serverNow: new Date().toISOString(),
    questions: qs.map(({ q }) => toPublic(q, ex.allowHints)), saved,
  };
}

/** Starts an exam (or resumes the open attempt). The deadline is set here, on the server. */
export async function startExam(userId: string, slug: string): Promise<{ ok: true; state: ExamState } | { ok: false; error: string }> {
  await closeExpired(userId);
  const row = await examBySlug(slug);
  if (!row) return { ok: false, error: 'Exam not found.' };
  const { e } = row;
  const mine = await db.select().from(examAttempt).where(and(eq(examAttempt.userId, userId), eq(examAttempt.examId, e.id)));
  const open = mine.find((a) => a.status === 'in_progress');
  if (open) return { ok: true, state: await examState(open) };
  const other = await db.select({ id: examAttempt.id }).from(examAttempt)
    .where(and(eq(examAttempt.userId, userId), eq(examAttempt.status, 'in_progress'))).limit(1);
  if (other.length) return { ok: false, error: 'Finish your other exam first.' };
  if (mine.length >= e.maxAttempts) return { ok: false, error: `No attempts left (${e.maxAttempts} allowed).` };
  const [{ n }] = await db.select({ n: count() }).from(examQuestion).where(eq(examQuestion.examId, e.id));
  const [created] = await db.insert(examAttempt)
    .values({ userId, examId: e.id, total: n, deadlineAt: new Date(Date.now() + e.durationMinutes * 60_000) }).returning();
  return { ok: true, state: await examState(created) };
}

async function openExamAttempt(userId: string, attemptId: number) {
  const [a] = await db.select().from(examAttempt).where(and(eq(examAttempt.id, attemptId), eq(examAttempt.userId, userId))).limit(1);
  return a ?? null;
}

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string; closed?: boolean };

/** Autosave. Refused once the attempt is closed or the server deadline (plus a few seconds) has passed. */
export async function saveExamAnswer(
  userId: string, attemptId: number, questionId: number, response: unknown, flagged: boolean,
): Promise<SaveResult> {
  const a = await openExamAttempt(userId, attemptId);
  if (!a) return { ok: false, error: 'Exam attempt not found.' };
  if (a.status !== 'in_progress') return { ok: false, error: 'This exam was already submitted.', closed: true };
  if (Date.now() > a.deadlineAt.getTime() + GRACE_MS) {
    await gradeExam(a, true);
    return { ok: false, error: 'Time is up. Your saved answers were submitted.', closed: true };
  }
  const [row] = await db.select({ q: question }).from(examQuestion).innerJoin(question, eq(question.id, examQuestion.questionId))
    .where(and(eq(examQuestion.examId, a.examId), eq(examQuestion.questionId, questionId))).limit(1);
  if (!row) return { ok: false, error: 'That question is not in this exam.' };
  const value = response == null || response === '' ? null : response;
  if (value != null && !validResponse(row.q, value)) return { ok: false, error: 'Invalid answer.' };
  await db.insert(examAnswer).values({ attemptId, questionId, response: value as AnswerResponse | null, flagged })
    .onConflictDoUpdate({ target: [examAnswer.attemptId, examAnswer.questionId], set: { response: value as AnswerResponse | null, flagged, updatedAt: new Date() } });
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function submitExam(userId: string, attemptId: number, auto: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const a = await openExamAttempt(userId, attemptId);
  if (!a) return { ok: false, error: 'Exam attempt not found.' };
  if (a.status === 'in_progress') await gradeExam(a, auto || Date.now() > a.deadlineAt.getTime());
  return { ok: true };
}

export type ExamResult = {
  exam: { slug: string; title: string; passingPercent: number; feedbackMode: ExamRow['feedbackMode'] };
  attempt: ExamAttemptSummary; percent: number | null;
  topics: TopicResult[] | null; review: ReviewItem[] | null; nexa: ResultSummary | null;
};

/** The result, shown as the exam's feedback mode allows: nothing, the score, or the full review. */
export async function examResult(userId: string, attemptId: number): Promise<ExamResult | null> {
  await closeExpired(userId);
  const a = await openExamAttempt(userId, attemptId);
  if (!a || a.status === 'in_progress') return null;
  const [ex] = await db.select().from(exam).where(eq(exam.id, a.examId)).limit(1);
  const summary = attemptSummary(a, ex);
  const base = { exam: { slug: ex.slug, title: ex.title, passingPercent: ex.passingPercent, feedbackMode: ex.feedbackMode }, attempt: summary };
  if (ex.feedbackMode === 'none') return { ...base, percent: null, topics: null, review: null, nexa: null };

  const percent = a.total ? Math.round(((a.score ?? 0) / a.total) * 100) : 0;
  const rows = await db.select({ q: question, response: examAnswer.response, correct: examAnswer.correct })
    .from(examAnswer).innerJoin(question, eq(question.id, examAnswer.questionId))
    .innerJoin(examQuestion, and(eq(examQuestion.questionId, question.id), eq(examQuestion.examId, a.examId)))
    .where(eq(examAnswer.attemptId, a.id)).orderBy(asc(examQuestion.position));
  const topics = topicsOf(rows.map((r) => ({ topic: r.q.topic, correct: Boolean(r.correct) })));
  const previous = await db.select({ score: examAttempt.score, total: examAttempt.total }).from(examAttempt)
    .where(and(eq(examAttempt.userId, userId), eq(examAttempt.examId, a.examId), lt(examAttempt.startedAt, a.startedAt), isNotNull(examAttempt.score)))
    .orderBy(desc(examAttempt.startedAt)).limit(1);
  const nexa = summarizeResult({
    score: a.score ?? 0, total: a.total, topics,
    previousPercent: previous[0]?.total ? Math.round(((previous[0].score ?? 0) / previous[0].total) * 100) : null,
  }, await nexaVoice(userId));
  return {
    ...base, percent, topics, nexa,
    review: ex.feedbackMode === 'full' ? rows.map((r) => review(r.q, r.response, Boolean(r.correct))) : null,
  };
}

/** Used by the dashboard and progress pages. */
export async function attemptCounts(userId: string): Promise<{ quizzes: number; exams: number }> {
  const [[q], [e]] = await Promise.all([
    db.select({ n: count() }).from(quizAttempt).where(and(eq(quizAttempt.userId, userId), isNotNull(quizAttempt.completedAt))),
    db.select({ n: count() }).from(examAttempt).where(and(eq(examAttempt.userId, userId), inArray(examAttempt.status, ['submitted', 'auto_submitted']))),
  ]);
  return { quizzes: q.n, exams: e.n };
}
