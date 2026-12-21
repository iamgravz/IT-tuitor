import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { QuizRunner } from '@/components/assess/quiz-runner';
import { Page, PageHeader } from '@/components/shell/page';
import { PageCrumbs } from '@/components/shell/workspace';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { quizIntro } from '@/services/assessment';

export default function QuizPage({ params }: PageProps<'/quizzes/[slug]'>) {
  return (
    <Page width="narrow">
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-96" /><Skeleton className="mt-6 h-48" /></div>}>
        <Quiz params={params} />
      </Suspense>
    </Page>
  );
}

async function Quiz({ params }: { params: PageProps<'/quizzes/[slug]'>['params'] }) {
  const { slug } = await params;
  const user = await requireUser();
  const intro = await quizIntro(user.id, slug);
  if (!intro) notFound();
  return (
    <>
      <PageCrumbs items={[{ label: 'Quizzes', href: '/quizzes' }, { label: intro.title }]} />
      <PageHeader
        eyebrow={`${intro.subject} · quiz`}
        title={intro.title}
        description={intro.description}
      />
      <div className="mb-6 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[12px] text-muted-foreground">
        <span>{intro.questionCount} questions</span>
        <span>{intro.timeLimitSeconds ? `${Math.round(intro.timeLimitSeconds / 60)} min limit` : 'no time limit'}</span>
        <span>{intro.xpPerCorrect} XP per correct</span>
        {intro.history[0] ? <span>last {intro.history[0].score}/{intro.history[0].total} · {timeAgo(new Date(intro.history[0].completedAt))}</span> : null}
      </div>
      <QuizRunner
        meta={{ slug: intro.slug, title: intro.title, questionCount: intro.questionCount, timeLimitSeconds: intro.timeLimitSeconds }}
        resume={intro.resume}
      />
    </>
  );
}
