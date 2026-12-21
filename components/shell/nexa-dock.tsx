'use client';

import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { NexaChat } from '@/components/nexa/nexa-chat';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { useWorkspace } from './workspace';

function PanelHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3">
      <span className="text-[13px] font-medium">NEXA</span>
      <button type="button" onClick={onClose} className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Close NEXA panel">
        <X className="size-4" />
      </button>
    </div>
  );
}

/**
 * NEXA beside the work: docked on the right from 1280px up, a sheet below that (full screen on phones).
 * The tutor page has NEXA as its main content, so the dock stays out of the way there.
 */
export function NexaDock() {
  const { panelOpen, setPanelOpen } = useWorkspace();
  const desktop = useMediaQuery('(min-width: 1280px)');
  const pathname = usePathname();
  if (pathname.startsWith('/tutor')) return null;

  if (desktop) {
    return (
      <aside
        className="hidden w-[22rem] shrink-0 flex-col border-l border-border bg-sidebar nexa-open:flex 2xl:w-[26rem]"
        aria-label="NEXA assistant"
      >
        <PanelHeader onClose={() => setPanelOpen(false)} />
        {panelOpen ? <NexaChat variant="panel" /> : null}
      </aside>
    );
  }

  return (
    <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
      <SheetContent side="right" showCloseButton={false} className="w-full gap-0 bg-sidebar p-0 sm:max-w-md">
        <SheetTitle className="sr-only">NEXA assistant</SheetTitle>
        <SheetDescription className="sr-only">Ask NEXA about what you are working on.</SheetDescription>
        <PanelHeader onClose={() => setPanelOpen(false)} />
        {panelOpen ? <NexaChat variant="panel" /> : null}
      </SheetContent>
    </Sheet>
  );
}
