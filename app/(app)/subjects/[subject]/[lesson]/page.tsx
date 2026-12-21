import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ClipboardCheck, SquareTerminal } from 'lucide-react';
import { Meter } from '@/components/common/meter';
import { LessonFooter, LessonVisit } from '@/components/learn/lesson-actions';
import { SelectionAsk } from '@/components/learn/selection-ask';
import { StatusIcon } from '@/components/learn/status-icon';
import { VideoLesson } from '@/components/learn/video-lesson';
import { AskNexaButton } from '@/components/nexa/ask-nexa-button';
import { Markdown } from '@/components/nexa/markdown';
import { NexaContext, PageCrumbs } from '@/components/shell/workspace';
import { Simulation, SIM_TITLES } from '@/components/sims';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { cn } from '@/lib/utils';
import { headings, lessonPage } from '@/services/learning';

export default function LessonPage({ params }: PageProps<'/subjects/[subject]/[lesson]'>) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: PageProps<'/subjects/[subject]/[lesson]'>['params'] }) {
  const { subject, lesson: slug } = await params;
  const user = await requireUser();
  const data = await lessonPage(subject, slug, user.id);
  if (!data) notFound();
  const { outline, module, lesson, prev, next, position, video, quiz, status } = data;
  const body = lesson.content.replace(/^\s*# .+\n/, ''); // the page shows the title itself
  const toc = headings(body);
  const href = (s: string) => `/subjects/${outline.subject.slug}/${s}`;
  const practiceHref = outline.subject.slug === 'git-github' ? '/git' : '/ide';

  return (
    <div className="flex min-h-full">
      <PageCrumbs items={[{ label: 'Subjects', href: '/subjects' }, { label: outline.subject.title, href: `/subjects/${outline.subject.slug}` }, { label: lesson.title }]} />
      <NexaContext value={{ kind: 'lesson', title: lesson.title, subtitle: `${outline.subject.title} · Lesson ${position.index}`, ref: { lessonId: lesson.id } }} />
      <LessonVisit lessonId={lesson.id} />

      {/* Left: the subject outline */}
      <aside className="sticky top-0 hidden h-[calc(100dvh-2.75rem)] w-64 shrink-0 overflow-y-auto border-r border-border px-3 py-6 scroll-thin lg:block" aria-label={`${outline.subject.title} lessons`}>
        <Link href={`/subjects/${outline.subject.slug}`} className="block px-2 text-[13px] font-medium hover:underline">{outline.subject.title}</Link>
        <div className="mt-2 flex items-center gap-2 px-2">
          <Meter value={outline.percent} label={`${outline.subject.title} progress`} />
          <span className="font-mono text-[11px] text-muted-foreground">{outline.percent}%</span>
        </div>
        <nav className="mt-5 space-y-4">
          {outline.modules.map((m, mi) => (
            <div key={m.id}>
              <div className="eyebrow mb-1 px-2">{mi + 1}. {m.title}</div>
              <ul className="space-y-px">
                {m.lessons.map((l) => (
                  <li key={l.id}>
                    <Link href={href(l.slug)} aria-current={l.id === lesson.id ? 'page' : undefined}
                      className={cn('flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px]', l.id === lesson.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground')}>
                      <StatusIcon status={l.id === lesson.id && l.status === 'not_started' ? 'in_progress' : l.status} />
                      <span className="truncate">{l.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* Center: the lesson */}
      <article className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-[44rem]">
          <p className="font-mono text-xs text-muted-foreground">{module.title} · Lesson {position.index} of {position.total}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{lesson.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 lg:hidden">
            <Link href={`/subjects/${outline.subject.slug}`} className="rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">All lessons</Link>
            <AskNexaButton variant="outline" prompt={`Summarize "${lesson.title}" in 5 bullet points.`} label="Ask NEXA" />
          </div>

          <SelectionAsk>
            <Markdown className="mt-6">{body}</Markdown>
          </SelectionAsk>

          {video ? <VideoLesson title={video.title} url={video.url} duration={video.durationSeconds} checkpoints={video.checkpoints} /> : null}

          {lesson.simulation ? (
            <section className="mt-10" aria-labelledby="sim-title">
              <div className="eyebrow mb-2">Interactive example</div>
              <div className="rounded-lg border border-border bg-card p-3 sm:p-4">
                <h2 id="sim-title" className="mb-3 text-sm font-medium">{SIM_TITLES[lesson.simulation] ?? 'Simulation'}</h2>
                <Simulation name={lesson.simulation} />
              </div>
            </section>
          ) : null}

          <section className="mt-10" aria-label="Practice">
            <div className="eyebrow mb-2">Try it yourself</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link href={practiceHref} className="flex items-start gap-3 rounded-lg border border-border px-4 py-3 hover:bg-accent/50">
                <SquareTerminal className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
                <span><span className="block text-sm font-medium">{practiceHref === '/git' ? 'Open the Git lab' : 'Open the IDE'}</span><span className="text-xs text-muted-foreground">Practice what you just read.</span></span>
              </Link>
              {quiz ? (
                <Link href={`/quizzes/${quiz.slug}`} className="flex items-start gap-3 rounded-lg border border-border px-4 py-3 hover:bg-accent/50">
                  <ClipboardCheck className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
                  <span><span className="block text-sm font-medium">{quiz.title}</span><span className="text-xs text-muted-foreground">Check your understanding.</span></span>
                </Link>
              ) : null}
            </div>
            <p className="mt-4 text-[13px] text-muted-foreground">Stuck on a part? Select the text and ask NEXA, or press <kbd className="rounded border border-border px-1 font-mono text-[11px]">Ctrl J</kbd>.</p>
          </section>

          <LessonFooter
            lessonId={lesson.id}
            completed={status === 'completed'}
            xp={lesson.xpReward}
            prev={prev ? { title: prev.title, href: href(prev.slug) } : null}
            next={next ? { title: next.title, href: href(next.slug) } : null}
          />
        </div>
      </article>

      {/* Right: context rail (hidden while NEXA is docked) */}
      <aside className="sticky top-0 hidden h-[calc(100dvh-2.75rem)] w-56 shrink-0 overflow-y-auto py-10 pr-6 scroll-thin xl:block xl:nexa-open:hidden" aria-label="On this page">
        {toc.length ? (
          <>
            <div className="eyebrow mb-2">On this page</div>
            <ul className="space-y-1.5 text-[13px]">
              {toc.map((h) => (
                <li key={h.id} className={h.level === 3 ? 'pl-3' : ''}><a href={`#${h.id}`} className="text-muted-foreground hover:text-foreground">{h.text}</a></li>
              ))}
            </ul>
          </>
        ) : null}
        <div className="eyebrow mb-2 mt-8">NEXA</div>
        <div className="flex flex-col items-start gap-1">
          <AskNexaButton prompt={`Explain "${lesson.title}" more simply, with an everyday analogy.`} label="Explain simpler" />
          <AskNexaButton prompt={`Give me a real-world example of "${lesson.title}" that an IT student would see at work.`} label="Real-world example" />
          <AskNexaButton prompt={`Quiz me with 3 short questions on "${lesson.title}". Ask one at a time.`} label="Quiz me" />
        </div>
      </aside>
    </div>
  );
}

function LessonSkeleton() {
  return (
    <div className="mx-auto max-w-[44rem] space-y-4 px-4 py-10" aria-busy="true">
      <Skeleton className="h-4 w-48" /><Skeleton className="h-8 w-80" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-40 w-full" />
    </div>
  );
}
