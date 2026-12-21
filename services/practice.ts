import 'server-only';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { line } from '@/lib/ai/nexa/engine';
import { awardXp, type AwardResult } from './gamification';
import { nexaVoice } from './assessment';

const { codingChallenge: challenge, submission, subject } = schema;

// Challenge tests run in the student's browser sandbox (public/runner.worker.js): the server never
// executes student code. The pass count is therefore self-reported; the server checks it against the
// number of tests and pays XP once per challenge, so replaying a submission gains nothing.

export type ChallengeListItem = {
  id: number; slug: string; title: string; subject: string; difficulty: string; xp: number; tests: number; solved: boolean; tried: boolean;
};

export async function listChallenges(userId: string): Promise<ChallengeListItem[]> {
  const rows = await db.select({
    id: challenge.id, slug: challenge.slug, title: challenge.title, subject: subject.title, difficulty: challenge.difficulty, xp: challenge.xpReward, tests: challenge.tests,
  }).from(challenge).innerJoin(subject, eq(subject.id, challenge.subjectId)).where(eq(challenge.published, true)).orderBy(asc(challenge.id));
  const subs = await db.select({ challengeId: submission.challengeId, passed: submission.passed, total: submission.total }).from(submission).where(eq(submission.userId, userId));
  return rows.map((r) => {
    const mine = subs.filter((s) => s.challengeId === r.id);
    return { ...r, tests: r.tests.length, solved: mine.some((s) => s.passed === s.total), tried: mine.length > 0 };
  });
}

export type ChallengeDetail = {
  id: number; slug: string; title: string; subject: string; difficulty: string; prompt: string; functionName: string; language: string;
  starterCode: string; tests: Array<{ name: string; args: unknown[]; expected: unknown }>; hints: string[]; xp: number;
  solved: boolean; lastCode: string | null; submissions: number;
};

export async function challengeDetail(userId: string, slug: string): Promise<ChallengeDetail | null> {
  const [c] = await db.select({ c: challenge, subject: subject.title }).from(challenge).innerJoin(subject, eq(subject.id, challenge.subjectId))
    .where(and(eq(challenge.slug, slug), eq(challenge.published, true))).limit(1);
  if (!c) return null;
  const subs = await db.select().from(submission).where(and(eq(submission.userId, userId), eq(submission.challengeId, c.c.id))).orderBy(desc(submission.createdAt));
  return {
    id: c.c.id, slug: c.c.slug, title: c.c.title, subject: c.subject, difficulty: c.c.difficulty, prompt: c.c.prompt, functionName: c.c.functionName,
    language: c.c.language, starterCode: c.c.starterCode, tests: c.c.tests, hints: c.c.hints, xp: c.c.xpReward,
    solved: subs.some((s) => s.passed === s.total), lastCode: subs[0]?.code ?? null, submissions: subs.length,
  };
}

export type SubmitResult = { ok: true; solved: boolean; award: AwardResult; nexa: string } | { ok: false; error: string };

export async function submitChallenge(userId: string, slug: string, code: string, passed: number): Promise<SubmitResult> {
  const [c] = await db.select().from(challenge).where(and(eq(challenge.slug, slug), eq(challenge.published, true))).limit(1);
  if (!c) return { ok: false, error: 'Challenge not found.' };
  const total = c.tests.length;
  if (!Number.isInteger(passed) || passed < 0 || passed > total) return { ok: false, error: 'Invalid result.' };
  if (!code.trim()) return { ok: false, error: 'Write some code first.' };
  // The function must at least exist in what was submitted.
  if (!new RegExp(`\\b${c.functionName.replace(/[^\w$]/g, '')}\\b`).test(code)) return { ok: false, error: `Define a function named ${c.functionName}.` };
  await db.insert(submission).values({ userId, challengeId: c.id, code, passed, total });
  const solved = passed === total;
  const award = solved
    ? await awardXp(userId, c.xpReward, `Challenge: ${c.title}`, { type: 'challenge', id: c.id })
    : { awarded: 0, newBadges: [] };
  const nexa = line(solved ? 'codePass' : 'codeFail', await nexaVoice(userId)).text;
  return { ok: true, solved, award, nexa };
}
