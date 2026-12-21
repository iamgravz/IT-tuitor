'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { completeLesson, recordLessonVisit } from '@/app/(app)/subjects/actions';
import { celebrate } from '@/components/common/reward';
import { Button } from '@/components/ui/button';

/** Records the visit once per page view (for "Continue learning"). */
export function LessonVisit({ lessonId }: { lessonId: number }) {
  useEffect(() => { void recordLessonVisit(lessonId).catch(() => {}); }, [lessonId]);
  return null;
}

export function LessonFooter({ lessonId, completed, prev, next, xp }: {
  lessonId: number; completed: boolean; xp: number;
  prev: { title: string; href: string } | null; next: { title: string; href: string } | null;
}) {
  const router = useRouter();
  const [done, setDone] = useState(completed);
  const [pending, start] = useTransition();

  function complete() {
    start(async () => {
      const r = await completeLesson(lessonId);
      if (!r.ok) { toast.error(r.error); return; }
      setDone(true);
      celebrate(r, 'Lesson completed ✓');
      if (!r.awarded && !r.newBadges.length) toast('Marked complete.');
    });
  }

  return (
    <div className="mt-12 border-t border-border pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {done ? (
          <span className="flex items-center gap-2 text-sm text-success"><Check className="size-4" /> Completed</span>
        ) : (
          <Button onClick={complete} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />} Mark as complete <span className="font-mono text-xs opacity-70">+{xp} XP</span>
          </Button>
        )}
        {next ? (
          <Button variant={done ? 'default' : 'outline'} onClick={() => router.push(next.href)}>
            Next: <span className="max-w-48 truncate">{next.title}</span> <ArrowRight />
          </Button>
        ) : null}
      </div>
      <nav className="mt-6 grid gap-2 sm:grid-cols-2" aria-label="Lesson navigation">
        {prev ? (
          <Link href={prev.href} className="rounded-lg border border-border px-4 py-3 hover:bg-accent/50">
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><ArrowLeft className="size-3" /> Previous</span>
            <span className="mt-0.5 block truncate text-sm">{prev.title}</span>
          </Link>
        ) : <span />}
        {next ? (
          <Link href={next.href} className="rounded-lg border border-border px-4 py-3 text-right hover:bg-accent/50">
            <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">Next <ArrowRight className="size-3" /></span>
            <span className="mt-0.5 block truncate text-sm">{next.title}</span>
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
