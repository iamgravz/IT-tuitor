'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { adminOrThrow } from '@/lib/auth/session';
import { isSafe } from '@/lib/ai/nexa/guard';
import {
  addWitty, deleteQuestion, deleteWitty, saveQuestion, setPublished, setRole, setSetting, setWittyActive, SETTING_KEYS,
} from '@/services/admin';
import { invalidateLines } from '@/services/nexa-lines';

type Result = { ok: true } | { ok: false; error: string };
const id = z.number().int().positive();

export async function setRoleAction(userId: string, role: 'STUDENT' | 'ADMIN'): Promise<Result> {
  const admin = await adminOrThrow();
  const r = await setRole(admin.id, z.string().min(1).max(100).parse(userId), z.enum(['STUDENT', 'ADMIN']).parse(role));
  if (r.ok) refresh();
  return r;
}

const TYPES = ['multiple_choice', 'true_false', 'multiple_select', 'identification', 'code_output', 'debugging', 'sql', 'git_command', 'scenario'] as const;

const questionInput = z.object({
  subjectId: id,
  topic: z.string().trim().min(1, 'Topic is required.').max(80),
  type: z.enum(TYPES),
  prompt: z.string().trim().min(5, 'The prompt is too short.').max(4000),
  code: z.string().max(8000).nullable(),
  options: z.array(z.string().trim().min(1).max(500)).max(8).nullable(),
  answer: z.union([z.number().int().min(0), z.array(z.number().int().min(0)).min(1), z.array(z.string().trim().min(1).max(500)).min(1)]),
  explanation: z.string().trim().min(5, 'Add an explanation; students see it after answering.').max(4000),
  hint: z.string().trim().max(500).nullable(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  points: z.number().int().min(1).max(10),
}).superRefine((q, ctx) => {
  const n = q.options?.length ?? 0;
  if (q.type === 'multiple_select') {
    if (n < 2) ctx.addIssue({ code: 'custom', message: 'Add at least two options.' });
    if (!Array.isArray(q.answer) || !q.answer.every((a) => typeof a === 'number' && a < n)) ctx.addIssue({ code: 'custom', message: 'Mark the correct options.' });
  } else if (n > 0) {
    if (n < 2) ctx.addIssue({ code: 'custom', message: 'Add at least two options.' });
    if (typeof q.answer !== 'number' || q.answer >= n) ctx.addIssue({ code: 'custom', message: 'Pick the correct option.' });
  } else if (['multiple_choice', 'true_false', 'scenario'].includes(q.type)) {
    ctx.addIssue({ code: 'custom', message: 'This type needs options.' });
  } else if (!Array.isArray(q.answer) || !q.answer.every((a) => typeof a === 'string')) {
    ctx.addIssue({ code: 'custom', message: 'List at least one accepted answer.' });
  }
});

export type QuestionInput = z.infer<typeof questionInput>;

export async function saveQuestionAction(qid: number | null, input: QuestionInput): Promise<Result & { id?: number }> {
  const admin = await adminOrThrow();
  const parsed = questionInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form.' };
  const d = parsed.data;
  const saved = await saveQuestion(admin.id, qid == null ? null : id.parse(qid), {
    ...d, code: d.code?.trim() || null, hint: d.hint || null, options: d.options?.length ? d.options : null,
  });
  if (!saved) return { ok: false, error: 'Question not found.' };
  refresh();
  return { ok: true, id: saved };
}

export async function deleteQuestionAction(qid: number): Promise<Result> {
  const admin = await adminOrThrow();
  const r = await deleteQuestion(admin.id, id.parse(qid));
  if (r.ok) refresh();
  return r;
}

const wittyInput = z.object({
  category: z.enum(['general', 'git', 'sql', 'networking', 'security', 'programming']),
  context: z.enum(['correct_answer', 'wrong_answer', 'repeat_mistake', 'struggling', 'improved', 'perfect', 'high_score', 'low_score', 'exam_complete', 'code_pass', 'code_fail', 'thinking']),
  response: z.string().trim().min(3).max(300),
  language: z.enum(['en', 'fil']),
  humorLevel: z.enum(['professional', 'chill', 'friendly', 'chaotic']),
});

export async function addWittyAction(input: z.infer<typeof wittyInput>): Promise<Result> {
  const admin = await adminOrThrow();
  const parsed = wittyInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Lines are 3–300 characters.' };
  // The same guard NEXA uses: no line may mock the student.
  if (!isSafe(parsed.data.response)) return { ok: false, error: 'That line could read as mocking the student. NEXA jokes about bugs, never people.' };
  await addWitty(admin.id, { ...parsed.data, active: true });
  invalidateLines();
  refresh();
  return { ok: true };
}

export async function setWittyActiveAction(wid: number, active: boolean): Promise<Result> {
  const admin = await adminOrThrow();
  const ok = await setWittyActive(admin.id, id.parse(wid), z.boolean().parse(active));
  invalidateLines();
  refresh();
  return ok ? { ok: true } : { ok: false, error: 'Not found.' };
}

export async function deleteWittyAction(wid: number): Promise<Result> {
  const admin = await adminOrThrow();
  const ok = await deleteWitty(admin.id, id.parse(wid));
  invalidateLines();
  refresh();
  return ok ? { ok: true } : { ok: false, error: 'Not found.' };
}

export async function setSettingAction(key: string, value: unknown): Promise<Result> {
  const admin = await adminOrThrow();
  const k = z.enum(SETTING_KEYS).parse(key);
  const v = k === 'nexa.defaultTone' ? z.enum(['professional', 'chill', 'friendly', 'chaotic']).parse(value) : z.boolean().parse(value);
  await setSetting(admin.id, k, v);
  invalidateLines();
  refresh();
  return { ok: true };
}

export async function setPublishedAction(kind: string, itemId: number, published: boolean): Promise<Result> {
  const admin = await adminOrThrow();
  const ok = await setPublished(admin.id, z.enum(['quiz', 'exam', 'challenge']).parse(kind), id.parse(itemId), z.boolean().parse(published));
  refresh();
  return ok ? { ok: true } : { ok: false, error: 'Not found.' };
}
