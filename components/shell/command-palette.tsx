'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BookOpen, Bot, ClipboardCheck, Code2, CornerDownLeft, FileText, GitBranch, GraduationCap, Layers, Play,
  SquareTerminal,
} from 'lucide-react';
import {
  Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut,
} from '@/components/ui/command';
import { ALL_NAV } from '@/lib/nav';
import type { SearchIndex } from '@/app/api/search/route';
import { useWorkspace } from './workspace';

/** Ctrl+K: search lessons, modules, quizzes and exams, or run a command. */
export function CommandPalette() {
  const router = useRouter();
  const { paletteOpen, setPaletteOpen, askNexa } = useWorkspace();
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [query, setQuery] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!paletteOpen || index) return;
    let cancelled = false;
    fetch('/api/search')
      .then((r) => (r.ok ? (r.json() as Promise<SearchIndex>) : Promise.reject(new Error(String(r.status)))))
      .then((data) => { if (!cancelled) setIndex(data); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [paletteOpen, index]);

  function run(action: () => void) {
    setPaletteOpen(false);
    setQuery('');
    action();
  }
  const go = (href: string) => run(() => router.push(href));

  return (
    <CommandDialog
      open={paletteOpen}
      onOpenChange={(o) => { setPaletteOpen(o); if (!o) setQuery(''); }}
      title="Command palette"
      description="Search lessons, quizzes and exams, or run a command."
      className="top-[12vh] translate-y-0 sm:max-w-xl"
    >
      <Command>
      <CommandInput placeholder="Search or run a command…" value={query} onValueChange={setQuery} />
      <CommandList className="scroll-thin max-h-[min(60vh,26rem)]">
        <CommandEmpty>No match. Press Enter on “Ask NEXA” to ask instead.</CommandEmpty>

        {query.trim() ? (
          <CommandGroup heading="NEXA" forceMount>
            <CommandItem value={`ask-nexa ${query}`} forceMount onSelect={() => run(() => askNexa(query.trim()))}>
              <Bot /> <span className="truncate">Ask NEXA: “{query.trim()}”</span>
              <CommandShortcut><CornerDownLeft className="size-3" /></CommandShortcut>
            </CommandItem>
          </CommandGroup>
        ) : null}

        <CommandGroup heading="Commands">
          {index?.continueHref ? (
            <CommandItem value="continue learning resume" onSelect={() => go(index.continueHref!)}><Play /> Continue learning</CommandItem>
          ) : null}
          <CommandItem value="ask nexa tutor ai" onSelect={() => run(() => askNexa(''))}><Bot /> Ask NEXA <CommandShortcut>Ctrl J</CommandShortcut></CommandItem>
          <CommandItem value="open ide editor code" onSelect={() => go('/ide')}><SquareTerminal /> Open IDE</CommandItem>
          <CommandItem value="open git practice lab" onSelect={() => go('/git')}><GitBranch /> Open Git practice</CommandItem>
          <CommandItem value="daily challenge practice" onSelect={() => go('/practice')}><Code2 /> Open challenges</CommandItem>
        </CommandGroup>

        <CommandGroup heading="Go to">
          {ALL_NAV.map((item) => (
            <CommandItem key={item.href} value={`go ${item.label} ${item.href}`} onSelect={() => go(item.href)}>
              <item.icon /> {item.label}
            </CommandItem>
          ))}
        </CommandGroup>

        {index ? (
          <>
            <CommandSeparator />
            <CommandGroup heading="Lessons">
              {index.lessons.map((l) => (
                <CommandItem key={l.href} value={`lesson ${l.title} ${l.subject}`} onSelect={() => go(l.href)}>
                  <FileText /> <span className="truncate">{l.title}</span>
                  <span className="ml-auto truncate pl-2 text-xs text-muted-foreground">{l.subject}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Subjects">
              {index.subjects.map((s) => (
                <CommandItem key={s.href} value={`subject module ${s.title}`} onSelect={() => go(s.href)}><Layers /> {s.title}</CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Quizzes">
              {index.quizzes.map((q) => (
                <CommandItem key={q.href} value={`start quiz ${q.title}`} onSelect={() => go(q.href)}><ClipboardCheck /> Start {q.title}</CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Exams">
              {index.exams.map((e) => (
                <CommandItem key={e.href} value={`start exam ${e.title}`} onSelect={() => go(e.href)}><GraduationCap /> {e.title}</CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Challenges">
              {index.challenges.map((c) => (
                <CommandItem key={c.href} value={`challenge ${c.title}`} onSelect={() => go(c.href)}><Code2 /> {c.title}</CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Library">
              {index.books.map((b) => (
                <CommandItem key={b.href} value={`book ${b.title}`} onSelect={() => go(b.href)}><BookOpen /> {b.title}</CommandItem>
              ))}
            </CommandGroup>
          </>
        ) : (
          <p className="px-3 py-2 text-xs text-muted-foreground" role="status">
            {failed ? 'Could not load lessons. Commands still work.' : 'Loading lessons…'}
          </p>
        )}
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
