import { Suspense } from 'react';
import type { Metadata } from 'next';
import { GitLab } from '@/components/git/git-lab';
import { Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { gitStepsDone } from '@/services/git-lab';

export const metadata: Metadata = { title: 'Git' };

export default function GitPage() {
  return (
    <Page width="wide">
      <PageHeader eyebrow="Practice" title="Git workspace" description="Working tree → staging → commit → local → remote. Three hands-on exercises; nothing here touches a real repository." />
      <Suspense fallback={<div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}</div>}>
        <Lab />
      </Suspense>
    </Page>
  );
}

async function Lab() {
  const user = await requireUser();
  return <GitLab done={await gitStepsDone(user.id)} />;
}
