import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Meter } from '@/components/common/meter';
import { Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { iconFor } from '@/lib/icons';
import { roadmap } from '@/services/learning';

export const metadata: Metadata = { title: 'Subjects' };

export default function SubjectsPage() {
  return (
    <Page width="wide">
      <PageHeader title="Subjects" description="Everything in the curriculum. Open a subject to see its modules and lessons." />
      <Suspense fallback={<div className="grid gap-px overflow-hidden rounded-lg border border-border sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-none" />)}</div>}>
        <SubjectGrid />
      </Suspense>
    </Page>
  );
}

async function SubjectGrid() {
  const user = await requireUser();
  const { items } = await roadmap(user.id);
  return (
    <ul className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
      {items.map((s) => {
        const Icon = iconFor(s.icon);
        return (
          <li key={s.slug} className="bg-background">
            <Link href={`/subjects/${s.slug}`} className="flex h-full flex-col gap-3 p-4 hover:bg-card">
              <div className="flex items-center gap-2.5">
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-sm font-medium">{s.title}</span>
                <span className="ml-auto font-mono text-[11px] text-muted-foreground">{s.total ? `${s.completed}/${s.total}` : 'soon'}</span>
              </div>
              <p className="line-clamp-2 text-[13px] text-muted-foreground">{s.description}</p>
              <Meter value={s.percent} label={`${s.title} progress`} className="mt-auto" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
