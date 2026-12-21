// Grading for every question type. Pure, so it is unit-tested and shared by quizzes and exams.
// Runs on the server only in practice: the accepted answers never reach the browser.

import type { AnswerResponse, QuestionAnswer } from '@/lib/db/schema';

export type QuestionType =
  | 'multiple_choice' | 'true_false' | 'multiple_select' | 'identification'
  | 'code_output' | 'debugging' | 'sql' | 'git_command' | 'scenario';

export const TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: 'Multiple choice',
  true_false: 'True or false',
  multiple_select: 'Select all that apply',
  identification: 'Identification',
  code_output: 'Code output',
  debugging: 'Debugging',
  sql: 'SQL',
  git_command: 'Git command',
  scenario: 'Scenario',
};

/** Typed answers: case, spacing, quotes and a trailing semicolon do not matter. */
export function normalizeText(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/;+\s*$/, '')
    .replace(/\s*([=<>!,()])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** How the student answers: by choosing options, or by typing. */
export function answersByChoice(options: readonly string[] | null | undefined): boolean {
  return Array.isArray(options) && options.length > 0;
}

export function isCorrect(
  q: { type: string; options?: readonly string[] | null; answer: QuestionAnswer },
  response: AnswerResponse | null | undefined,
): boolean {
  if (response == null) return false;
  const { answer } = q;
  if (q.type === 'multiple_select') {
    if (!Array.isArray(response) || !Array.isArray(answer)) return false;
    const want = new Set((answer as number[]).map(Number));
    const got = new Set(response.map(Number));
    return want.size === got.size && [...want].every((i) => got.has(i));
  }
  if (answersByChoice(q.options)) {
    return typeof response === 'number' && typeof answer === 'number' && response === answer;
  }
  if (typeof response !== 'string' || !Array.isArray(answer)) return false;
  const got = normalizeText(response);
  if (!got) return false;
  return (answer as unknown[]).some((a) => typeof a === 'string' && normalizeText(a) === got);
}

/** The correct answer, as text, for review screens. */
export function answerText(q: { options?: readonly string[] | null; answer: QuestionAnswer }): string {
  const { answer, options } = q;
  if (Array.isArray(answer) && answer.every((a) => typeof a === 'number')) {
    return (answer as number[]).map((i) => options?.[i] ?? String(i)).join(', ');
  }
  if (typeof answer === 'number') return options?.[answer] ?? String(answer);
  return String((answer as string[])[0] ?? '');
}

/** The student's response, as text. */
export function responseText(q: { options?: readonly string[] | null }, response: AnswerResponse | null | undefined): string {
  if (response == null || response === '') return '(no answer)';
  if (Array.isArray(response)) return response.map((i) => q.options?.[i] ?? String(i)).join(', ') || '(no answer)';
  if (typeof response === 'number') return q.options?.[response] ?? String(response);
  return response;
}

/** Shape check for what the browser sends; anything else is treated as no answer. */
export function validResponse(q: { type: string; options?: readonly string[] | null }, r: unknown): r is AnswerResponse {
  const n = q.options?.length ?? 0;
  if (q.type === 'multiple_select') return Array.isArray(r) && r.length <= n && r.every((i) => Number.isInteger(i) && i >= 0 && i < n);
  if (answersByChoice(q.options)) return Number.isInteger(r) && (r as number) >= 0 && (r as number) < n;
  return typeof r === 'string' && r.length <= 2000;
}
