'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Braces, Crosshair, Lock, Paperclip, Square, X } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace, type NexaContextInfo } from '@/components/shell/workspace';
import { cn } from '@/lib/utils';
import { Markdown } from './markdown';

type Msg = { id: string; role: 'user' | 'assistant'; content: string; streaming?: boolean };
type Mode = 'claude' | 'offline' | 'locked' | null;

const KIND_LABEL: Record<NexaContextInfo['kind'], string> = {
  general: 'General', lesson: 'Lesson', book: 'Library', ide: 'IDE', challenge: 'Challenge', quiz: 'Quiz', exam: 'Exam', git: 'Git',
};

function suggestions(ctx: NexaContextInfo): string[] {
  switch (ctx.kind) {
    case 'lesson': case 'book': return ['Explain this section more simply', 'Give me a real-world example', 'Quiz me on this lesson'];
    case 'ide': case 'challenge': return ['Why is my code failing?', 'Explain what this code does', 'How can I make this cleaner?'];
    case 'git': return ['What does git add actually do?', 'Branch vs. commit?', 'How do I fix a merge conflict?'];
    case 'quiz': return ['Give me a hint', 'Explain the concept behind this question'];
    default: return ['Explain SQL JOINs with an example', 'Why do I need a staging area in Git?', 'What is the difference between TCP and UDP?'];
  }
}

const FOLLOW_UPS = [
  { label: 'Explain simpler', prompt: 'Explain that more simply, like I am new to this.' },
  { label: 'Give example', prompt: 'Give me another concrete example.' },
  { label: 'Quiz me', prompt: 'Quiz me with one short question on this, and wait for my answer.' },
];

/** The payload the server accepts: only the fields its schema knows. */
function contextPayload(ctx: NexaContextInfo) {
  return {
    kind: ctx.kind, title: ctx.title, subtitle: ctx.subtitle, restriction: ctx.restriction, ref: ctx.ref,
    code: ctx.code, selection: ctx.selection,
  };
}

export function NexaChat({ variant, conversationId: initialId, onConversation }: {
  variant: 'panel' | 'page';
  conversationId?: number | null;
  onConversation?: (id: number) => void;
}) {
  const { nexa, pending, clearPending } = useWorkspace();
  const [messages, setMessages] = useState<Msg[]>([]);
  const messagesRef = useRef<Msg[]>([]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  const [conversationId, setConversationId] = useState<number | null>(initialId ?? null);
  const [mode, setMode] = useState<Mode>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [useContext, setUseContext] = useState(true);
  const [attachment, setAttachment] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const currentIdRef = useRef<number | null>(initialId ?? null);
  useEffect(() => { currentIdRef.current = conversationId; }, [conversationId]);

  const locked = nexa.restriction === 'locked' || mode === 'locked';
  const hasContext = nexa.kind !== 'general';

  useEffect(() => {
    let cancelled = false;
    fetch('/api/nexa').then((r) => (r.ok ? r.json() : null)).then((d: { mode: Mode } | null) => { if (!cancelled && d) setMode(d.mode); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Load an existing conversation (tutor page history).
  useEffect(() => {
    // Skip when the id is the one this chat just created (it already shows those messages).
    if (!initialId || (initialId === currentIdRef.current && messagesRef.current.length)) return;
    let cancelled = false;
    fetch(`/api/nexa/conversations/${initialId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { messages: { id: number; role: 'user' | 'assistant'; content: string }[] }) => {
        if (cancelled) return;
        setConversationId(initialId);
        setMessages(d.messages.map((m) => ({ id: String(m.id), role: m.role, content: m.content })));
      })
      .catch(() => { if (!cancelled) toast.error('Could not load that conversation.'); });
    return () => { cancelled = true; };
  }, [initialId]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight });
  }, [messages]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    if (locked) { toast('NEXA is paused during exams. 🍀'); return; }
    const full = attachment ? `${text}\n\n\`\`\`\n${attachment}\n\`\`\`` : text;
    const userMsg: Msg = { id: `u${Date.now()}`, role: 'user', content: full };
    const botMsg: Msg = { id: `a${Date.now()}`, role: 'assistant', content: '', streaming: true };
    setMessages((m) => [...m, userMsg, botMsg]);
    setInput('');
    setAttachment(null);
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch('/api/nexa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: conversationId ?? undefined,
          message: full,
          context: useContext ? contextPayload(nexa) : { kind: 'general', title: 'General' },
        }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error ?? 'NEXA could not answer right now.');
      }
      const id = Number(res.headers.get('X-Conversation-Id'));
      if (id) { currentIdRef.current = id; setConversationId(id); onConversation?.(id); }
      const m = res.headers.get('X-Nexa-Mode') as Mode;
      if (m) setMode(m);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((all) => all.map((x) => (x.id === botMsg.id ? { ...x, content: x.content + chunk } : x)));
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setMessages((all) => all.map((x) => (x.id === botMsg.id && !x.content
          ? { ...x, content: `_${(e as Error).message || 'Something went wrong. The server is having a small existential crisis. ☕'}_` }
          : x)));
      }
    } finally {
      setMessages((all) => all.map((x) => (x.id === botMsg.id ? { ...x, streaming: false } : x)));
      setBusy(false);
      abortRef.current = null;
    }
  }, [attachment, busy, conversationId, locked, nexa, onConversation, useContext]);

  // Questions sent from elsewhere: command palette, "Ask NEXA" buttons, code actions.
  useEffect(() => {
    if (!pending) return;
    clearPending(pending.id);
    if (pending.text) void send(pending.text);
    else inputRef.current?.focus();
  }, [pending, clearPending, send]);

  function onSubmit(e: FormEvent) { e.preventDefault(); void send(input); }
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input); }
  }

  const selection = nexa.code?.selection || nexa.selection;
  const last = messages[messages.length - 1];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Context strip: what NEXA can see. */}
      <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs">
        <span className="text-muted-foreground">Context</span>
        {hasContext && useContext ? (
          <span className="flex min-w-0 items-center gap-1.5 rounded border border-border bg-card px-1.5 py-0.5">
            <span className="font-mono text-[10px] uppercase text-muted-foreground">{KIND_LABEL[nexa.kind]}</span>
            <span className="truncate">{nexa.title}</span>
            {nexa.subtitle ? <span className="hidden truncate text-muted-foreground sm:inline">· {nexa.subtitle}</span> : null}
          </span>
        ) : (
          <span className="text-muted-foreground/80">{hasContext ? 'Off' : 'None'}</span>
        )}
        <span className="ml-auto shrink-0 font-mono text-[10px] text-muted-foreground" title={mode === 'offline' ? 'No AI model connected: answers come from the lesson library.' : undefined}>
          {mode === 'claude' ? '● AI' : mode === 'offline' ? '○ Offline tutor' : mode === 'locked' ? 'Paused' : ''}
        </span>
      </div>

      <div ref={listRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        {locked ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <Lock className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">NEXA is paused during exams</p>
            <p className="max-w-xs text-xs text-muted-foreground">So the result stays your own work. Ask me anything once you submit. 🍀</p>
          </div>
        ) : messages.length === 0 ? (
          <div className={cn('flex flex-col justify-end gap-4 p-4', variant === 'page' ? 'min-h-full sm:justify-center' : 'min-h-full')}>
            <div>
              <p className="text-sm font-medium">{hasContext ? `Ask about ${nexa.title}` : 'Ask NEXA anything about IT'}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasContext ? 'NEXA sees what you are working on.' : 'Code, Git, SQL, networking, security. Taglish is fine.'}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              {suggestions(nexa).map((s) => (
                <button key={s} type="button" onClick={() => void send(s)}
                  className="rounded-md border border-border bg-card px-3 py-2 text-left text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className={cn('space-y-5 p-4', variant === 'page' && 'mx-auto max-w-3xl sm:py-6')}>
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.li key={m.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}>
                  {m.role === 'user' ? (
                    <div className="ml-auto w-fit max-w-[90%] rounded-lg bg-secondary px-3 py-2 text-[13.5px] whitespace-pre-wrap break-words">{m.content}</div>
                  ) : (
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span className="font-medium text-foreground">NEXA</span>
                        {m.streaming ? <span className="inline-block size-1.5 animate-pulse rounded-full bg-primary" aria-label="Typing" /> : null}
                      </div>
                      {m.content ? <Markdown codeActions className="text-[13.5px]">{m.content}</Markdown>
                        : <p className="text-[13px] text-muted-foreground">Thinking…</p>}
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
            {last?.role === 'assistant' && !last.streaming && last.content ? (
              <li className="flex flex-wrap gap-1.5">
                {FOLLOW_UPS.map((f) => (
                  <button key={f.label} type="button" onClick={() => void send(f.prompt)}
                    className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
                    {f.label}
                  </button>
                ))}
              </li>
            ) : null}
          </ol>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={onSubmit} className={cn('border-t border-border p-2.5', variant === 'page' && 'sm:px-4')}>
        <div className={cn('rounded-lg border border-input bg-card focus-within:border-ring/60', variant === 'page' && 'mx-auto max-w-3xl')}>
          {attachment ? (
            <div className="flex items-center gap-2 border-b border-border px-2.5 py-1.5 text-xs text-muted-foreground">
              <Paperclip className="size-3" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-mono">{attachment.split('\n')[0]}</span>
              <button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment" className="rounded p-0.5 hover:bg-accent"><X className="size-3" /></button>
            </div>
          ) : null}
          <label htmlFor={`nexa-input-${variant}`} className="sr-only">Ask NEXA</label>
          <textarea
            id={`nexa-input-${variant}`}
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={variant === 'page' ? 2 : 1}
            maxLength={4000}
            disabled={locked}
            placeholder={locked ? 'Paused during the exam' : 'Ask NEXA…'}
            className="field-sizing-content block max-h-40 min-h-10 w-full resize-none bg-transparent px-3 py-2.5 text-[13.5px] outline-none placeholder:text-muted-foreground disabled:opacity-60"
          />
          <div className="flex items-center gap-0.5 px-1.5 pb-1.5">
            <ComposerButton
              label={selection ? 'Attach selection' : 'Attach (select code or text first)'}
              onClick={() => { if (selection) setAttachment(selection); else toast('Select some code or text first, then attach it.'); }}
              disabled={locked}
            ><Paperclip className="size-3.5" /></ComposerButton>
            <ComposerButton label="Insert a code block" onClick={() => { setInput((v) => `${v}${v ? '\n' : ''}\`\`\`\n\n\`\`\``); inputRef.current?.focus(); }} disabled={locked}>
              <Braces className="size-3.5" />
            </ComposerButton>
            <ComposerButton label={useContext ? 'Context on: NEXA sees your current work' : 'Context off'} pressed={useContext} onClick={() => setUseContext((v) => !v)} disabled={!hasContext || locked}>
              <Crosshair className="size-3.5" />
            </ComposerButton>
            <span className="flex-1" />
            {variant === 'page' ? <span className="hidden pr-1 text-[11px] text-muted-foreground sm:inline">Enter to send · Shift+Enter for a new line</span> : null}
            {busy ? (
              <button type="button" onClick={() => abortRef.current?.abort()} className="ml-1 flex size-7 items-center justify-center rounded-md bg-secondary" aria-label="Stop">
                <Square className="size-3 fill-current" />
              </button>
            ) : (
              <button type="submit" disabled={!input.trim() || locked}
                className="ml-1 flex size-7 items-center justify-center rounded-md bg-foreground text-background disabled:opacity-30" aria-label="Send">
                <ArrowUp className="size-4" />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

function ComposerButton({ label, onClick, children, disabled, pressed }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(
        'flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40',
        pressed && 'text-primary',
      )}
    >
      {children}
    </button>
  );
}
