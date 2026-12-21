'use client';

import Link from 'next/link';
import { Check, ChevronsUpDown, Layers } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function WorkspaceSwitcherClient({ subjects, current }: { subjects: { slug: string; title: string }[]; current: string | null }) {
  const active = subjects.find((s) => s.slug === current);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-9 w-full items-center gap-2 rounded-md border border-sidebar-border bg-background/40 px-2 text-left text-[13px] hover:bg-sidebar-accent collapsed:justify-center collapsed:border-transparent collapsed:px-0"
      >
        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded bg-secondary font-mono text-[10px] text-foreground">
          {active ? active.title.slice(0, 2).toUpperCase() : <Layers className="size-3" />}
        </span>
        <span className="min-w-0 flex-1 collapsed:sr-only">
          <span className="sr-only">Workspace: </span>
          <span className="block truncate font-medium">{active?.title ?? 'All subjects'}</span>
        </span>
        <ChevronsUpDown className="size-3.5 text-muted-foreground collapsed:hidden" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-96 w-64">
        <DropdownMenuLabel className="eyebrow">Workspaces</DropdownMenuLabel>
        {subjects.map((s) => (
          <DropdownMenuItem key={s.slug} asChild>
            <Link href={`/subjects/${s.slug}`}>
              <span className="flex-1 truncate">{s.title}</span>
              {s.slug === current ? <Check className="text-primary" /> : null}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/learn">View roadmap</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
