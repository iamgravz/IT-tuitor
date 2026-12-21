'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Bot, Check, Clock, Lightbulb, Play, RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { answerQuizAction, finishQuizAction, startQuizAction } from '@/app/(app)/quizzes/actions';
import { celebrate } from '@/components/common/reward';
import { Meter } from '@/components/common/meter';
import { Markdown } from '@/components/nexa/markdown';
import { NexaContext, useWorkspace } from '@/components/shell/workspace';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import type { AnswerResponse } from '@/lib/db/schema';
import { clock } from '@/lib/format';
import type { QuizAnswered, QuizFeedback, QuizResult, QuizState } from '@/services/assessment';
import { emptyResponse, hasResponse, QuestionView } from './question-view';
import { ReviewList, TopicBars } from './review-list';
import { cn } from '@/lib/utils';

type Meta = { slug: string; title: string; questionCount: number; timeLimitSeconds: number | null };

export function QuizRunner({ meta, resume }: { meta: Meta; resume: QuizState | null }) {
  const [state, setState] = useState<QuizState | null>(resume);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [pending, start] = useTransition();

  const begin = () => start(async () => {
    setResult(null);
    const s = await startQuizAction(meta.slug);
    if (!s) toast.error('This quiz is no longer available.');
    else setState(s);
  });

  if (result) return <QuizResults meta={meta} result={result} onRetake={() => { setState(null); begin(); }} pending={pending} />;
  if (!state) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={begin} disabled={pending}><Play /> {pending ? 'Starting…' : 'Start quiz'}</Button>
        <span className="text-xs text-muted-foreground">Two tries per question. A hint after the first miss.</span>
      </div>
    );
  }
  return <QuizSession key={state.attemptId} meta={meta} state={state} onFinished={setResult} />;
}

function QuizSession({ meta, state, onFinished }: { meta: Meta; state: QuizState; onFinished: (r: QuizResult) => void }) {
  const { setPanelOpen } = useWorkspace();
  const [answered, setAnswered] = useState<Map<number, QuizAnswered | QuizFeedback>>(() => new Map(state.answered.map((a) => [a.questionId, a])));
  const firstOpen = state.questions.findIndex((q) => !isFinal(answered.get(q.id)));
  const [index, setIndex] = useState(firstOpen === -1 ? state.questions.length - 1 : firstOpen);
  const q = state.questions[index];
  const current = answered.get(q.id);
  const [value, setValue] = useState<AnswerResponse | null>(() => (current && !isFinal(current) ? emptyResponse(q) : current?.response ?? emptyResponse(q)));
  const [wrongStreak, setWrongStreak] = useState(0);
  const [pending, start] = useTransition();
  const doneCount = state.questions.filter((x) => isFinal(answered.get(x.id))).length;
  const allDone = doneCount === state.questions.length;

  const deadline = meta.timeLimitSeconds ? new Date(state.startedAt).getTime() + meta.timeLimitSeconds * 1000 : null;
  const left = useCountdown(deadline);

  const finish = useCallback(() => start(async () => {
    const r = await finishQuizAction(state.attemptId);
    if (!r) { toast.error('Could not finish the quiz.'); return; }
    celebrate(r.award, meta.title);
    onFinished(r);
  }), [meta.title, onFinished, state.attemptId]);

  useEffect(() => {
    if (left === 0) {
      toast('Time is up', { description: 'Unanswered questions count as wrong.' });
      finish();
    }
  }, [left, finish]);

  const go = (i: number) => {
    const nq = state.questions[i];
    const a = answered.get(nq.id);
    setIndex(i);
    setValue(a && isFinal(a) ? a.response : emptyResponse(nq));
  };

  const check = () => {
    if (pending || isFinal(current) || !hasResponse(value)) return;
    start(async () => {
      const r = await answerQuizAction(state.attemptId, q.id, value, wrongStreak);
      if (!r.ok) { toast.error(r.error); return; }
      setAnswered((m) => new Map(m).set(q.id, r.feedback));
      setWrongStreak((n) => (r.feedback.correct ? 0 : n + 1));
      if (!r.feedback.final) setValue(emptyResponse(q));
    });
  };

  const fb = current as QuizFeedback | undefined;
  const final = isFinal(current);
  const next = state.questions.findIndex((x, i) => i > index && !isFinal(answered.get(x.id)));

  return (
    <div>
      <NexaContext value={{ kind: 'quiz', title: meta.title, subtitle: `Question ${index + 1} of ${state.questions.length}`, restriction: final ? 'none' : 'hints-only' }} />
      {/* Progress strip */}
      <div className="mb-5 flex items-center gap-3">
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{String(index + 1).padStart(2, '0')}/{String(state.questions.length).padStart(2, '0')}</span>
        <Meter value={(doneCount / state.questions.length) * 100} label="Quiz progress" className="flex-1" />
        {left != null ? (
          <span className={cn('flex items-center gap-1 font-mono text-xs tabular-nums', left <= 30 ? 'text-warning' : 'text-muted-foreground')} aria-live={left <= 30 ? 'polite' : 'off'} suppressHydrationWarning>
            <Clock className="size-3.5" aria-hidden="true" />{clock(left)}
          </span>
        ) : null}
      </div>

      <nav aria-label="Questions" className="mb-5 flex flex-wrap gap-1">
        {state.questions.map((x, i) => {
          const a = answered.get(x.id);
          const st = !a ? 'open' : a.correct ? 'right' : isFinal(a) ? 'wrong' : 'retry';
          return (
            <button key={x.id} type="button" onClick={() => go(i)} aria-current={i === index ? 'step' : undefined}
              aria-label={`Question ${i + 1}${st === 'right' ? ', correct' : st === 'wrong' ? ', wrong' : ''}`}
              className={cn('size-7 rounded font-mono text-[11px] transition-colors',
                i === index && 'ring-1 ring-primary',
                st === 'right' ? 'bg-success/15 text-success' : st === 'wrong' ? 'bg-destructive/15 text-destructive' : st === 'retry' ? 'bg-warning/15 text-warning' : 'bg-secondary text-muted-foreground hover:text-foreground')}>
              {i + 1}
            </button>
          );
        })}
      </nav>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          <QuestionView q={q} value={value} onChange={setValue} onSubmit={final ? undefined : check} disabled={final || pending}
            marks={final && current ? { correct: current.correct } : null} />
        </motion.div>
      </AnimatePresence>

      {/* Feedback: one compact block */}
      <AnimatePresence>
        {current ? (
          <motion.div key={`${q.id}-${current.tries}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} role="status" aria-live="polite"
            className={cn('mt-4 rounded-md border px-4 py-3 text-sm',
              current.correct ? 'border-success/30 bg-success/5' : final ? 'border-destructive/30 bg-destructive/5' : 'border-warning/30 bg-warning/5')}>
            <div className="flex items-center gap-2 font-medium">
              {current.correct ? <Check className="size-4 text-success" /> : final ? <X className="size-4 text-destructive" /> : <Lightbulb className="size-4 text-warning" />}
              {current.correct ? 'Correct' : final ? 'Not this time' : 'Not quite. One more try.'}
            </div>
            {fb?.nexa?.opener ? (
              <p className="mt-1.5 flex gap-2 text-[13px] text-muted-foreground"><Bot className="mt-0.5 size-3.5 shrink-0 text-nexa" aria-hidden="true" /><span>{fb.nexa.opener}{fb.nexa.aside ? ` ${fb.nexa.aside}` : ''}</span></p>
            ) : null}
            {fb?.hint ? <div className="mt-2 flex gap-1.5 text-[13px]"><span className="mt-0.5 font-mono text-[11px] text-warning">hint</span><Markdown className="min-w-0 [&_p]:my-0">{fb.hint}</Markdown></div> : null}
            {final && !current.correct && current.answer ? (
              <p className="mt-2 font-mono text-[12.5px]"><span className="text-muted-foreground">answer </span><span className="text-success">{current.answer}</span></p>
            ) : null}
            {final && current.explanation ? <Markdown className="mt-2 text-[13px] text-muted-foreground">{current.explanation}</Markdown> : null}
            {fb?.nexa?.explainDifferently || (fb?.nexa?.actions?.length ?? 0) > 0 ? (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setPanelOpen(true)}><Bot /> Talk it through with NEXA</Button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <span className="hidden text-xs text-muted-foreground sm:inline">
          {q.options?.length ? <><Kbd>1</Kbd>–<Kbd>{q.options.length}</Kbd> choose · </> : null}<Kbd>Enter</Kbd> check
        </span>
        <div className="ml-auto flex gap-2">
          {!final ? (
            <Button onClick={check} disabled={pending || !hasResponse(value)}>{pending ? 'Checking…' : current ? <><RotateCcw /> Try again</> : 'Check answer'}</Button>
          ) : allDone ? (
            <Button onClick={finish} disabled={pending}>{pending ? 'Finishing…' : 'See results'} <ArrowRight /></Button>
          ) : (
            <Button onClick={() => go(next === -1 ? state.questions.findIndex((x) => !isFinal(answered.get(x.id))) : next)}>Next question <ArrowRight /></Button>
          )}
          {!allDone && doneCount > 0 && final ? (
            <Button variant="ghost" onClick={finish} disabled={pending}>Finish now</Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function isFinal(a: QuizAnswered | undefined): boolean {
  return Boolean(a && a.final);
}

function useCountdown(deadline: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline == null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  return deadline == null ? null : Math.max(0, Math.round((deadline - now) / 1000));
}

function QuizResults({ meta, result, onRetake, pending }: { meta: Meta; result: QuizResult; onRetake: () => void; pending: boolean }) {
  const strong = result.nexa.strong;
  const weak = result.nexa.weak;
  const lines = useMemo(() => [result.nexa.reaction, result.nexa.improvement].filter(Boolean), [result.nexa]);
  return (
    <div className="space-y-6">
      <NexaContext value={{ kind: 'quiz', title: meta.title, subtitle: `Result ${result.score}/${result.total}` }} />
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <div className="eyebrow">score</div>
            <div className="font-mono text-3xl font-semibold tabular-nums">{result.score}<span className="text-muted-foreground">/{result.total}</span></div>
          </div>
          <div className="font-mono text-sm tabular-nums text-muted-foreground">{result.percent}%</div>
          {result.award.awarded > 0 ? <div className="font-mono text-sm text-primary">XP +{result.award.awarded}</div>
            : <div className="font-mono text-xs text-muted-foreground">XP already earned for this quiz</div>}
        </div>
        {lines.length ? (
          <div className="mt-4 flex gap-2 text-sm text-muted-foreground">
            <Bot className="mt-0.5 size-4 shrink-0 text-nexa" aria-hidden="true" />
            <div className="space-y-1">{lines.map((l) => <p key={l}>{l}</p>)}</div>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="eyebrow mb-3">by topic</h2>
          <TopicBars topics={result.topics} />
        </div>
        <div className="rounded-lg border border-border bg-card p-4 text-sm">
          <h2 className="eyebrow mb-2">strong</h2>
          <p className="text-muted-foreground">{strong.length ? strong.join(', ') : 'Nothing above 80% yet.'}</p>
          <h2 className="eyebrow mb-2 mt-4">needs practice</h2>
          <p className="text-muted-foreground">{weak.length ? weak.join(', ') : 'Nothing below 70%. Nice.'}</p>
        </div>
      </div>

      <div>
        <h2 className="eyebrow mb-2">review</h2>
        <ReviewList items={result.review} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={onRetake} disabled={pending}><RotateCcw /> Retake</Button>
        <Button variant="outline" asChild><Link href="/quizzes">All quizzes</Link></Button>
        {weak.length ? <Button variant="ghost" asChild><Link href="/progress">See progress</Link></Button> : null}
      </div>
    </div>
  );
}
