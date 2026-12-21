import Link from 'next/link';
import { cn } from '@/lib/utils';

/** The NEXA mark: a prompt chevron and a cursor block. Monochrome with one green accent. */
export function NexaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-6', className)}>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="oklch(0.23 0.004 250)" stroke="oklch(1 0 0 / 14%)" />
      <path d="m7 8.5 3.5 3.5L7 15.5" fill="none" stroke="oklch(0.93 0.004 250)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="12.5" y="14" width="5" height="1.8" rx="0.9" fill="oklch(0.83 0.1 158)" />
    </svg>
  );
}

export function Brand({ href = '/dashboard', className, compact }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={cn('flex items-center gap-2 rounded-md text-sm font-semibold tracking-tight', className)} aria-label="NEXA home">
      <NexaMark />
      {compact ? null : <span>NEXA</span>}
    </Link>
  );
}
