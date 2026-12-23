'use client';

import { useEffect, useState } from 'react';
import { Award, Bell, Zap } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { timeAgo } from '@/lib/format';

export type Notice = { id: string; kind: 'xp' | 'badge'; text: string; at: string };

const SEEN_KEY = 'nexa:notices-seen';

export function NotificationsClient({ notices }: { notices: Notice[] }) {
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setSeen(localStorage.getItem(SEEN_KEY) ?? ''); } catch { setSeen(''); }
  }, []);
  const unread = seen === null ? 0 : notices.filter((n) => n.at > seen).length;

  function markSeen(open: boolean) {
    if (!open || !notices[0]) return;
    try { localStorage.setItem(SEEN_KEY, notices[0].at); } catch { /* not remembered */ }
    setSeen(notices[0].at);
  }

  return (
    <Popover onOpenChange={markSeen}>
      <PopoverTrigger
        className="relative flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
      >
        <Bell className="size-4" />
        {unread ? <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" aria-hidden="true" /> : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b border-border px-3 py-2 text-[13px] font-medium">Activity</div>
        {notices.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing yet. Finish a lesson and it shows up here.</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto py-1">
            {notices.map((n) => (
              <li key={n.id} className="flex items-start gap-2.5 px-3 py-2 text-[13px]">
                {n.kind === 'badge' ? <Award className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" /> : <Zap className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />}
                <span className="min-w-0 flex-1">{n.text}</span>
                <time className="shrink-0 font-mono text-[11px] text-muted-foreground" dateTime={n.at} suppressHydrationWarning>{timeAgo(n.at)}</time>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
