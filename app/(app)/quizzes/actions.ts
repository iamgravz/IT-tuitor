'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { userOrThrow } from '@/lib/auth/session';
import { answerQuizQuestion, finishQuiz, startQuiz } from '@/services/assessment';

const id = z.number().int().positive();

export async function startQuizAction(slug: string) {
  const user = await userOrThrow();
  return startQuiz(user.id, z.string().max(120).parse(slug));
}

export async function answerQuizAction(attemptId: number, questionId: number, response: unknown, wrongStreak: number) {
  const user = await userOrThrow();
  return answerQuizQuestion(user.id, id.parse(attemptId), id.parse(questionId), response, z.number().int().min(0).max(50).catch(0).parse(wrongStreak));
}

export async function finishQuizAction(attemptId: number) {
  const user = await userOrThrow();
  const result = await finishQuiz(user.id, id.parse(attemptId));
  refresh();
  return result;
}
