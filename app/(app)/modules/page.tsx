import Link from 'next/link';
import { Suspense } from 'react';
import type { Metadata } from 'next';
import { asc, count, eq } from 'drizzle-orm';
import { Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db/client';

export const metadata: Metadata = { title: 'Modules' };

export default function ModulesPage() {
  return (
    <Page>
      <PageHeader title="Modules" description="Every module across all subjects." />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}><ModuleTable /></Suspense>
    </Page>
  );
}

async function ModuleTable() {
  await requireUser();
  const rows = await db.select({
    slug: schema.courseModule.slug, title: schema.courseModule.title, difficulty: schema.courseModule.difficulty, minutes: schema.courseModule.estimatedMinutes,
    subject: schema.subject.title, subjectSlug: schema.subject.slug, lessons: count(schema.lesson.id),
  }).from(schema.courseModule)
    .innerJoin(schema.subject, eq(schema.subject.id, schema.courseModule.subjectId))
    .leftJoin(schema.lesson, eq(schema.lesson.moduleId, schema.courseModule.id))
    .groupBy(schema.courseModule.id, schema.subject.id)
    .orderBy(asc(schema.subject.id), asc(schema.courseModule.position));
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-[13px]">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-border"><th className="px-3.5 py-2 font-medium">Module</th><th className="px-3.5 py-2 font-medium">Subject</th><th className="px-3.5 py-2 font-medium">Level</th><th className="px-3.5 py-2 text-right font-medium">Lessons</th><th className="px-3.5 py-2 text-right font-medium">Time</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.slug} className="hover:bg-accent/40">
              <td className="px-3.5 py-2.5"><Link href={`/subjects/${r.subjectSlug}`} className="hover:underline">{r.title}</Link></td>
              <td className="px-3.5 py-2.5 text-muted-foreground">{r.subject}</td>
              <td className="px-3.5 py-2.5 font-mono text-xs text-muted-foreground">{r.difficulty}</td>
              <td className="px-3.5 py-2.5 text-right font-mono text-xs">{r.lessons}</td>
              <td className="px-3.5 py-2.5 text-right font-mono text-xs text-muted-foreground">{r.minutes}m</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
