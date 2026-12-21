'use client';

import { Check, X } from 'lucide-react';
import { TextMeter } from '@/components/common/meter';
import { Markdown } from '@/components/nexa/markdown';
import type { TopicResult } from '@/lib/ai/nexa/engine';
import type { ReviewItem } from '@/services/assessment';
import { cn } from '@/lib/utils';
import { AskNexaButton } from '@/components/nexa/ask-nexa-button';

export function TopicBars({ topics }: { topics: TopicResult[] }) {
  return (
    <div className="space-y-1.5">
      {topics.map((t) => <TextMeter key={t.topic} label={`${t.topic} ${t.correct}/${t.total}`} value={(t.correct / Math.max(1, t.total)) * 100} />)}
    </div>
  );
}

/** Every question with the student's answer, the correct one and why. Misses first are expanded. */
export function ReviewList({ items, allowAsk = true }: { items: ReviewItem[]; allowAsk?: boolean }) {
  return (
    <ol className="divide-y divide-border rounded-lg border border-border bg-card">
      {items.map((it, i) => (
        <li key={it.id}>
          <details open={!it.correct} className="group">
            <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 hover:bg-accent/30 [&::-webkit-details-marker]:hidden">
              <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full', it.correct ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive')}>
                {it.correct ? <Check className="size-3" aria-label="Correct" /> : <X className="size-3" aria-label="Wrong" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-mono text-[11px] text-muted-foreground">Q{i + 1} · {it.topic}</span>
                <Markdown className="text-sm [&_p]:my-0">{it.prompt}</Markdown>
              </span>
            </summary>
            <div className="space-y-2 px-4 pb-4 pl-12 text-sm">
              {it.code ? <Markdown>{'```\n' + it.code + '\n```'}</Markdown> : null}
              <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 font-mono text-[12.5px]">
                <dt className="text-muted-foreground">yours</dt>
                <dd className={cn('break-words', it.correct ? 'text-success' : 'text-destructive')}>{it.yours}</dd>
                {!it.correct ? (<><dt className="text-muted-foreground">answer</dt><dd className="break-words text-success">{it.answer}</dd></>) : null}
              </dl>
              <Markdown className="text-muted-foreground">{it.explanation}</Markdown>
              {allowAsk && !it.correct ? (
                <AskNexaButton variant="outline" label="Explain this"
                  prompt={`I got this wrong: "${it.prompt}". I answered "${it.yours}" but the answer is "${it.answer}". Explain why, with a simple example.`} />
              ) : null}
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
