import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Panel } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireAdmin } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { adminOverview } from '@/services/admin';

export const metadata: Metadata = { title: 'Admin' };

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40" />)}</div>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const admin = await requireAdmin();
  const o = await adminOverview(admin.id);
  const tiles: Array<[string, string, string]> = [
    ['students', String(o.students), `${o.users} accounts`],
    ['active 7d', String(o.activeWeek), 'earned XP this week'],
    ['lessons done', String(o.lessonsDone), 'completions'],
    ['quiz avg', o.quizAverage == null ? '—' : `${o.quizAverage}%`, `${o.quizAttempts} attempts`],
    ['exam pass', o.examPassRate == null ? '—' : `${o.examPassRate}%`, `${o.examAttempts} graded`],
    ['NEXA', o.aiMode === 'claude' ? 'AI' : 'offline', o.aiMode === 'claude' ? 'Claude API' : 'no API key, or AI off'],
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3 xl:grid-cols-6">
        {tiles.map(([k, v, s]) => (
          <div key={k} className="bg-card p-4">
            <div className="eyebrow">{k}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{v}</div>
            <div className="truncate text-[12px] text-muted-foreground">{s}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Hardest topics (all students)">
          {o.weakTopics.length ? (
            <ul className="space-y-1.5 p-4 font-mono text-[12.5px]">
              {o.weakTopics.map((t) => (
                <li key={t.topic} className="flex items-center gap-3">
                  <span className="w-40 shrink-0 truncate">{t.topic}</span>
                  <span aria-hidden="true"><span className="text-warning">{'█'.repeat(Math.round(t.percent / 10))}</span><span className="text-secondary">{'█'.repeat(10 - Math.round(t.percent / 10))}</span></span>
                  <span className="text-muted-foreground">{t.percent}% wrong · {t.wrong}/{t.total}</span>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-muted-foreground">Not enough answers yet. The bugs are still hiding. 🐛</p>}
        </Panel>
        <Panel title="Recent admin actions">
          {o.actions.length ? (
            <ul className="divide-y divide-border font-mono text-[12px]">
              {o.actions.map((a) => (
                <li key={a.id} className="flex gap-3 px-4 py-2">
                  <span className="text-primary">{a.action}</span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{a.entityType}#{a.entityId} · {a.by ?? 'deleted user'}</span>
                  <span className="shrink-0 text-muted-foreground">{timeAgo(a.at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-muted-foreground">Nothing changed yet. git log is empty.</p>}
        </Panel>
      </div>
    </div>
  );
}
