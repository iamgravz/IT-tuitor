import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ChevronRight } from 'lucide-react';
import { ExamStarter } from '@/components/assess/exam-runner';
import { Page, PageHeader, Panel } from '@/components/shell/page';
import { PageCrumbs } from '@/components/shell/workspace';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { examIntro } from '@/services/assessment';

const FEEDBACK = { none: 'Results are hidden', score_only: 'You see your score', full: 'Full review after submitting' } as const;

export default function ExamPage({ params }: PageProps<'/exams/[slug]'>) {
  return (
    <Page width="narrow">
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-8 w-64" /><Skeleton className="h-40" /></div>}>
        <Exam params={params} />
      </Suspense>
    </Page>
  );
}

async function Exam({ params }: { params: PageProps<'/exams/[slug]'>['params'] }) {
  const { slug } = await params;
  const user = await requireUser();
  const intro = await examIntro(user.id, slug);
  if (!intro) notFound();
  const { exam } = intro;
  const left = Math.max(0, exam.maxAttempts - intro.attempts.length);
  const rows: Array<[string, string]> = [
    ['questions', String(intro.questions)],
    ['time', `${exam.durationMinutes} minutes, server-timed`],
    ['passing', `${exam.passingPercent}%`],
    ['attempts', `${left} of ${exam.maxAttempts} left`],
    ['hints', exam.allowHints ? 'allowed' : 'none'],
    ['feedback', FEEDBACK[exam.feedbackMode]],
    ['NEXA', 'paused until you submit'],
  ];
  return (
    <>
      <PageCrumbs items={[{ label: 'Exams', href: '/exams' }, { label: exam.title }]} />
      <PageHeader eyebrow={`${exam.subject} · exam`} title={exam.title} description={exam.description} />
      <Panel className="mb-6">
        <dl className="grid gap-x-6 gap-y-2 p-4 font-mono text-[12.5px] sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-border/60 pb-2 sm:border-0 sm:pb-0">
              <dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <div className="mb-8">
        {intro.inProgressId ? (
          <ExamStarter resumeLabel="Resume exam" meta={{ slug: exam.slug, title: exam.title, durationMinutes: exam.durationMinutes, questions: intro.questions, attemptsLeft: left, allowHints: exam.allowHints }} />
        ) : left > 0 ? (
          <ExamStarter meta={{ slug: exam.slug, title: exam.title, durationMinutes: exam.durationMinutes, questions: intro.questions, attemptsLeft: left, allowHints: exam.allowHints }} />
        ) : (
          <p className="text-sm text-muted-foreground">No attempts left. Ask your instructor if you need another.</p>
        )}
      </div>
      {intro.attempts.length ? (
        <section>
          <h2 className="eyebrow mb-2">your attempts</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {intro.attempts.map((a, i) => (
              <li key={a.id}>
                {a.status === 'in_progress' ? (
                  <div className="flex items-center gap-3 px-4 py-2.5 font-mono text-[12.5px]">
                    <span className="text-muted-foreground">#{intro.attempts.length - i}</span>
                    <span className="text-warning">in progress</span>
                    <span className="ml-auto text-muted-foreground">started {timeAgo(new Date(a.startedAt))}</span>
                  </div>
                ) : (
                  <Link href={`/exams/${exam.slug}/attempts/${a.id}`} className="group flex items-center gap-3 px-4 py-2.5 font-mono text-[12.5px] hover:bg-accent/30">
                    <span className="text-muted-foreground">#{intro.attempts.length - i}</span>
                    {a.score != null ? <span className="tabular-nums">{a.score}/{a.total}</span> : <span className="text-muted-foreground">submitted</span>}
                    {a.passed != null ? <span className={a.passed ? 'text-success' : 'text-warning'}>{a.passed ? 'passed' : 'not passed'}</span> : null}
                    {a.status === 'auto_submitted' ? <span className="text-muted-foreground">auto-submitted</span> : null}
                    <span className="ml-auto text-muted-foreground">{a.submittedAt ? timeAgo(new Date(a.submittedAt)) : ''}</span>
                    <ChevronRight className="size-3.5 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
