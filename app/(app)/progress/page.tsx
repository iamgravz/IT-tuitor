import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { TextMeter } from '@/components/common/meter';
import { XpChart } from '@/components/progress/xp-chart';
import { Page, PageHeader, Panel } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { iconFor } from '@/lib/icons';
import { recommendations, subjectProgress } from '@/services/dashboard';
import { badges, overview, topicAccuracy, xpByDay, xpHistory } from '@/services/progress';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Progress' };

export default function ProgressPage() {
  return (
    <Page width="wide">
      <PageHeader eyebrow="Personal" title="Progress" />
      <Suspense fallback={<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>}>
        <Body />
      </Suspense>
    </Page>
  );
}

async function Body() {
  const user = await requireUser();
  const [ov, subjects, topics, days, recs, earned, history] = await Promise.all([
    overview(user.id), subjectProgress(user.id), topicAccuracy(user.id), xpByDay(user.id, 14), recommendations(user.id), badges(user.id), xpHistory(user.id),
  ]);
  const strong = topics.filter((t) => t.percent >= 80 && t.total >= 2);
  const weak = topics.filter((t) => t.percent < 70).sort((a, b) => a.percent - b.percent);
  const got = earned.filter((b) => b.earnedAt);

  return (
    <div className="space-y-6">
      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4">
        {[
          ['level', `${ov.level}`, ov.title],
          ['xp', `${ov.xp}`, `${ov.next - ov.xp} to level ${ov.level + 1}`],
          ['streak', `🔥 ${ov.streak.current}`, `longest ${ov.streak.longest} day${ov.streak.longest === 1 ? '' : 's'}`],
          ['badges', `${got.length}/${earned.length}`, got[0] ? `latest: ${got.sort((a, b) => (b.earnedAt! > a.earnedAt! ? 1 : -1))[0].name}` : 'none yet'],
        ].map(([k, v, sub]) => (
          <div key={k} className="bg-card p-4">
            <div className="eyebrow">{k}</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{v}</div>
            <div className="truncate text-[12px] text-muted-foreground">{sub}</div>
          </div>
        ))}
      </div>
      <div className="font-mono text-[12.5px] text-muted-foreground" aria-label={`Level progress ${ov.progress}%`}>
        Level {ov.level} <span className="text-primary">{'█'.repeat(Math.round(ov.progress / 5))}</span><span className="text-secondary">{'█'.repeat(20 - Math.round(ov.progress / 5))}</span> {ov.progress}% → Level {ov.level + 1}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel className="p-4"><XpChart days={days} /></Panel>
        <Panel title="Subjects" className="overflow-hidden">
          <div className="space-y-1.5 p-4">
            {subjects.map((s) => <TextMeter key={s.slug} label={s.title} value={s.percent} href={`/subjects/${s.slug}`} />)}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Strong" className="text-sm">
          <ul className="space-y-1 p-4">
            {strong.length ? strong.slice(0, 8).map((t) => (
              <li key={t.topic} className="flex justify-between gap-2"><span className="min-w-0 break-words">✓ {t.topic}</span><span className="shrink-0 font-mono text-[12px] text-success">{t.percent}%</span></li>
            )) : <li className="text-muted-foreground">Answer a few more quizzes and your strengths show up here.</li>}
          </ul>
        </Panel>
        <Panel title="Needs practice" className="text-sm">
          <ul className="space-y-1 p-4">
            {weak.length ? weak.slice(0, 8).map((t) => (
              <li key={t.topic} className="flex justify-between gap-2"><span className="min-w-0 break-words">⚠ {t.topic}</span><span className="shrink-0 font-mono text-[12px] text-warning">{t.percent}% · {t.correct}/{t.total}</span></li>
            )) : <li className="text-muted-foreground">Nothing below 70%. Suspiciously clean code. 👀</li>}
          </ul>
        </Panel>
        <Panel title="Recommended next" className="text-sm">
          <ul className="divide-y divide-border">
            {recs.length ? recs.slice(0, 4).map((r) => (
              <li key={r.href + r.title}>
                <Link href={r.href} className="group flex items-center gap-2 px-4 py-2.5 hover:bg-accent/30">
                  <span className="min-w-0 flex-1"><span className="block truncate">{r.title}</span><span className="block truncate text-[12px] text-muted-foreground">{r.reason}</span></span>
                  <span className="font-mono text-[11px] text-muted-foreground">{r.minutes}m</span>
                  <ArrowRight className="size-3.5 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </Link>
              </li>
            )) : <li className="px-4 py-3 text-muted-foreground">You&apos;re all caught up.</li>}
          </ul>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Badges">
          <ul className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 xl:grid-cols-3">
            {earned.map((b) => {
              const Icon = iconFor(b.icon);
              return (
                <li key={b.slug} className={cn('flex items-start gap-3 bg-card p-3', !b.earnedAt && 'opacity-45')}>
                  <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', b.earnedAt ? 'bg-warning/15 text-warning' : 'bg-secondary text-muted-foreground')}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{b.name}{b.earnedAt ? '' : <span className="sr-only"> (locked)</span>}</span>
                    <span className="block text-[12px] text-muted-foreground">{b.description}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="XP history">
          <ul className="divide-y divide-border font-mono text-[12px]">
            {history.length ? history.map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-4 py-2">
                <span className="w-12 shrink-0 text-primary">+{x.amount}</span>
                <span className="min-w-0 flex-1 truncate font-sans text-[13px]">{x.reason}</span>
                <span className="shrink-0 text-muted-foreground">{timeAgo(x.at)}</span>
              </li>
            )) : <li className="px-4 py-3 font-sans text-muted-foreground">No XP yet. Your first lesson is waiting.</li>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
