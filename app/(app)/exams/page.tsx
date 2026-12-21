import Link from 'next/link';
import { Suspense } from 'react';
import { ChevronRight } from 'lucide-react';
import { EmptyState, Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { listExams } from '@/services/assessment';
import { cn } from '@/lib/utils';

export default function ExamsPage() {
  return (
    <Page>
      <PageHeader eyebrow="Assess" title="Exams" description="Timed, graded once, no hints. NEXA is paused while an exam is open." />
      <Suspense fallback={<div className="space-y-2">{Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>}>
        <ExamList />
      </Suspense>
    </Page>
  );
}

async function ExamList() {
  const user = await requireUser();
  const exams = await listExams(user.id);
  if (!exams.length) return <EmptyState title="No exams scheduled." description="Enjoy it while it lasts. 😄" />;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {exams.map((e) => {
        const left = Math.max(0, e.maxAttempts - e.used);
        return (
          <li key={e.id}>
            <Link href={`/exams/${e.slug}`} className="group flex items-center gap-4 px-4 py-3.5 hover:bg-accent/30">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-medium">{e.title}</span>
                  {e.inProgress ? <span className="rounded bg-warning/15 px-1.5 font-mono text-[10.5px] text-warning">in progress</span> : null}
                </div>
                <p className="truncate text-[13px] text-muted-foreground">{e.description}</p>
                <div className="mt-1 flex flex-wrap gap-x-4 font-mono text-[11.5px] text-muted-foreground">
                  <span>{e.questions} q</span><span>{e.durationMinutes} min</span><span>pass {e.passingPercent}%</span>
                  <span className={cn(left === 0 && 'text-warning')}>{left}/{e.maxAttempts} attempts left</span>
                  {e.best != null ? <span className={e.best >= e.passingPercent ? 'text-success' : 'text-warning'}>best {e.best}%</span> : null}
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
