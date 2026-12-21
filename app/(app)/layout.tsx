import { Suspense } from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { AdminNav } from '@/components/shell/admin-nav';
import { Notifications } from '@/components/shell/notifications';
import { UserMenu } from '@/components/shell/user-menu';
import { WorkspaceSwitcher } from '@/components/shell/workspace-switcher';
import { Skeleton } from '@/components/ui/skeleton';

// The shell is static, so it paints instantly; the student's own data streams into each slot.
export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <AppShell
      adminNav={<Suspense fallback={null}><AdminNav /></Suspense>}
      workspace={<Suspense fallback={<Skeleton className="h-9 w-full" />}><WorkspaceSwitcher /></Suspense>}
      userBlock={<Suspense fallback={<Skeleton className="h-10 w-full" />}><UserMenu variant="sidebar" /></Suspense>}
      notifications={<Suspense fallback={<span className="size-8" />}><Notifications /></Suspense>}
      avatar={<Suspense fallback={<Skeleton className="size-7 lg:hidden" />}><UserMenu variant="avatar" /></Suspense>}
    >
      {children}
    </AppShell>
  );
}
