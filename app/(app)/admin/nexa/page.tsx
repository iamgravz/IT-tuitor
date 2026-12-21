import Link from 'next/link';
import { Suspense } from 'react';
import { SearchBox, WittyRowControls } from '@/components/admin/controls';
import { WittyForm } from '@/components/admin/witty-form';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/session';
import { listWitty } from '@/services/admin';
import { cn } from '@/lib/utils';

const CONTEXTS = ['', 'correct_answer', 'wrong_answer', 'repeat_mistake', 'struggling', 'improved', 'perfect', 'high_score', 'low_score', 'exam_complete', 'code_pass', 'code_fail', 'thinking'];

export default function NexaLinesPage({ searchParams }: PageProps<'/admin/nexa'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Lines searchParams={searchParams} />
    </Suspense>
  );
}

async function Lines({ searchParams }: { searchParams: PageProps<'/admin/nexa'>['searchParams'] }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 80) : '';
  const context = typeof sp.context === 'string' && CONTEXTS.includes(sp.context) ? sp.context : '';
  const rows = await listWitty({ q, context });
  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-[13px] text-muted-foreground">
        The lines NEXA opens feedback with, per moment, humor mode and language. New lines pass the same guard NEXA uses, so nothing that mocks a student gets in. Turning a line off removes it from rotation.
      </p>
      <WittyForm />
      <div className="flex flex-wrap items-center gap-3">
        <Suspense><SearchBox placeholder="Search lines" /></Suspense>
        <div className="flex flex-wrap gap-1">
          {CONTEXTS.map((c) => (
            <Link key={c || 'all'} href={`?${new URLSearchParams({ ...(q ? { q } : {}), ...(c ? { context: c } : {}) })}`}
              className={cn('rounded-md px-2 py-1 font-mono text-[11px]', context === c ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground')}>{c || 'all'}</Link>
          ))}
        </div>
      </div>
      <p className="font-mono text-[11.5px] text-muted-foreground">{rows.length} line{rows.length === 1 ? '' : 's'}{rows.length === 400 ? ' (first 400)' : ''}</p>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rows.map((r) => (
          <li key={r.id} className={cn('flex items-center gap-3 px-4 py-2', !r.active && 'opacity-50')}>
            <div className="min-w-0 flex-1">
              <p className="text-[13px]">{r.response}</p>
              <p className="font-mono text-[10.5px] text-muted-foreground">{r.context} · {r.humorLevel} · {r.language} · {r.category}</p>
            </div>
            <WittyRowControls id={r.id} active={r.active} />
          </li>
        ))}
        {!rows.length ? <li className="px-4 py-8 text-center text-sm text-muted-foreground">No lines here. NEXA falls back to its built-in ones.</li> : null}
      </ul>
    </div>
  );
}
