'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { saveExamAnswer, startExam, submitExam } from '@/services/assessment';

const id = z.number().int().positive();

export async function startExamAction(slug: string) {
  const user = await userOrThrow();
  return startExam(user.id, z.string().max(120).parse(slug));
}

export async function saveExamAnswerAction(attemptId: number, questionId: number, response: unknown, flagged: boolean) {
  const user = await userOrThrow();
  return saveExamAnswer(user.id, id.parse(attemptId), id.parse(questionId), response, z.boolean().parse(flagged));
}

export async function submitExamAction(attemptId: number, auto: boolean) {
  const user = await userOrThrow();
  const r = await submitExam(user.id, id.parse(attemptId), z.boolean().parse(auto));
  refresh();
  return r;
}
