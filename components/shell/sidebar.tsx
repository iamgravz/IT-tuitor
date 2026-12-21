'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Brand } from '@/components/brand';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ADMIN_SECTION, NAV_SECTIONS, isActive, type NavSection } from '@/lib/nav';
import { cn } from '@/lib/utils';
import { useWorkspace } from './workspace';

function LiveNav(props: { sections: NavSection[]; onNavigate?: () => void }) {
  return <NavList {...props} pathname={usePathname()} />;
}

/**
 * The nav with the current page highlighted. Reading the pathname suspends on routes with dynamic
 * params during prerendering, so the fallback is the same list without the highlight.
 */
export function NavSectionList(props: { sections: NavSection[]; onNavigate?: () => void }) {
  return <Suspense fallback={<NavList {...props} pathname="" />}><LiveNav {...props} /></Suspense>;
}

function NavList({ sections, onNavigate, pathname }: { sections: NavSection[]; onNavigate?: () => void; pathname: string }) {
  const { collapsed } = useWorkspace();
  return (
    <div className="space-y-4">
      {sections.map((section, i) => (
        <div key={section.label ?? i}>
          {section.label ? (
            <div className="eyebrow mb-1 px-2.5 collapsed:sr-only">{section.label}</div>
          ) : null}
          <ul className="space-y-px">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href);
              const link = (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors collapsed:justify-center collapsed:px-0',
                    active
                      ? 'bg-sidebar-accent text-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground',
                  )}
                >
                  <item.icon className={cn('size-4 shrink-0', active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground')} aria-hidden="true" />
                  <span className="truncate collapsed:sr-only">{item.label}</span>
                </Link>
              );
              return (
                <li key={item.href}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : link}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * Desktop sidebar: 240px, collapsible to icons (Ctrl+B). The admin section and the user block are
 * server-rendered slots, so the browser never decides who is an admin.
 */
/** The admin section; the server decides whether to render it (components/shell/admin-nav.tsx). */
export function AdminNavList() {
  return <NavSectionList sections={[ADMIN_SECTION]} />;
}

export function Sidebar({ adminNav, workspace, userBlock }: { adminNav: ReactNode; workspace: ReactNode; userBlock: ReactNode }) {
  const { collapsed, setCollapsed } = useWorkspace();
  return (
    <aside
      className="hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out lg:flex collapsed:w-14"
      aria-label="Sidebar"
    >
      <div className="flex h-11 items-center justify-between gap-2 px-3 collapsed:justify-center collapsed:px-0">
        <Brand className="collapsed:hidden" />
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          aria-label={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
          title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>
      <div className="px-2 pb-2 collapsed:px-1.5">{workspace}</div>
      <nav className="scroll-thin flex-1 overflow-y-auto px-2 py-2 collapsed:px-1.5" aria-label="Main navigation">
        <NavSectionList sections={NAV_SECTIONS} />
        {adminNav}
      </nav>
      <div className="border-t border-sidebar-border p-2 collapsed:p-1.5">{userBlock}</div>
    </aside>
  );
}
