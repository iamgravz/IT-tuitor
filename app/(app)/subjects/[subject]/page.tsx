import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Play } from 'lucide-react';
import { Meter } from '@/components/common/meter';
import { StatusIcon } from '@/components/learn/status-icon';
import { AskNexaButton } from '@/components/nexa/ask-nexa-button';
import { EmptyState, Page } from '@/components/shell/page';
import { NexaContext, PageCrumbs } from '@/components/shell/workspace';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { subjectOutline } from '@/services/learning';

export default function SubjectPage({ params }: PageProps<'/subjects/[subject]'>) {
  return (
    <Page>
      <Suspense fallback={<div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-96" /><Skeleton className="h-72 w-full" /></div>}>
        <Subject params={params} />
      </Suspense>
    </Page>
  );
}

const KIND_LABEL: Record<string, string> = { reading: 'read', video: 'video', interactive: 'interactive' };

async function Subject({ params }: { params: PageProps<'/subjects/[subject]'>['params'] }) {
  const { subject: slug } = await params;
  const user = await requireUser();
  const data = await subjectOutline(slug, user.id);
  if (!data) notFound();
  const { subject, modules, percent, completed, total } = data;
  const lessons = modules.flatMap((m) => m.lessons);
  const resume = lessons.find((l) => l.status === 'in_progress') ?? lessons.find((l) => l.status !== 'completed') ?? lessons[0];

  return (
    <div>
      <PageCrumbs items={[{ label: 'Subjects', href: '/subjects' }, { label: subject.title }]} />
      <NexaContext value={{ kind: 'general', title: subject.title, subtitle: 'Subject overview' }} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-[22px]">{subject.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{subject.description}</p>
          {total ? (
            <div className="mt-4 flex max-w-sm items-center gap-3">
              <Meter value={percent} label={`${subject.title} progress`} />
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{completed}/{total} lessons</span>
            </div>
          ) : null}
        </div>
        {resume ? (
          <div className="flex shrink-0 gap-2">
            <AskNexaButton variant="outline" prompt={`What will I learn in ${subject.title}, and why does it matter for an IT job?`} label="What's in it?" />
            <Button asChild><Link href={`/subjects/${subject.slug}/${resume.slug}`}><Play /> {completed ? 'Continue' : 'Start'}</Link></Button>
          </div>
        ) : null}
      </div>

      {modules.length === 0 || total === 0 ? (
        <div className="mt-8"><EmptyState title="Lessons are on the way." description="This subject is on the roadmap; its lessons are still being written." /></div>
      ) : (
        <ol className="mt-8 space-y-6">
          {modules.map((m, i) => {
            const done = m.lessons.filter((l) => l.status === 'completed').length;
            return (
              <li key={m.id}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-medium"><span className="font-mono text-muted-foreground">{String(i + 1).padStart(2, '0')}</span> {m.title}</h2>
                  <span className="font-mono text-[11px] text-muted-foreground">{m.difficulty} · {m.minutes} min · {done}/{m.lessons.length}</span>
                </div>
                <p className="mb-2 text-[13px] text-muted-foreground">{m.summary}</p>
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {m.lessons.map((l) => (
                    <li key={l.id}>
                      <Link href={`/subjects/${subject.slug}/${l.slug}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-accent/50">
                        <StatusIcon status={l.status} />
                        <span className="min-w-0 flex-1 truncate text-[13.5px]">{l.title}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">{KIND_LABEL[l.kind] ?? l.kind}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
