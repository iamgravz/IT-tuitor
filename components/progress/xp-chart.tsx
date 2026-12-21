'use client';

import { useState } from 'react';
import type { XpDay } from '@/services/progress';

const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });

/** XP per day: one series, so no legend. Hover (or focus) a day for its value; a table backs it for screen readers. */
export function XpChart({ days }: { days: XpDay[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(10, ...days.map((d) => d.xp));
  const total = days.reduce((s, d) => s + d.xp, 0);
  const active = days.filter((d) => d.xp > 0).length;
  const h = hover != null ? days[hover] : null;

  return (
    <figure>
      <figcaption className="mb-3 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium">XP per day · last {days.length} days</span>
        <span className="font-mono text-[11.5px] text-muted-foreground">{total} XP · {active} active day{active === 1 ? '' : 's'}</span>
      </figcaption>
      <div className="relative" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 flex justify-between font-mono text-[10px] text-muted-foreground">
          <span>{max}</span>
        </div>
        <div className="flex h-36 items-end gap-[2px] border-b border-border pt-4" onMouseLeave={() => setHover(null)}>
          {days.map((d, i) => (
            <div key={d.date} className="group relative flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)}>
              <div
                className={`w-full rounded-t-[4px] transition-colors ${d.xp ? (hover === i ? 'bg-primary' : 'bg-primary/75') : ''}`}
                style={{ height: d.xp ? `${Math.max(3, (d.xp / max) * 100)}%` : 0 }}
              />
            </div>
          ))}
        </div>
        {h ? (
          <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2 py-1 font-mono text-[11px] shadow-lg"
            style={{ left: `${((hover! + 0.5) / days.length) * 100}%` }}>
            <span className="text-muted-foreground">{fmt(h.date)}</span> <span className="text-foreground">{h.xp} XP</span>
          </div>
        ) : null}
        <div className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
          <span>{fmt(days[0].date)}</span><span>{fmt(days[Math.floor(days.length / 2)].date)}</span><span>today</span>
        </div>
      </div>
      <table className="sr-only">
        <caption>XP earned per day</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">XP</th></tr></thead>
        <tbody>{days.map((d) => <tr key={d.date}><td>{fmt(d.date)}</td><td>{d.xp}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
