'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/questions', label: 'Questions' },
  { href: '/admin/nexa', label: 'NEXA lines' },
  { href: '/admin/settings', label: 'Settings' },
];

function Tabs({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Admin sections" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-border scroll-thin">
      {TABS.map((t) => {
        const active = t.href === '/admin' ? pathname === '/admin' : pathname.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? 'page' : undefined}
            className={cn('-mb-px shrink-0 border-b-2 px-3 py-2 text-[13px]', active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Live() {
  return <Tabs pathname={usePathname()} />;
}

export function AdminTabs() {
  return <Suspense fallback={<Tabs pathname="" />}><Live /></Suspense>;
}
