import { describe, expect, it } from 'vitest';
import { answerText, isCorrect, normalizeText, validResponse } from '@/lib/grading';

describe('normalizeText', () => {
  it('ignores case, spacing, quotes and a trailing semicolon', () => {
    expect(normalizeText('  SELECT name FROM students WHERE year_level = 2; ')).toBe('select name from students where year_level=2');
    expect(normalizeText('git commit -m “Add login page”')).toBe('git commit -m "add login page"');
  });
});

describe('isCorrect', () => {
  const mc = { type: 'multiple_choice', options: ['a', 'b', 'c'], answer: 1 };
  const ms = { type: 'multiple_select', options: ['a', 'b', 'c', 'd'], answer: [0, 1, 2] };
  const typed = { type: 'sql', options: null, answer: ['select name from students where year_level = 2'] };

  it('grades single choice by index', () => {
    expect(isCorrect(mc, 1)).toBe(true);
    expect(isCorrect(mc, 0)).toBe(false);
    expect(isCorrect(mc, '1')).toBe(false);
  });

  it('grades select-all as an exact set', () => {
    expect(isCorrect(ms, [2, 0, 1])).toBe(true);
    expect(isCorrect(ms, [0, 1])).toBe(false);
    expect(isCorrect(ms, [0, 1, 2, 3])).toBe(false);
  });

  it('grades typed answers against every accepted form', () => {
    expect(isCorrect(typed, 'SELECT name FROM students WHERE year_level=2;')).toBe(true);
    expect(isCorrect(typed, 'select * from students')).toBe(false);
    expect(isCorrect(typed, '   ')).toBe(false);
    expect(isCorrect(typed, null)).toBe(false);
  });

  it('shows the answer as text', () => {
    expect(answerText(mc)).toBe('b');
    expect(answerText(ms)).toBe('a, b, c');
    expect(answerText(typed)).toBe('select name from students where year_level = 2');
  });

  it('rejects malformed responses', () => {
    expect(validResponse(mc, 3)).toBe(false);
    expect(validResponse(mc, 2)).toBe(true);
    expect(validResponse(ms, [0, 9])).toBe(false);
    expect(validResponse(typed, 'x'.repeat(2001))).toBe(false);
  });
});
