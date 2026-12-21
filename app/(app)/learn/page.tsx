import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CircleCheck, Lock } from 'lucide-react';
import { Meter } from '@/components/common/meter';
import { Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { iconFor } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { roadmap, type RoadmapState } from '@/services/learning';

export const metadata: Metadata = { title: 'Roadmap' };

const STATE_LABEL: Record<RoadmapState, string> = { completed: 'completed', in_progress: 'in progress', unlocked: 'unlocked', locked: 'locked' };

export default function RoadmapPage() {
  return (
    <Page>
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-8 w-64" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>}>
        <Roadmap />
      </Suspense>
    </Page>
  );
}

async function Roadmap() {
  const user = await requireUser();
  const { title, description, items } = await roadmap(user.id);
  return (
    <>
      <PageHeader eyebrow="Roadmap" title={title} description={`${description} A subject unlocks when the one before it is at least half done.`} />
      <ol className="relative space-y-2 before:absolute before:bottom-6 before:left-[19px] before:top-6 before:w-px before:bg-border">
        {items.map((s) => {
          const Icon = iconFor(s.icon);
          const locked = s.state === 'locked';
          const inner = (
            <>
              <span className={cn('relative z-10 flex size-10 shrink-0 items-center justify-center rounded-md border bg-background',
                s.state === 'completed' ? 'border-success/50 text-success' : s.state === 'in_progress' ? 'border-primary/50 text-foreground' : 'border-border text-muted-foreground')}>
                {s.state === 'completed' ? <CircleCheck className="size-4" /> : locked ? <Lock className="size-4" /> : <Icon className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-[11px] text-muted-foreground">{String(s.position).padStart(2, '0')}</span>
                  <span className="truncate text-sm font-medium">{s.title}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{locked ? `Finish half of the previous subject to unlock.` : s.description}</span>
              </span>
              <span className="hidden w-32 shrink-0 items-center gap-2 sm:flex">
                <Meter value={s.percent} label={`${s.title} progress`} tone={s.state === 'completed' ? 'success' : 'default'} />
                <span className="w-9 text-right font-mono text-[11px] text-muted-foreground">{s.percent}%</span>
              </span>
              <span className={cn('w-20 shrink-0 text-right font-mono text-[11px]', s.state === 'in_progress' ? 'text-primary' : 'text-muted-foreground')}>{STATE_LABEL[s.state]}</span>
            </>
          );
          return (
            <li key={s.slug}>
              {locked ? (
                <div className="flex items-center gap-3 rounded-lg px-0 py-2 opacity-60" aria-disabled="true">{inner}</div>
              ) : (
                <Link href={`/subjects/${s.slug}`} className="flex items-center gap-3 rounded-lg py-2 pr-2 hover:bg-accent/40">{inner}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
