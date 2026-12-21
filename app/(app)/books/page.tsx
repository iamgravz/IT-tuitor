import Link from 'next/link';
import { Suspense } from 'react';
import { Bookmark, Clock } from 'lucide-react';
import { Meter } from '@/components/common/meter';
import { EmptyState, Page, PageHeader } from '@/components/shell/page';
import { Skeleton } from '@/components/ui/skeleton';
import { requireUser } from '@/lib/auth/session';
import { timeAgo } from '@/lib/format';
import { allNotes, listBooks } from '@/services/library';

export default function BooksPage() {
  return (
    <Page width="wide">
      <PageHeader eyebrow="Learn" title="Library" description="Short study modules. Select any passage to highlight it, take notes, or ask NEXA." />
      <Suspense fallback={<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40" />)}</div>}>
        <Shelf />
      </Suspense>
    </Page>
  );
}

async function Shelf() {
  const user = await requireUser();
  const [books, notes] = await Promise.all([listBooks(user.id), allNotes(user.id)]);
  if (!books.length) return <EmptyState title="The shelf is empty." description="Even the library returned 404. An admin can add books." />;
  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {books.map((b) => {
          const pct = b.sections ? Math.round((b.read / b.sections) * 100) : 0;
          return (
            <li key={b.id}>
              <Link href={`/books/${b.slug}/${b.continuePosition ?? 1}`} className="flex h-full flex-col rounded-lg border border-border bg-card p-4 transition-colors hover:border-muted-foreground/40">
                <div className="font-mono text-[11px] text-muted-foreground">{b.subject} · {b.difficulty}</div>
                <h2 className="mt-1 text-sm font-medium">{b.title}</h2>
                <p className="mt-1 line-clamp-2 flex-1 text-[13px] text-muted-foreground">{b.description}</p>
                <div className="mt-3 flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="size-3" aria-hidden="true" />{b.minutes}m</span>
                  <span>{b.read}/{b.sections}</span>
                  {b.bookmarks ? <span className="flex items-center gap-1 text-warning"><Bookmark className="size-3 fill-current" aria-hidden="true" />{b.bookmarks}</span> : null}
                  <span className="ml-auto">{b.continuePosition && pct < 100 ? 'continue →' : pct === 100 ? 'done ✓' : 'start →'}</span>
                </div>
                <Meter value={pct} label={`${b.title}: ${pct}% read`} className="mt-2" tone={pct === 100 ? 'success' : 'default'} />
              </Link>
            </li>
          );
        })}
      </ul>
      <aside>
        <h2 className="eyebrow mb-2">my notes</h2>
        {notes.length ? (
          <ul className="space-y-2">
            {notes.slice(0, 12).map((n) => (
              <li key={n.id}>
                <Link href={`/books/${n.slug}/${n.position}`} className="block rounded-md border border-border px-3 py-2 text-[12.5px] hover:bg-accent/30">
                  {n.highlight ? <p className="line-clamp-2 border-l-2 border-warning/60 pl-2 text-muted-foreground">{n.highlight}</p> : null}
                  {n.body ? <p className="mt-1 line-clamp-2">{n.body}</p> : null}
                  <p className="mt-1 truncate font-mono text-[10.5px] text-muted-foreground">{n.book} · {n.section} · {timeAgo(n.createdAt)}</p>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-[13px] text-muted-foreground">Highlights and notes you take while reading show up here.</p>}
      </aside>
    </div>
  );
}
