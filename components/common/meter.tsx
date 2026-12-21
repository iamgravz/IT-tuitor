import { cn } from '@/lib/utils';

/** A thin progress line. Quiet by default; `tone` only for success/warning states. */
export function Meter({ value, label, className, tone = 'default' }: { value: number; label: string; className?: string; tone?: 'default' | 'success' | 'warning' }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}
      className={cn('h-1 w-full overflow-hidden rounded-full bg-secondary', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out', tone === 'warning' ? 'bg-warning' : tone === 'success' ? 'bg-success' : 'bg-primary')}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/** Developer-style text bar: Git ████████░░ 80% */
export function TextMeter({ label, value, href }: { label: string; value: number; href?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const filled = Math.round(v / 10);
  const inner = (
    <>
      <span className="w-36 shrink-0 truncate text-foreground sm:w-44">{label}</span>
      <span aria-hidden="true" className="tracking-[-0.05em]">
        <span className="text-primary">{'█'.repeat(filled)}</span><span className="text-secondary">{'█'.repeat(10 - filled)}</span>
      </span>
      <span className="w-10 text-right tabular-nums">{v}%</span>
    </>
  );
  const cls = 'flex items-center gap-3 font-mono text-[12.5px] text-muted-foreground';
  return href ? <a href={href} className={cn(cls, 'rounded hover:text-foreground')} aria-label={`${label}: ${v}%`}>{inner}</a>
    : <div className={cls} role="img" aria-label={`${label}: ${v}%`}>{inner}</div>;
}
