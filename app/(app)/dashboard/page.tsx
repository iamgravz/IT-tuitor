import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ArrowRight, BookOpen, ClipboardCheck, Code2, GitBranch, Play, Sparkles } from 'lucide-react';
import { Meter } from '@/components/common/meter';
import { AskNexaButton } from '@/components/nexa/ask-nexa-button';
import { EmptyState, Page, Panel, SectionLabel } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { levelFromXp, levelTitle } from '@/lib/gamification';
import { continueLearning, dailyChallenge, recentActivity, recommendations } from '@/services/dashboard';
import { currentStreak, xpTotal } from '@/services/gamification';

export const metadata: Metadata = { title: 'Home' };

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat('en-PH', { hour: 'numeric', hourCycle: 'h23', timeZone: process.env.APP_TIMEZONE ?? 'Asia/Manila' }).format(new Date()));
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const ACTIVITY_ICON = { lesson: BookOpen, quiz: ClipboardCheck, challenge: Code2 } as const;
const REC_ICON = { quiz: ClipboardCheck, challenge: Code2, lesson: BookOpen, git: GitBranch } as const;

export default function DashboardPage() {
  return (
    <Page>
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </Page>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const [cont, activity, recs, daily, xp, streak] = await Promise.all([
    continueLearning(user.id), recentActivity(user.id), recommendations(user.id), dailyChallenge(user.id), xpTotal(user.id), currentStreak(user.id),
  ]);
  const lvl = levelFromXp(xp);
  const firstName = user.name.split(/\s+/)[0] || user.name;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-[22px]">{greeting()}, {firstName}.</h1>
          <p className="mt-1 text-sm text-muted-foreground">Ready to continue?</p>
        </div>
        <div className="flex items-center gap-4 font-mono text-xs text-muted-foreground">
          <span title={levelTitle(lvl.level)}>Level {lvl.level}</span>
          <span>🔥 {streak.current} day{streak.current === 1 ? '' : 's'}</span>
          <span className="flex items-center gap-2">
            <span>{xp.toLocaleString()} XP</span>
            <Meter value={lvl.progress * 100} label={`Progress to level ${lvl.level + 1}`} className="w-16" />
          </span>
        </div>
      </header>

      {/* 1. The current task */}
      {cont ? (
        <Panel className="p-5 sm:p-6">
          <div className="eyebrow">Continue learning</div>
          <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="text-[13px] text-muted-foreground">{cont.subject} <span className="text-muted-foreground/50">/</span> {cont.module}</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">{cont.lesson}</h2>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">{cont.summary}</p>
              <div className="mt-4 flex max-w-sm items-center gap-3">
                <Meter value={cont.percent} label={`${cont.subject} progress`} />
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{cont.percent}%</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <AskNexaButton variant="outline" prompt={`Give me a quick recap of "${cont.lesson}" before I continue.`} label="Recap with NEXA" />
              <Button asChild><Link href={cont.href}><Play /> Continue</Link></Button>
            </div>
          </div>
        </Panel>
      ) : (
        <EmptyState title="Nothing in progress yet." description="Pick a subject and start your first lesson." action={<Button asChild><Link href="/subjects">Browse subjects</Link></Button>} />
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* 2. Recent activity */}
        <section>
          <SectionLabel action={<Link href="/progress" className="text-xs text-muted-foreground hover:text-foreground">View progress</Link>}>Recent activity</SectionLabel>
          {activity.length ? (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {activity.map((a, i) => {
                const Icon = ACTIVITY_ICON[a.kind];
                return (
                  <li key={`${a.href}-${i}`}>
                    <Link href={a.href} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-accent/50">
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px]">{a.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{a.meta}</span>
                      </span>
                      <time className="shrink-0 font-mono text-[11px] text-muted-foreground" dateTime={a.at.toISOString()}>{timeAgo(a.at)}</time>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="No recent activity." description="Your bugs are waiting. 😄" action={<Button asChild variant="outline" size="sm"><Link href="/practice">Open a challenge</Link></Button>} />
          )}
        </section>

        {/* 3. Recommended + daily */}
        <section className="space-y-6">
          <div>
            <SectionLabel>Recommended</SectionLabel>
            <ul className="space-y-2">
              {recs.map((r) => {
                const Icon = REC_ICON[r.kind];
                return (
                  <li key={r.href + r.title}>
                    <Link href={r.href} className="group flex items-start gap-3 rounded-lg border border-border bg-card px-3.5 py-3 hover:bg-accent/50">
                      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-medium">{r.title}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{r.reason}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{r.minutes}m</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {daily ? (
            <div>
              <SectionLabel>Daily challenge</SectionLabel>
              <Link href={daily.href} className="flex items-center gap-3 rounded-lg border border-border px-3.5 py-3 hover:bg-accent/50">
                <Sparkles className="size-4 shrink-0 text-warning" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{daily.title}</span>
                {daily.done
                  ? <span className="font-mono text-xs text-success">✓ done</span>
                  : <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground">+{daily.xp} XP <ArrowRight className="size-3" /></span>}
              </Link>
            </div>
          ) : null}

          <p className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
            <Kbd>Ctrl K</Kbd> search or run · <Kbd>Ctrl J</Kbd> NEXA · <Kbd>Ctrl B</Kbd> sidebar
          </p>
        </section>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading your workspace">
      <div className="space-y-2"><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-32" /></div>
      <Skeleton className="h-40 w-full" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
    </div>
  );
}
