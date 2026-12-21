import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ChallengeWorkspace } from '@/components/practice/challenge-workspace';
import { PageCrumbs } from '@/components/shell/workspace';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { challengeDetail } from '@/services/practice';

export default function ChallengePage({ params }: PageProps<'/practice/[slug]'>) {
  return (
    <Suspense fallback={<div className="flex h-full"><Skeleton className="m-4 hidden w-96 lg:block" /><Skeleton className="m-4 flex-1" /></div>}>
      <Challenge params={params} />
    </Suspense>
  );
}

async function Challenge({ params }: { params: PageProps<'/practice/[slug]'>['params'] }) {
  const { slug } = await params;
  const user = await requireUser();
  const c = await challengeDetail(user.id, slug);
  if (!c) notFound();
  return (
    <>
      <PageCrumbs items={[{ label: 'Challenges', href: '/practice' }, { label: c.title }]} />
      <ChallengeWorkspace c={c} />
    </>
  );
}
