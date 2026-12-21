'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { MOBILE_NAV, isActive } from '@/lib/nav';
import { cn } from '@/lib/utils';
import { CommandPalette } from './command-palette';
import { NexaDock } from './nexa-dock';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { WorkspaceProvider } from './workspace';

type Slots = {
  children: ReactNode;
  adminNav: ReactNode;
  workspace: ReactNode;
  userBlock: ReactNode;
  notifications: ReactNode;
  avatar: ReactNode;
};

/**
 * | Sidebar | Main workspace | NEXA |
 * Desktop: collapsible sidebar, compact top bar, NEXA docked on the right (Ctrl+J).
 * Phones and tablets: compact top bar and a bottom nav; NEXA opens full screen.
 * Server-rendered slots (admin links, user, stats) stream in behind Suspense.
 */
export function AppShell(s: Slots) {
  return (
    <WorkspaceProvider>
      <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={300}>
        <div className="flex h-dvh overflow-hidden" data-app-shell="">
          <Sidebar adminNav={s.adminNav} workspace={s.workspace} userBlock={s.userBlock} />
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar notifications={s.notifications} avatar={s.avatar} />
            <div className="flex min-h-0 flex-1">
              <main id="main" className="scroll-thin min-w-0 flex-1 overflow-y-auto pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
                {s.children}
              </main>
              <Suspense fallback={null}><NexaDock /></Suspense>
            </div>
          </div>
        </div>
        <Suspense fallback={<BottomNav pathname="" />}><LiveBottomNav /></Suspense>
        <CommandPalette />
      </TooltipProvider>
      </MotionConfig>
    </WorkspaceProvider>
  );
}

function LiveBottomNav() {
  return <BottomNav pathname={usePathname()} />;
}

function BottomNav({ pathname }: { pathname: string }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Quick navigation"
    >
      <ul className="mx-auto grid h-14 max-w-lg grid-cols-5">
        {MOBILE_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn('flex h-full flex-col items-center justify-center gap-1 text-[11px]', active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
              >
                <item.icon className="size-[18px]" aria-hidden="true" />
                {item.label}
                <span className={cn('h-0.5 w-4 rounded-full', active ? 'bg-primary' : 'bg-transparent')} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
