'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bot, Highlighter } from 'lucide-react';
import { useWorkspace } from '@/components/shell/workspace';

/**
 * Wraps an article: selecting text shows a small "Ask NEXA" button next to it,
 * and "Highlight" when the page keeps notes (`onNote`).
 */
export function SelectionAsk({ children, onNote, context = 'lesson' }: { children: ReactNode; onNote?: (text: string) => void; context?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { askNexa } = useWorkspace();
  const [pos, setPos] = useState<{ top: number; left: number; text: string } | null>(null);

  const withNote = Boolean(onNote);

  useEffect(() => {
    function update() {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? '';
      if (!sel || !text || text.length < 3 || !ref.current || !sel.anchorNode || !ref.current.contains(sel.anchorNode)) { setPos(null); return; }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      const w = withNote ? 250 : 140;
      setPos({ top: rect.top - 36, left: Math.min(window.innerWidth - w, Math.max(8, rect.left + rect.width / 2 - w / 2)), text: text.slice(0, 1500) });
    }
    const hide = () => setPos(null);
    document.addEventListener('selectionchange', update);
    window.addEventListener('scroll', hide, true);
    return () => { document.removeEventListener('selectionchange', update); window.removeEventListener('scroll', hide, true); };
  }, [withNote]);

  return (
    <div ref={ref}>
      {children}
      {pos ? (
        <div
          role="toolbar" aria-label="Selection actions"
          className="fixed z-40 flex h-7 items-center overflow-hidden rounded-md border border-border bg-popover text-xs shadow-lg shadow-black/40 motion-safe:animate-in motion-safe:fade-in-0"
          style={{ top: Math.max(52, pos.top), left: pos.left }}
        >
          <button
            type="button" onMouseDown={(e) => e.preventDefault()}
            onClick={() => { askNexa(`Explain this part of the ${context}:\n\n> ${pos.text.replace(/\n+/g, '\n> ')}`); setPos(null); }}
            className="flex h-full items-center gap-1.5 px-2.5 hover:bg-accent"
          >
            <Bot className="size-3.5" /> Ask NEXA about this
          </button>
          {onNote ? (
            <button
              type="button" onMouseDown={(e) => e.preventDefault()}
              onClick={() => { onNote(pos.text); setPos(null); window.getSelection()?.removeAllRanges(); }}
              className="flex h-full items-center gap-1.5 border-l border-border px-2.5 hover:bg-accent"
            >
              <Highlighter className="size-3.5" /> Highlight
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
