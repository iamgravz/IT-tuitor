import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Bot } from 'lucide-react';
import { ReviewList, TopicBars } from '@/components/assess/review-list';
import { Page, PageHeader, Panel } from '@/components/shell/page';
import { PageCrumbs } from '@/components/shell/workspace';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { examResult } from '@/services/assessment';

export default function ExamResultPage({ params }: PageProps<'/exams/[slug]/attempts/[attempt]'>) {
  return (
    <Page width="narrow">
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-8 w-64" /><Skeleton className="h-32" /><Skeleton className="h-64" /></div>}>
        <Result params={params} />
      </Suspense>
    </Page>
  );
}

async function Result({ params }: { params: PageProps<'/exams/[slug]/attempts/[attempt]'>['params'] }) {
  const { slug, attempt } = await params;
  const id = Number(attempt);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const user = await requireUser();
  const r = await examResult(user.id, id);
  if (!r || r.exam.slug !== slug) notFound();
  const lines = r.nexa ? [r.nexa.completion, r.nexa.reaction, r.nexa.improvement].filter(Boolean) : [];

  return (
    <>
      <PageCrumbs items={[{ label: 'Exams', href: '/exams' }, { label: r.exam.title, href: `/exams/${slug}` }, { label: 'Result' }]} />
      <PageHeader eyebrow="exam result" title={r.exam.title}
        description={r.attempt.status === 'auto_submitted' ? 'Time ran out, so your saved answers were submitted automatically.' : 'Submitted.'} />

      <Panel className="mb-6 p-5">
        {r.percent == null ? (
          <p className="text-sm text-muted-foreground">Your instructor has hidden results for this exam. NEXA is available again.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
              <div>
                <div className="eyebrow">score</div>
                <div className="font-mono text-3xl font-semibold tabular-nums">{r.attempt.score}<span className="text-muted-foreground">/{r.attempt.total}</span></div>
              </div>
              <div className="font-mono text-sm tabular-nums text-muted-foreground">{r.percent}% · pass {r.exam.passingPercent}%</div>
              <div className={r.attempt.passed ? 'font-mono text-sm text-success' : 'font-mono text-sm text-warning'}>{r.attempt.passed ? 'PASSED · XP +100' : 'NOT PASSED'}</div>
            </div>
            {lines.length ? (
              <div className="mt-4 flex gap-2 text-sm text-muted-foreground">
                <Bot className="mt-0.5 size-4 shrink-0 text-nexa" aria-hidden="true" />
                <div className="space-y-1">{lines.map((l) => <p key={l}>{l}</p>)}</div>
              </div>
            ) : null}
          </>
        )}
      </Panel>

      {r.topics ? (
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <Panel className="p-4"><h2 className="eyebrow mb-3">by topic</h2><TopicBars topics={r.topics} /></Panel>
          <Panel className="p-4 text-sm">
            <h2 className="eyebrow mb-2">strong</h2>
            <p className="text-muted-foreground">{r.nexa?.strong.length ? r.nexa.strong.join(', ') : 'Nothing above 80% yet.'}</p>
            <h2 className="eyebrow mb-2 mt-4">needs practice</h2>
            <p className="text-muted-foreground">{r.nexa?.weak.length ? r.nexa.weak.join(', ') : 'Nothing below 70%.'}</p>
          </Panel>
        </div>
      ) : null}

      {r.review ? (
        <section className="mb-6">
          <h2 className="eyebrow mb-2">review</h2>
          <ReviewList items={r.review} />
        </section>
      ) : r.percent != null ? <p className="mb-6 text-sm text-muted-foreground">This exam shows the score only, not the answers.</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href={`/exams/${slug}`}>Back to exam</Link></Button>
        <Button asChild variant="ghost"><Link href="/progress">See progress</Link></Button>
      </div>
    </>
  );
}
