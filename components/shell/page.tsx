import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Standard page padding. `wide` for tables and grids, `full` for workspaces that manage their own layout. */
export function Page({ children, width = 'default', className }: { children: ReactNode; width?: 'narrow' | 'default' | 'wide' | 'full'; className?: string }) {
  if (width === 'full') return <div className={cn('h-full', className)}>{children}</div>;
  return (
    <div
      className={cn(
        'mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8',
        width === 'narrow' && 'max-w-3xl',
        width === 'default' && 'max-w-5xl',
        width === 'wide' && 'max-w-7xl',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <div className="eyebrow mb-1.5">{eyebrow}</div> : null}
        <h1 className="text-xl font-semibold tracking-tight sm:text-[22px]">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** A quiet bordered surface: the one card style used everywhere. */
export function Panel({ children, className, title, action, as: Tag = 'section' }: {
  children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; as?: 'section' | 'div';
}) {
  return (
    <Tag className={cn('rounded-lg border border-border bg-card', className)}>
      {title ? (
        <div className="flex min-h-10 items-center justify-between gap-2 border-b border-border px-4 py-2">
          <h2 className="text-[13px] font-medium">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}

/** A section title above a list. */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="eyebrow">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
      {icon ? <div className="mb-3 text-muted-foreground">{icon}</div> : null}
      <p className="text-sm font-medium">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
