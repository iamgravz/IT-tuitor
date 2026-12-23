'use client';

import { useCallback, useEffect, useState } from 'react';
import { History, MessageSquarePlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { NexaChat } from './nexa-chat';

type Convo = { id: number; title: string; updatedAt: string };

function ConversationList({ items, active, onPick, onNew, onDelete }: {
  items: Convo[]; active: number | null; onPick: (id: number) => void; onNew: () => void; onDelete: (id: number) => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="p-2">
        <button type="button" onClick={onNew} className="flex h-8 w-full items-center gap-2 rounded-md border border-border px-2.5 text-[13px] hover:bg-accent">
          <MessageSquarePlus className="size-4 text-muted-foreground" /> New chat
        </button>
      </div>
      <div className="eyebrow px-3 pb-1 pt-2">History</div>
      {items.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">No conversations yet.</p>
      ) : (
        <ul className="scroll-thin flex-1 space-y-px overflow-y-auto px-2 pb-2">
          {items.map((c) => (
            <li key={c.id} className="group relative">
              <button type="button" onClick={() => onPick(c.id)} aria-current={c.id === active ? 'true' : undefined}
                className={cn('flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 pr-8 text-left text-[13px]', c.id === active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground')}>
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span className="shrink-0 font-mono text-[10px]" suppressHydrationWarning>{timeAgo(c.updatedAt)}</span>
              </button>
              <button type="button" onClick={() => onDelete(c.id)} aria-label={`Delete "${c.title}"`}
                className="absolute right-1 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-background hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100">
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** NEXA full screen: history on the left (a sheet on phones), the conversation in the middle. */
export function TutorWorkspace() {
  const [items, setItems] = useState<Convo[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [chatKey, setChatKey] = useState(0);
  const [sheet, setSheet] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/nexa/conversations');
    if (r.ok) setItems(((await r.json()) as { conversations: Convo[] }).conversations);
  }, []);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/nexa/conversations')
      .then((r) => (r.ok ? (r.json() as Promise<{ conversations: Convo[] }>) : null))
      .then((d) => { if (d && !cancelled) setItems(d.conversations); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  function pick(id: number) { setActive(id); setChatKey((k) => k + 1); setSheet(false); }
  function fresh() { setActive(null); setChatKey((k) => k + 1); setSheet(false); }
  async function remove(id: number) {
    const r = await fetch(`/api/nexa/conversations/${id}`, { method: 'DELETE' });
    if (!r.ok) { toast.error('Could not delete that conversation.'); return; }
    setItems((all) => all.filter((c) => c.id !== id));
    if (active === id) fresh();
  }
  const onConversation = useCallback((id: number) => {
    setActive((cur) => {
      if (cur !== id) void load();
      return id;
    });
  }, [load]);

  const list = <ConversationList items={items} active={active} onPick={pick} onNew={fresh} onDelete={remove} />;

  return (
    <div className="flex h-full min-h-0">
      <aside className="hidden w-60 shrink-0 border-r border-border bg-sidebar md:block" aria-label="Conversations">{list}</aside>
      <section className="flex min-w-0 flex-1 flex-col" aria-label="NEXA conversation">
        <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 md:hidden">
          <Sheet open={sheet} onOpenChange={setSheet}>
            <SheetTrigger className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground">
              <History className="size-4" /> History
            </SheetTrigger>
            <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0">
              <SheetHeader className="border-b border-border p-3"><SheetTitle className="text-sm">Conversations</SheetTitle><SheetDescription className="sr-only">Your past NEXA conversations</SheetDescription></SheetHeader>
              {list}
            </SheetContent>
          </Sheet>
          <button type="button" onClick={fresh} className="ml-auto flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground">
            <MessageSquarePlus className="size-4" /> New
          </button>
        </div>
        <NexaChat key={chatKey} variant="page" conversationId={active} onConversation={onConversation} />
      </section>
    </div>
  );
}
