'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, Suspense, type ReactNode } from 'react';
import { Bot, Search } from 'lucide-react';
import { NexaMark } from '@/components/brand';
import { Kbd } from '@/components/ui/kbd';
import { SEGMENT_LABELS, titleFromSlug } from '@/lib/nav';
import { cn } from '@/lib/utils';
import { useWorkspace, type Crumb } from './workspace';

function defaultCrumbs(pathname: string): Crumb[] {
  const parts = pathname.split('/').filter(Boolean);
  return parts.map((p, i) => ({
    label: i === 0 ? (SEGMENT_LABELS[p] ?? titleFromSlug(p)) : titleFromSlug(p),
    href: i < parts.length - 1 ? `/${parts.slice(0, i + 1).join('/')}` : undefined,
  }));
}

export function Topbar({ notifications, avatar }: { notifications: ReactNode; avatar: ReactNode }) {
  const { setPaletteOpen, panelOpen, setPanelOpen } = useWorkspace();

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:px-4">
      <Link href="/dashboard" className="rounded-md lg:hidden" aria-label="NEXA home"><NexaMark /></Link>

      <Suspense fallback={<div className="min-w-0 flex-1" />}><Breadcrumbs /></Suspense>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="flex h-8 items-center gap-2 rounded-md border border-border bg-card px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground sm:w-56 md:w-64"
      >
        <Search className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only flex-1 truncate text-left sm:not-sr-only sm:block">Search or run a command…</span>
        <Kbd className="hidden sm:inline-flex">Ctrl K</Kbd>
      </button>

      <div className="flex items-center gap-1 sm:gap-2">
        {notifications}
        <button
          type="button"
          onClick={() => setPanelOpen(!panelOpen)}
          aria-pressed={panelOpen}
          aria-label={panelOpen ? 'Close NEXA panel (Ctrl+J)' : 'Open NEXA panel (Ctrl+J)'}
          title="NEXA (Ctrl+J)"
          className={cn(
            'hidden h-8 items-center gap-1.5 rounded-md px-2 text-[13px] sm:flex',
            panelOpen ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          <Bot className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">NEXA</span>
        </button>
        {avatar}
      </div>
    </header>
  );
}

function Breadcrumbs() {
  const pathname = usePathname();
  const { crumbs } = useWorkspace();
  const items = crumbs ?? defaultCrumbs(pathname);
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <li className="hidden shrink-0 text-muted-foreground sm:block">
            <Link href="/dashboard" className="hover:text-foreground">NEXA</Link>
          </li>
          {items.map((c, i) => {
            const last = i === items.length - 1;
            return (
              <Fragment key={`${c.label}-${i}`}>
                <li aria-hidden="true" className={cn('text-muted-foreground/50', i === 0 ? 'hidden sm:block' : 'hidden md:block')}>/</li>
                <li className={cn('min-w-0', !last && 'hidden md:block', last ? 'truncate font-medium text-foreground' : 'shrink-0 text-muted-foreground')}>
                  {c.href && !last ? <Link href={c.href} className="hover:text-foreground">{c.label}</Link> : <span aria-current={last ? 'page' : undefined}>{c.label}</span>}
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>
  );
}
