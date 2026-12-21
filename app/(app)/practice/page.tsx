import Link from 'next/link';
import { Suspense } from 'react';
import { Check, ChevronRight, Circle, CircleDot } from 'lucide-react';
import { EmptyState, Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { listChallenges } from '@/services/practice';
import { cn } from '@/lib/utils';

export default function PracticePage() {
  return (
    <Page>
      <PageHeader eyebrow="Practice" title="Challenges" description="Fix or write a function until every test passes. Tests run in a sandbox in your browser." />
      <Suspense fallback={<div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>}>
        <List />
      </Suspense>
    </Page>
  );
}

async function List() {
  const user = await requireUser();
  const items = await listChallenges(user.id);
  if (!items.length) return <EmptyState title="No challenges yet." description="Zero bugs found. Suspicious. 🤔" />;
  const solved = items.filter((i) => i.solved).length;
  return (
    <>
      <p className="mb-3 font-mono text-[12px] text-muted-foreground">{solved}/{items.length} solved</p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {items.map((c) => (
          <li key={c.id}>
            <Link href={`/practice/${c.slug}`} className="group flex items-center gap-3 px-4 py-3 hover:bg-accent/30">
              {c.solved ? <Check className="size-4 shrink-0 text-success" aria-label="Solved" />
                : c.tried ? <CircleDot className="size-4 shrink-0 text-warning" aria-label="Attempted" />
                  : <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="Not started" />}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{c.title}</div>
                <div className="font-mono text-[11.5px] text-muted-foreground">{c.subject} · {c.tests} tests</div>
              </div>
              <span className={cn('hidden font-mono text-[11.5px] sm:inline', c.difficulty === 'beginner' ? 'text-success' : c.difficulty === 'intermediate' ? 'text-warning' : 'text-destructive')}>{c.difficulty}</span>
              <span className="w-14 text-right font-mono text-[11.5px] text-muted-foreground">{c.xp} XP</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
