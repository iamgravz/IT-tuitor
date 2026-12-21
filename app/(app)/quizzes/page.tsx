import Link from 'next/link';
import { Suspense } from 'react';
import { ChevronRight, Clock } from 'lucide-react';
import { EmptyState, Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { listQuizzes } from '@/services/assessment';
import { cn } from '@/lib/utils';

export default function QuizzesPage() {
  return (
    <Page>
      <PageHeader eyebrow="Assess" title="Quizzes" description="Practice checks with two tries per question and a hint after a miss. XP is earned once per quiz." />
      <Suspense fallback={<div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>}>
        <QuizList />
      </Suspense>
    </Page>
  );
}

async function QuizList() {
  const user = await requireUser();
  const quizzes = await listQuizzes(user.id);
  if (!quizzes.length) return <EmptyState title="No quizzes yet." description="404: quizzes not found. An admin can add some." />;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {quizzes.map((q) => (
        <li key={q.id}>
          <Link href={`/quizzes/${q.slug}`} className="group flex items-center gap-4 px-4 py-3 hover:bg-accent/30">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-medium">{q.title}</span>
                <span className="font-mono text-[11px] text-muted-foreground">{q.subject}</span>
                {q.inProgress ? <span className="rounded bg-warning/15 px-1.5 font-mono text-[10.5px] text-warning">in progress</span> : null}
              </div>
              <p className="truncate text-[13px] text-muted-foreground">{q.description}</p>
            </div>
            <div className="hidden shrink-0 items-center gap-4 font-mono text-[11.5px] text-muted-foreground sm:flex">
              <span>{q.questions} q</span>
              {q.timeLimitSeconds ? <span className="flex items-center gap-1"><Clock className="size-3" aria-hidden="true" />{Math.round(q.timeLimitSeconds / 60)}m</span> : <span className="w-8" />}
              <span className={cn('w-14 text-right', q.best == null ? '' : q.best >= 80 ? 'text-success' : q.best >= 60 ? 'text-foreground' : 'text-warning')}>
                {q.best == null ? '—' : `best ${q.best}%`}
              </span>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
