'use client';

import { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import { Markdown } from '@/components/nexa/markdown';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { AnswerResponse } from '@/lib/db/schema';
import { answersByChoice, TYPE_LABELS, type QuestionType } from '@/lib/grading';
import type { PublicQuestion } from '@/services/assessment';
import { cn } from '@/lib/utils';

const CODE_LANG: Record<string, string> = { sql: 'sql', git_command: 'bash', debugging: 'javascript', code_output: 'javascript' };

function languageOf(q: PublicQuestion): string {
  if (q.type === 'debugging' && /\b(select|from|where)\b/i.test(q.code ?? '')) return 'sql';
  if (q.topic && /sql|join|null|keys/i.test(q.topic) && q.type !== 'code_output') return 'sql';
  return CODE_LANG[q.type] ?? 'javascript';
}

/** Empty response for a question, as the answer controls expect it. */
export function emptyResponse(q: PublicQuestion): AnswerResponse | null {
  if (q.type === 'multiple_select') return [];
  return answersByChoice(q.options) ? null : '';
}

export function hasResponse(r: AnswerResponse | null | undefined): boolean {
  if (r == null) return false;
  if (Array.isArray(r)) return r.length > 0;
  if (typeof r === 'string') return r.trim().length > 0;
  return true;
}

/**
 * One question: prompt, optional code, and the right control for its type.
 * Keys 1–9 pick an option; `marks` colours the student's choice once graded.
 */
export function QuestionView({
  q, value, onChange, onSubmit, disabled, marks, autoFocus = true,
}: {
  q: PublicQuestion;
  value: AnswerResponse | null;
  onChange: (v: AnswerResponse | null) => void;
  onSubmit?: () => void;
  disabled?: boolean;
  /** After grading: whether the chosen answer was right. */
  marks?: { correct: boolean } | null;
  autoFocus?: boolean;
}) {
  const choice = answersByChoice(q.options);
  const multi = q.type === 'multiple_select';
  const textRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const multiline = q.type === 'sql';

  useEffect(() => {
    if (!choice && autoFocus && !disabled) textRef.current?.focus();
  }, [q.id, choice, autoFocus, disabled]);

  useEffect(() => {
    if (!choice || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= (q.options?.length ?? 0)) {
        e.preventDefault();
        const i = n - 1;
        if (multi) {
          const cur = Array.isArray(value) ? value : [];
          onChange(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort());
        } else onChange(i);
      } else if (e.key === 'Enter' && onSubmit) {
        e.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choice, disabled, multi, onChange, onSubmit, q.options, value]);

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
        <span>{TYPE_LABELS[q.type as QuestionType] ?? q.type}</span>
        <span aria-hidden="true">·</span>
        <span>{q.topic}</span>
      </div>
      <Markdown className="text-[15px] [&_p]:my-0">{q.prompt}</Markdown>
      {q.code ? <Markdown className="mt-3">{'```' + languageOf(q) + '\n' + q.code + '\n```'}</Markdown> : null}

      <div className="mt-4">
        {choice ? (
          <div role={multi ? 'group' : 'radiogroup'} aria-label="Answer options" className="space-y-1.5">
            {q.options!.map((opt, i) => {
              const selected = multi ? Array.isArray(value) && value.includes(i) : value === i;
              const state = selected && marks ? (marks.correct ? 'right' : 'wrong') : null;
              return (
                <button
                  key={i} type="button" disabled={disabled}
                  role={multi ? 'checkbox' : 'radio'} aria-checked={selected}
                  onClick={() => {
                    if (multi) {
                      const cur = Array.isArray(value) ? value : [];
                      onChange(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort());
                    } else onChange(i);
                  }}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left text-sm transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
                    state === 'right' ? 'border-success/50 bg-success/10'
                      : state === 'wrong' ? 'border-destructive/50 bg-destructive/10'
                        : selected ? 'border-primary/60 bg-primary/10' : 'border-border hover:border-muted-foreground/40 hover:bg-accent/40',
                  )}
                >
                  <span className={cn(
                    'mt-px flex size-5 shrink-0 items-center justify-center border font-mono text-[10.5px]',
                    multi ? 'rounded' : 'rounded-full',
                    selected ? 'border-primary text-primary' : 'border-border text-muted-foreground',
                  )}>
                    {state === 'right' ? <Check className="size-3 text-success" /> : state === 'wrong' ? <X className="size-3 text-destructive" /> : i + 1}
                  </span>
                  <Markdown className="min-w-0 flex-1 [&_p]:my-0">{opt}</Markdown>
                </button>
              );
            })}
          </div>
        ) : multiline ? (
          <Textarea
            ref={textRef} value={typeof value === 'string' ? value : ''} disabled={disabled} rows={4} spellCheck={false}
            aria-label="Your answer" placeholder="SELECT …"
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && onSubmit) { e.preventDefault(); onSubmit(); } }}
            className="bg-code font-mono text-[13px]"
          />
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-input bg-code px-3 focus-within:ring-2 focus-within:ring-ring">
            {q.type === 'git_command' ? <span className="font-mono text-sm text-primary" aria-hidden="true">$</span> : null}
            <Input
              ref={textRef} value={typeof value === 'string' ? value : ''} disabled={disabled} spellCheck={false} autoComplete="off"
              aria-label="Your answer" placeholder={q.type === 'git_command' ? 'git …' : 'Type your answer'}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && onSubmit) { e.preventDefault(); onSubmit(); } }}
              className={cn('h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent', q.type !== 'identification' && 'font-mono text-[13px]')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
