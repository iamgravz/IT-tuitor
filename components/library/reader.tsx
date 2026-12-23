'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Bookmark, Check, ChevronDown, Highlighter, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { addNoteAction, deleteNoteAction, recordSectionAction, toggleBookmarkAction } from '@/app/(app)/books/actions';
import { celebrate } from '@/components/common/reward';
import { Meter } from '@/components/common/meter';
import { SelectionAsk } from '@/components/learn/selection-ask';
import { AskNexaButton } from '@/components/nexa/ask-nexa-button';
import { Markdown } from '@/components/nexa/markdown';
import { NexaContext, PageCrumbs } from '@/components/shell/workspace';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { timeAgo } from '@/lib/format';
import type { ReaderData, ReaderNote } from '@/services/library';
import { cn } from '@/lib/utils';

const HIGHLIGHT = 'nexa-note';

/** Paints saved highlights with the CSS Custom Highlight API: the article's DOM is never changed. */
function usePaintHighlights(root: React.RefObject<HTMLElement | null>, texts: string[]) {
  useEffect(() => {
    const el = root.current;
    const registry = typeof CSS !== 'undefined' && 'highlights' in CSS ? (CSS as unknown as { highlights: Map<string, unknown> }).highlights : null;
    const HighlightCtor = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    if (!el || !registry || !HighlightCtor) return;
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
    const starts: number[] = [];
    let all = '';
    for (const n of nodes) { starts.push(all.length); all += n.data; }
    const locate = (offset: number) => {
      let i = starts.length - 1;
      while (i > 0 && starts[i] > offset) i--;
      return { node: nodes[i], offset: offset - starts[i] };
    };
    const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
    const flat = all.replace(/\s/g, ' ');
    const ranges: Range[] = [];
    for (const t of texts) {
      const needle = norm(t);
      if (needle.length < 3) continue;
      // Selections lose line breaks; compare with whitespace collapsed by trying the first words.
      let at = flat.indexOf(needle);
      if (at === -1) at = flat.indexOf(needle.slice(0, 40));
      if (at === -1) continue;
      const a = locate(at);
      const b = locate(Math.min(all.length, at + needle.length));
      try {
        const r = document.createRange();
        r.setStart(a.node, Math.min(a.offset, a.node.length));
        r.setEnd(b.node, Math.min(b.offset, b.node.length));
        ranges.push(r);
      } catch { /* text moved; skip */ }
    }
    registry.set(HIGHLIGHT, new HighlightCtor(...ranges));
    return () => { registry.delete(HIGHLIGHT); };
  }, [root, texts]);
}

/** The panel exists twice (inline on small screens, a rail on wide ones): focus the one on screen. */
function focusVisible(selector: string) {
  const el = [...document.querySelectorAll<HTMLElement>(selector)].find((e) => e.offsetParent !== null);
  el?.focus();
  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export function Reader({ data }: { data: ReaderData }) {
  const { book, section, sections } = data;
  const [notes, setNotes] = useState<ReaderNote[]>(data.notes);
  const [bookmarked, setBookmarked] = useState(sections.find((s) => s.id === section.id)?.bookmarked ?? false);
  const [read, setRead] = useState(sections.find((s) => s.id === section.id)?.read ?? false);
  const [draft, setDraft] = useState('');
  const [quote, setQuote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const articleRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const mine = notes.filter((n) => n.sectionId === section.id);
  const [highlightTexts, setHighlightTexts] = useState<string[]>([]);
  useEffect(() => {
    // Wait a frame so the article (and its code highlighting) has rendered.
    const id = requestAnimationFrame(() => setHighlightTexts(mine.flatMap((n) => (n.highlight ? [n.highlight] : []))));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, section.id]);
  usePaintHighlights(articleRef, highlightTexts);

  // Opening a section sets "continue reading"; reaching the end marks it read.
  useEffect(() => {
    void recordSectionAction(section.id, false).catch(() => {});
    const el = endRef.current;
    if (!el || read) return;
    let done = false;
    const io = new IntersectionObserver((entries) => {
      if (done || !entries.some((e) => e.isIntersecting)) return;
      done = true;
      io.disconnect();
      void recordSectionAction(section.id, true).then((r) => {
        setRead(true);
        if (r && r.awarded) celebrate(r, `Finished ${book.title}`);
      }).catch(() => {});
    }, { threshold: 1 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.id]);

  const saveNote = () => start(async () => {
    const r = await addNoteAction(section.id, draft, quote);
    if (!r.ok) { toast.error(r.error); return; }
    setNotes((n) => [r.note, ...n]);
    setDraft('');
    setQuote(null);
  });

  const remove = (id: number) => start(async () => {
    if (await deleteNoteAction(id)) setNotes((n) => n.filter((x) => x.id !== id));
  });

  const bookmark = () => start(async () => {
    const r = await toggleBookmarkAction(section.id);
    if (r == null) return;
    setBookmarked(r);
    toast(r ? 'Bookmarked' : 'Bookmark removed', { description: section.title });
  });

  const href = (p: number) => `/books/${book.slug}/${p}`;
  const toc = (
    <ol className="space-y-px">
      {sections.map((s) => (
        <li key={s.id}>
          <Link href={href(s.position)} aria-current={s.id === section.id ? 'page' : undefined}
            className={cn('flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px]', s.id === section.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground')}>
            <span className="w-4 shrink-0 font-mono text-[11px]">{(s.id === section.id ? read : s.read) ? <Check className="size-3.5 text-success" aria-label="Read" /> : s.position}</span>
            <span className="min-w-0 flex-1 truncate">{s.title}</span>
            {(s.id === section.id ? bookmarked : s.bookmarked) ? <Bookmark className="size-3 shrink-0 fill-current text-warning" aria-label="Bookmarked" /> : null}
          </Link>
        </li>
      ))}
    </ol>
  );

  const notesPanel = (
    <div className="space-y-3">
      <h2 className="eyebrow">notes · this section</h2>
      <div className="rounded-md border border-border bg-card">
        <AnimatePresence>
          {quote ? (
            <motion.blockquote initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="flex gap-2 border-b border-border px-3 py-2 text-[12.5px] text-muted-foreground">
              <Highlighter className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
              <span className="line-clamp-3 min-w-0 flex-1">{quote}</span>
              <button type="button" className="shrink-0 text-xs hover:text-foreground" onClick={() => setQuote(null)} aria-label="Remove highlight">✕</button>
            </motion.blockquote>
          ) : null}
        </AnimatePresence>
        <Textarea data-note-box="" value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={2000}
          placeholder={quote ? 'Why this matters (optional)' : 'Write a note, or select text to highlight'} aria-label="New note"
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveNote(); } }}
          className="resize-none border-0 bg-transparent text-[13px] shadow-none focus-visible:ring-0 dark:bg-transparent" />
        <div className="flex justify-end border-t border-border px-2 py-1.5">
          <Button size="sm" onClick={saveNote} disabled={pending || (!draft.trim() && !quote)}>{quote ? 'Save highlight' : 'Save note'}</Button>
        </div>
      </div>
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {mine.map((n) => (
            <motion.li key={n.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="group rounded-md border border-border px-3 py-2 text-[13px]">
              {n.highlight ? <p className="mb-1 border-l-2 border-warning/60 pl-2 text-[12.5px] text-muted-foreground">{n.highlight}</p> : null}
              {n.body ? <p className="whitespace-pre-wrap break-words">{n.body}</p> : null}
              <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-muted-foreground">
                <span suppressHydrationWarning>{timeAgo(new Date(n.createdAt))}</span>
                <button type="button" onClick={() => remove(n.id)} className="opacity-60 hover:text-destructive hover:opacity-100" aria-label="Delete note">
                  <Trash2 className="size-3" />
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
        {!mine.length ? <li className="text-[12.5px] text-muted-foreground">No notes here yet.</li> : null}
      </ul>
      {notes.length > mine.length ? <p className="font-mono text-[11px] text-muted-foreground">{notes.length - mine.length} more in other sections</p> : null}
    </div>
  );

  return (
    <div className="flex min-h-full">
      <PageCrumbs items={[{ label: 'Library', href: '/books' }, { label: book.title, href: href(sections[0].position) }, { label: section.title }]} />
      <NexaContext value={{ kind: 'book', title: section.title, subtitle: book.title, ref: { bookSectionId: section.id } }} />

      <aside className="sticky top-0 hidden h-[calc(100dvh-2.75rem)] w-64 shrink-0 overflow-y-auto border-r border-border px-3 py-6 scroll-thin lg:block" aria-label="Contents">
        <Link href="/books" className="block px-2 text-[13px] font-medium hover:underline">{book.title}</Link>
        <p className="px-2 text-[12px] text-muted-foreground">{book.author}</p>
        <div className="mt-2 flex items-center gap-2 px-2">
          <Meter value={data.percent} label={`${book.title} progress`} />
          <span className="font-mono text-[11px] text-muted-foreground">{data.percent}%</span>
        </div>
        <nav className="mt-5">{toc}</nav>
      </aside>

      <article className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-[44rem]">
          <details className="mb-4 rounded-md border border-border lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-[13px] [&::-webkit-details-marker]:hidden">
              <span className="truncate">{book.title} · {data.percent}%</span><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
            </summary>
            <div className="border-t border-border p-2">{toc}</div>
          </details>

          <div className="font-mono text-xs text-muted-foreground">{book.subject} · Section {section.position} of {sections.length}</div>
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{section.title}</h1>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="sm" onClick={bookmark} disabled={pending} aria-pressed={bookmarked}>
                <Bookmark className={cn(bookmarked && 'fill-current text-warning')} /> <span className="hidden sm:inline">{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
              </Button>
              <AskNexaButton variant="ghost" prompt={`Summarize "${section.title}" from ${book.title} in 5 bullet points, then give me one question to check I understood.`} label="Summarize" />
            </div>
          </div>

          <div ref={articleRef} className="mt-6">
            <SelectionAsk context="reading" onNote={(t) => { setQuote(t); setTimeout(() => focusVisible('[data-note-box]'), 50); }}>
              <Markdown codeActions>{section.content}</Markdown>
            </SelectionAsk>
          </div>

          <div ref={endRef} className="mt-10 flex items-center justify-between gap-3 border-t border-border pt-5">
            {data.prev != null ? <Button variant="ghost" asChild><Link href={href(data.prev)}><ArrowLeft /> Previous</Link></Button> : <span />}
            <span className={cn('flex items-center gap-1 font-mono text-[11px]', read ? 'text-success' : 'text-muted-foreground')}>{read ? <><Check className="size-3" /> read</> : 'reading'}</span>
            {data.next != null ? <Button variant="outline" asChild><Link href={href(data.next)}>Next <ArrowRight /></Link></Button> : <Button variant="outline" asChild><Link href="/books">Library</Link></Button>}
          </div>

          <div className="mt-10 xl:hidden">{notesPanel}</div>
        </div>
      </article>

      <aside className="sticky top-0 hidden h-[calc(100dvh-2.75rem)] w-72 shrink-0 overflow-y-auto border-l border-border px-4 py-6 scroll-thin xl:block xl:nexa-open:hidden" aria-label="Notes">
        {notesPanel}
      </aside>
    </div>
  );
}
