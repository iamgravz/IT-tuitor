'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, Flag, Lock, Play, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { saveExamAnswerAction, startExamAction, submitExamAction } from '@/app/(app)/exams/actions';
import { NexaContext } from '@/components/shell/workspace';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { AnswerResponse } from '@/lib/db/schema';
import { clock } from '@/lib/format';
import type { ExamState } from '@/services/assessment';
import { emptyResponse, hasResponse, QuestionView } from './question-view';
import { cn } from '@/lib/utils';

type Meta = { slug: string; title: string; durationMinutes: number; questions: number; attemptsLeft: number; allowHints: boolean };

/** The start button with its rules dialog; once started, the exam takes the whole screen. */
export function ExamStarter({ meta, resumeLabel }: { meta: Meta; resumeLabel?: string }) {
  const [state, setState] = useState<ExamState | null>(null);
  const [pending, start] = useTransition();

  const begin = () => start(async () => {
    const r = await startExamAction(meta.slug);
    if (!r.ok) toast.error(r.error);
    else setState(r.state);
  });

  if (state) return <ExamSession meta={meta} state={state} />;
  if (resumeLabel) return <Button onClick={begin} disabled={pending}><Play /> {pending ? 'Opening…' : resumeLabel}</Button>;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button disabled={meta.attemptsLeft <= 0}><Play /> Start exam</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Start {meta.title}?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <ul className="list-disc space-y-1 pl-5 text-left">
              <li>The timer starts now and keeps running if you close the tab: {meta.durationMinutes} minutes.</li>
              <li>Answers save automatically. When time runs out, what you saved is submitted.</li>
              <li>NEXA is paused until you submit.{meta.allowHints ? '' : ' No hints.'}</li>
              <li>This uses 1 of your remaining {meta.attemptsLeft} attempt{meta.attemptsLeft === 1 ? '' : 's'}.</li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Not yet</AlertDialogCancel>
          <AlertDialogAction onClick={begin} disabled={pending}>Start the timer</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type Saved = { response: AnswerResponse | null; flagged: boolean };
type SaveStatus = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: Date } | { kind: 'error'; message: string };

function ExamSession({ meta, state }: { meta: Meta; state: ExamState }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Map<number, Saved>>(() => new Map(state.saved.map((s) => [s.questionId, { response: s.response, flagged: s.flagged }])));
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<SaveStatus>({ kind: 'idle' });
  const [submitting, setSubmitting] = useState(false);
  const dirty = useRef(new Set<number>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const answersRef = useRef(answers);
  useEffect(() => { answersRef.current = answers; }, [answers]);

  // The server's clock decides; the offset corrects for a client clock that is off.
  const [offset] = useState(() => new Date(state.serverNow).getTime() - Date.now());
  const deadline = new Date(state.deadline).getTime();
  const [now, setNow] = useState(() => Date.now() + offset);
  const flushRef = useRef<() => Promise<boolean>>(async () => true);
  const submitRef = useRef<(auto: boolean) => void>(() => {});
  const fired = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now() + offset;
      setNow(n);
      // Time's up: submit what was saved.
      if (n >= deadline && !fired.current) {
        fired.current = true;
        toast('Time is up', { description: 'Submitting your saved answers.' });
        submitRef.current(true);
      }
    }, 500);
    return () => clearInterval(t);
  }, [offset, deadline]);
  const left = Math.max(0, Math.round((deadline - now) / 1000));

  const q = state.questions[index];
  const current = answers.get(q.id);
  const value = current?.response ?? emptyResponse(q);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const ids = [...dirty.current];
    if (!ids.length) return true;
    setStatus({ kind: 'saving' });
    for (const id of ids) {
      const a = answersRef.current.get(id);
      if (!a) continue;
      try {
        const r = await saveExamAnswerAction(state.attemptId, id, hasResponse(a.response) ? a.response : null, a.flagged);
        if (!r.ok) {
          setStatus({ kind: 'error', message: r.error });
          if (r.closed) router.replace(`/exams/${meta.slug}/attempts/${state.attemptId}`);
          return false;
        }
        dirty.current.delete(id);
      } catch {
        setStatus({ kind: 'error', message: 'Offline. Retrying…' });
        timer.current = setTimeout(() => void flushRef.current(), 3000);
        return false;
      }
    }
    setStatus({ kind: 'saved', at: new Date() });
    return true;
  }, [meta.slug, router, state.attemptId]);
  useEffect(() => { flushRef.current = flush; }, [flush]);

  const update = (id: number, patch: Partial<Saved>) => {
    setAnswers((m) => {
      const prev = m.get(id) ?? { response: null, flagged: false };
      return new Map(m).set(id, { ...prev, ...patch });
    });
    dirty.current.add(id);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 700);
  };

  const submit = useCallback(async (auto: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    await flush();
    const r = await submitExamAction(state.attemptId, auto);
    if (!r.ok) { toast.error(r.error); setSubmitting(false); return; }
    router.replace(`/exams/${meta.slug}/attempts/${state.attemptId}`);
  }, [flush, meta.slug, router, state.attemptId, submitting]);

  useEffect(() => { submitRef.current = (auto) => void submit(auto); }, [submit]);

  // Leaving mid-exam: warn, and save what's pending.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (submitting) return;
      void flush();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [flush, submitting]);

  const go = (i: number) => {
    void flush();
    setIndex(Math.max(0, Math.min(state.questions.length - 1, i)));
  };

  const answeredCount = state.questions.filter((x) => hasResponse(answers.get(x.id)?.response)).length;
  const flaggedCount = state.questions.filter((x) => answers.get(x.id)?.flagged).length;
  const unanswered = state.questions.length - answeredCount;
  const lowTime = left <= 60;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-modal="true" aria-label={`${state.title} in progress`}>
      <NexaContext value={{ kind: 'exam', title: state.title, restriction: 'locked' }} />
      {/* Focus bar */}
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-3 sm:px-5">
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{state.title}</span>
        <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex"><Lock className="size-3" aria-hidden="true" /> NEXA paused</span>
        <SaveIndicator status={status} />
        <span className={cn('flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-sm tabular-nums', lowTime ? 'border-warning/50 text-warning' : 'border-border')}
          role="timer" aria-label={`Time left ${clock(left)}`} suppressHydrationWarning>
          <Clock className="size-3.5" aria-hidden="true" />{clock(left)}
        </span>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button size="sm" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit'}</Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Submit your exam?</AlertDialogTitle>
              <AlertDialogDescription>
                {unanswered > 0 ? <><span className="text-warning">{unanswered} unanswered</span>{flaggedCount ? ` and ${flaggedCount} flagged` : ''}. Unanswered questions count as wrong. </>
                  : flaggedCount ? <>{flaggedCount} question{flaggedCount === 1 ? ' is' : 's are'} flagged for review. </> : <>All {state.questions.length} answered. </>}
                You can&apos;t change answers after submitting.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep working</AlertDialogCancel>
              <AlertDialogAction onClick={() => void submit(false)}>Submit exam</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Question map */}
        <nav aria-label="Questions" className="hidden w-56 shrink-0 overflow-y-auto border-r border-border p-4 scroll-thin md:block">
          <div className="eyebrow mb-2">questions</div>
          <QuestionGrid questions={state.questions} answers={answers} index={index} onGo={go} />
          <dl className="mt-5 space-y-1 font-mono text-[11.5px] text-muted-foreground">
            <div className="flex justify-between"><dt>answered</dt><dd className="tabular-nums">{answeredCount}/{state.questions.length}</dd></div>
            <div className="flex justify-between"><dt>flagged</dt><dd className="tabular-nums">{flaggedCount}</dd></div>
          </dl>
        </nav>

        <main className="min-w-0 flex-1 overflow-y-auto scroll-thin">
          <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
            <div className="mb-4 md:hidden"><QuestionGrid questions={state.questions} answers={answers} index={index} onGo={go} /></div>
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono text-xs text-muted-foreground">Question {index + 1} of {state.questions.length}</span>
              <Button variant={current?.flagged ? 'secondary' : 'ghost'} size="sm" aria-pressed={Boolean(current?.flagged)}
                onClick={() => update(q.id, { flagged: !current?.flagged })}>
                <Flag className={cn(current?.flagged && 'fill-warning text-warning')} /> {current?.flagged ? 'Flagged' : 'Flag for review'}
              </Button>
            </div>
            <QuestionView key={q.id} q={q} value={value} disabled={submitting} onChange={(v) => update(q.id, { response: v })} />
            {q.hint ? <p className="mt-3 text-[13px] text-muted-foreground"><span className="font-mono text-[11px] text-warning">hint </span>{q.hint}</p> : null}
            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
              <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0}><ArrowLeft /> Previous</Button>
              {index < state.questions.length - 1
                ? <Button variant="outline" onClick={() => go(index + 1)}>Next <ArrowRight /></Button>
                : <span className="text-xs text-muted-foreground">Last question. Submit when ready.</span>}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function QuestionGrid({ questions, answers, index, onGo }: {
  questions: ExamState['questions']; answers: Map<number, Saved>; index: number; onGo: (i: number) => void;
}) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1">
      {questions.map((x, i) => {
        const a = answers.get(x.id);
        const done = hasResponse(a?.response);
        return (
          <button key={x.id} type="button" onClick={() => onGo(i)} aria-current={i === index ? 'step' : undefined}
            aria-label={`Question ${i + 1}${done ? ', answered' : ''}${a?.flagged ? ', flagged' : ''}`}
            className={cn('relative h-8 rounded font-mono text-[11px]',
              i === index ? 'ring-1 ring-primary' : '',
              done ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground hover:text-foreground')}>
            {i + 1}
            {a?.flagged ? <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-warning" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  return (
    <span className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground" aria-live="polite">
      {status.kind === 'saving' ? 'saving…'
        : status.kind === 'saved' ? <><Check className="size-3 text-success" aria-hidden="true" />saved</>
          : status.kind === 'error' ? <span className="flex items-center gap-1 text-warning"><TriangleAlert className="size-3" aria-hidden="true" /><span className="hidden sm:inline">{status.message}</span></span>
            : null}
    </span>
  );
}
