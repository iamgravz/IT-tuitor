'use client';

import { isValidElement, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { Check, Copy, CornerDownLeft, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspace } from '@/components/shell/workspace';
import { slugify } from '@/lib/format';
import { cn } from '@/lib/utils';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function CodeBlock({ children, language, actions }: { children: ReactNode; language: string; actions: boolean }) {
  const { editor } = useWorkspace();
  const [copied, setCopied] = useState(false);
  const code = textOf(children).replace(/\n$/, '');

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed. Select the code and copy it manually.');
    }
  }

  return (
    <div className="not-prose group/code relative my-3 overflow-hidden rounded-md border border-border bg-code">
      <div className="flex h-8 items-center justify-between border-b border-border px-3">
        <span className="font-mono text-[11px] text-muted-foreground">{language || 'text'}</span>
        <div className="flex items-center gap-0.5">
          {actions && editor ? (
            <>
              <button type="button" onClick={() => { editor.insert(code); toast('Inserted into the editor.'); }}
                className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground">
                <CornerDownLeft className="size-3" /> Insert
              </button>
              <button type="button" onClick={() => { editor.replaceSelection(code); toast('Fix applied. Run it to check.'); }}
                className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                title={editor.hasSelection() ? 'Replace the selected code' : 'Replace the whole file'}>
                <Wand2 className="size-3" /> Apply fix
              </button>
            </>
          ) : null}
          <button type="button" onClick={copy} aria-label="Copy code"
            className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground">
            {copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre className="scroll-thin overflow-x-auto p-3 font-mono text-[12.5px] leading-relaxed"><code>{children}</code></pre>
    </div>
  );
}

/** Markdown for NEXA, lessons and books: GFM tables, highlighted code, copy/insert/apply on code blocks. */
export function Markdown({ children, className, codeActions = false }: { children: string; className?: string; codeActions?: boolean }) {
  return (
    <div className={cn('prose-nexa', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          pre: ({ children: c }) => {
            const child = Array.isArray(c) ? c[0] : c;
            const cls = isValidElement<{ className?: string }>(child) ? child.props.className ?? '' : '';
            const lang = /language-([\w-]+)/.exec(cls)?.[1] ?? '';
            const inner = isValidElement<{ children?: ReactNode }>(child) ? child.props.children : c;
            return <CodeBlock language={lang} actions={codeActions}>{inner}</CodeBlock>;
          },
          a: ({ href, children: c }) => {
            const external = href ? /^https?:/i.test(href) : false;
            return <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}>{c}</a>;
          },
          h2: ({ children: c }) => <h2 id={slugify(textOf(c))} className="scroll-mt-16">{c}</h2>,
          h3: ({ children: c }) => <h3 id={slugify(textOf(c))} className="scroll-mt-16">{c}</h3>,
          table: ({ children: c }) => <div className="overflow-x-auto"><table>{c}</table></div>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
