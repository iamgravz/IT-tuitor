import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBox } from '@/components/admin/controls';
import { DeleteQuestion, QuestionEditor } from '@/components/admin/question-editor';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/session';
import { answerText, TYPE_LABELS, type QuestionType } from '@/lib/grading';
import { listQuestions, subjectsList } from '@/services/admin';
import { cn } from '@/lib/utils';

export default function QuestionsPage({ searchParams }: PageProps<'/admin/questions'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Questions searchParams={searchParams} />
    </Suspense>
  );
}

async function Questions({ searchParams }: { searchParams: PageProps<'/admin/questions'>['searchParams'] }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 80) : '';
  const subj = typeof sp.subject === 'string' ? sp.subject : '';
  const [rows, subjects] = await Promise.all([listQuestions(q, subj), subjectsList()]);
  const qs = (s: string) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(s ? { subject: s } : {}) }).toString()}`;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Suspense><SearchBox placeholder="Search prompt or topic" /></Suspense>
        <span className="flex-1" />
        <QuestionEditor subjects={subjects} />
      </div>
      <div className="mb-4 flex flex-wrap gap-1">
        {[{ slug: '', title: 'All' }, ...subjects].map((s) => (
          <Link key={s.slug || 'all'} href={qs(s.slug)} className={cn('rounded-md px-2 py-1 text-[12px]', subj === s.slug ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground')}>{s.title}</Link>
        ))}
      </div>
      <p className="mb-2 font-mono text-[11.5px] text-muted-foreground">{rows.length} question{rows.length === 1 ? '' : 's'}</p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start gap-3 px-4 py-3">
            <span className="w-8 shrink-0 pt-0.5 font-mono text-[11px] text-muted-foreground">#{r.id}</span>
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[11px] text-muted-foreground">{r.subject} · {r.topic} · {TYPE_LABELS[r.type as QuestionType]} · {r.difficulty} · used in {r.usedIn}</div>
              <p className="line-clamp-2 text-[13px]">{r.prompt}</p>
              <p className="truncate font-mono text-[11.5px] text-success">→ {answerText(r)}</p>
            </div>
            <div className="flex shrink-0">
              <QuestionEditor subjects={subjects} question={{
                id: r.id, subjectId: r.subjectId, topic: r.topic, type: r.type, prompt: r.prompt, code: r.code, options: r.options, answer: r.answer,
                explanation: r.explanation, hint: r.hint, difficulty: r.difficulty, points: r.points,
              }} />
              <DeleteQuestion id={r.id} />
            </div>
          </li>
        ))}
        {!rows.length ? <li className="px-4 py-8 text-center text-sm text-muted-foreground">No questions match. Try a broader search.</li> : null}
      </ul>
    </>
  );
}
